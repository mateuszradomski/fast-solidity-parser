// The serialized AST is a stream of u32 words read in place by the deserializer:
//
//   word 0     flags, WIRE_FLAG_RANGES when nodes carry byte ranges
//   word 1     number of entries in the string table
//   word 2     word offset of the string table
//   word 3..   the nodes, depth first
//   table      one (byte offset, byte length) pair per distinct string
//
// A node starts with a header word. Its low WIRE_KIND_BITS bits hold the
// ASTNodeType or a WireKind, the bits above hold whatever small fields the
// kind defines: flags, counts, operators, string ids. Strings are interned so
// that the deserializer materializes each distinct one once; identifiers
// repeat so much that this drops nine out of ten of them.
//
// Byte ranges are left out entirely unless asked for, because most callers do
// not want them and they would be half of the stream.

#define WIRE_HEADER_WORD_COUNT 3
#define WIRE_FLAG_RANGES 1u
#define WIRE_KIND_BITS 7

// Shapes common enough to deserve a header of their own, which saves the
// deserializer a word and a branch on each.
typedef enum WireKind {
    WireKind_NumberLitWithoutUnit = ASTNodeType_Count,
    WireKind_FunctionCallPositional,
    WireKind_StringLitSingle,
    WireKind_YulIdentifier,
    WireKind_IdentifierPathSingle,
    WireKind_IdentifierSpanningTokens,
    WireKind_Count,
} WireKind;

_Static_assert(WireKind_Count <= (1 << WIRE_KIND_BITS), "kinds must fit in the header's kind bits");

typedef struct InternedString {
    u32 offset;
    u32 length;
    u32 hash;
} InternedString;

typedef struct Serializer {
    Arena *arena;
    TokenizeResult tokens;
    const u8 *inputStringBase;
    bool includeRanges;

    u32 *wordsBase;
    u32 *wordsCursor;
    u32 *wordsEnd;

    // Open addressed, holds index + 1 into strings so that zero means empty.
    u32 *stringSlots;
    u32 stringSlotMask;
    InternedString *strings;
    u32 stringCount;
    u32 stringCapacity;
} Serializer;

static void pushASTNode(Serializer *s, ASTNode *node, u32 contractNameId);

#define STRING_SLOT_COUNT_MIN 256
#define STRING_CAPACITY_MIN 128

static Serializer
createSerializer(Arena *arena, const void *inputStringBase, TokenizeResult tokens, bool includeRanges) {
    u32 slotCount = STRING_SLOT_COUNT_MIN;
    while(slotCount < tokens.count / 4) {
        slotCount *= 2;
    }
    u32 stringCapacity = slotCount / 2;
    assert(stringCapacity >= STRING_CAPACITY_MIN);

    Serializer s = {
        .arena = arena,
        .tokens = tokens,
        .inputStringBase = (const u8 *)inputStringBase,
        .includeRanges = includeRanges,
        .stringSlots = arrayPushZero(arena, u32, slotCount),
        .stringSlotMask = slotCount - 1,
        .strings = arrayPush(arena, InternedString, stringCapacity),
        .stringCount = 0,
        .stringCapacity = stringCapacity,
    };

    return s;
}

static void
growWords(Serializer *s, u32 wordCountNeeded) {
    u32 used = (u32)(s->wordsCursor - s->wordsBase);
    u32 capacity = (u32)(s->wordsEnd - s->wordsBase);
    assert(capacity > 0);

    u32 capacityNew = capacity * 2;
    while(capacityNew < used + wordCountNeeded) {
        capacityNew *= 2;
    }

    u32 *wordsNew = arrayPush(s->arena, u32, capacityNew);
    memcpy(wordsNew, s->wordsBase, used * sizeof(u32));
    s->wordsBase = wordsNew;
    s->wordsCursor = wordsNew + used;
    s->wordsEnd = wordsNew + capacityNew;
}

static inline void
ensureWords(Serializer *s, u32 wordCount) {
    if(__builtin_expect(s->wordsCursor + wordCount > s->wordsEnd, 0)) {
        growWords(s, wordCount);
    }
}

static inline void
pushU32(Serializer *s, u32 value) {
    ensureWords(s, 1);
    *s->wordsCursor++ = value;
}

static inline void
pushU32Pair(Serializer *s, u32 first, u32 second) {
    ensureWords(s, 2);
    *s->wordsCursor++ = first;
    *s->wordsCursor++ = second;
}

// Lists are intrusive and carry no length, so a count is written after the
// walk. The words may have moved by then, hence an index and not a pointer.
static inline u32
reserveU32(Serializer *s) {
    u32 wordIndex = (u32)(s->wordsCursor - s->wordsBase);
    pushU32(s, 0);
    return wordIndex;
}

static inline void
patchU32(Serializer *s, u32 wordIndex, u32 value) {
    assert(wordIndex < (u32)(s->wordsCursor - s->wordsBase));
    assert(s->wordsBase[wordIndex] == 0);
    s->wordsBase[wordIndex] = value;
}

// Places a field in the header bits [shift, shift + width). A value that does
// not fit would silently corrupt its neighbours, so it is a hard error.
static inline u32
headerField(u32 value, u32 shift, u32 width) {
    assert(shift >= WIRE_KIND_BITS);
    assert(shift + width <= 32);
    assert(width == 32 || (value >> width) == 0);
    return value << shift;
}

static inline void
patchHeaderField(Serializer *s, u32 wordIndex, u32 value, u32 shift, u32 width) {
    assert(wordIndex < (u32)(s->wordsCursor - s->wordsBase));
    u32 field = headerField(value, shift, width);
    u32 fieldMask = headerField(width == 32 ? 0xffffffffu : (1u << width) - 1, shift, width);
    assert((s->wordsBase[wordIndex] & fieldMask) == 0);
    s->wordsBase[wordIndex] |= field;
}

#define HEADER_REST_SHIFT WIRE_KIND_BITS
#define HEADER_REST_WIDTH (32 - WIRE_KIND_BITS)

static inline u32
hashBytes(const u8 *bytes, u32 length) {
    u32 hash = 2166136261u ^ length;
    u32 index = 0;
    for(; index + 4 <= length; index += 4) {
        u32 chunk;
        memcpy(&chunk, bytes + index, 4);
        hash = (hash ^ chunk) * 0x9e3779b1u;
    }
    for(; index < length; index++) {
        hash = (hash ^ bytes[index]) * 16777619u;
    }
    return hash ^ (hash >> 16);
}

static inline bool
bytesEqual(const u8 *a, const u8 *b, u32 length) {
    u32 index = 0;
    for(; index + 4 <= length; index += 4) {
        u32 chunkA;
        u32 chunkB;
        memcpy(&chunkA, a + index, 4);
        memcpy(&chunkB, b + index, 4);
        if(chunkA != chunkB) { return false; }
    }
    for(; index < length; index++) {
        if(a[index] != b[index]) { return false; }
    }
    return true;
}

static u32
findEmptyStringSlot(u32 *slots, u32 slotMask, u32 hash) {
    u32 slot = hash & slotMask;
    while(slots[slot] != 0) {
        slot = (slot + 1) & slotMask;
    }
    return slot;
}

static void
growStringTable(Serializer *s) {
    u32 slotCountNew = (s->stringSlotMask + 1) * 2;
    u32 slotMaskNew = slotCountNew - 1;
    u32 *slotsNew = arrayPushZero(s->arena, u32, slotCountNew);
    for(u32 i = 0; i < s->stringCount; i++) {
        slotsNew[findEmptyStringSlot(slotsNew, slotMaskNew, s->strings[i].hash)] = i + 1;
    }
    s->stringSlots = slotsNew;
    s->stringSlotMask = slotMaskNew;

    u32 capacityNew = slotCountNew / 2;
    assert(capacityNew > s->stringCapacity);
    InternedString *stringsNew = arrayPush(s->arena, InternedString, capacityNew);
    memcpy(stringsNew, s->strings, s->stringCount * sizeof(InternedString));
    s->strings = stringsNew;
    s->stringCapacity = capacityNew;
}

static u32
internBytes(Serializer *s, const u8 *bytes, u32 length) {
    u32 hash = hashBytes(bytes, length);

    u32 slot = hash & s->stringSlotMask;
    for(u32 entry = s->stringSlots[slot]; entry != 0; entry = s->stringSlots[slot]) {
        InternedString *string = s->strings + (entry - 1);
        if(string->hash == hash && string->length == length) {
            if(bytesEqual(s->inputStringBase + string->offset, bytes, length)) {
                return entry - 1;
            }
        }
        slot = (slot + 1) & s->stringSlotMask;
    }

    // The table stays at most half full, which keeps the probes above short.
    if(s->stringCount == s->stringCapacity) {
        growStringTable(s);
        slot = findEmptyStringSlot(s->stringSlots, s->stringSlotMask, hash);
    }
    assert(s->stringCount < s->stringCapacity);

    u32 id = s->stringCount++;
    s->strings[id] = (InternedString){
        .offset = (u32)(bytes - s->inputStringBase),
        .length = length,
        .hash = hash,
    };
    s->stringSlots[slot] = id + 1;
    return id;
}

static inline u32
tokenOffset(Serializer *s, String tokenString) {
    return (u32)(tokenString.data - s->inputStringBase);
}

static inline u32
internString(Serializer *s, String string) {
    return internBytes(s, string.data, (u32)string.size);
}

static inline u32
internToken(Serializer *s, TokenId token) {
    if(token == INVALID_TOKEN_ID) {
        return INVALID_TOKEN_ID;
    }
    return internString(s, getTokenString(s->tokens, token));
}

// An identifier that becomes a node of its own in the deserializer, which
// derives the range from where the token starts and how long its string is.
static inline void
pushIdentifierToken(Serializer *s, TokenId token) {
    if(token == INVALID_TOKEN_ID) {
        pushU32(s, INVALID_TOKEN_ID);
        return;
    }

    String string = getTokenString(s->tokens, token);
    u32 id = internString(s, string);
    if(s->includeRanges) {
        pushU32Pair(s, id, tokenOffset(s, string));
    } else {
        pushU32(s, id);
    }
}

static void
pushByteRanges(Serializer *s, TokenId start, TokenId end) {
    String startTokenString = getTokenString(s->tokens, start);
    String endTokenString = getTokenString(s->tokens, end);
    TokenType startTokenType = getTokenType(s->tokens, start);
    TokenType endTokenType = getTokenType(s->tokens, end);
    u32 startOffset = (u32)(startTokenString.data - s->inputStringBase);
    u32 endOffset = (u32)(endTokenString.data - s->inputStringBase + endTokenString.size) - 1;

    if(startTokenType == TokenType_StringLit) { startOffset--; }
    if(startTokenType == TokenType_HexStringLit) { startOffset -= 4; }
    if(startTokenType == TokenType_UnicodeStringLit) { startOffset -= 8; }
    if(endTokenType == TokenType_StringLit) { endOffset++; }
    if(endTokenType == TokenType_HexStringLit) { endOffset++; }
    if(endTokenType == TokenType_UnicodeStringLit) { endOffset++; }
    pushU32Pair(s, startOffset, endOffset);
}

static inline void
pushNodeRange(Serializer *s, ASTNode *node) {
    if(s->includeRanges) {
        pushByteRanges(s, node->startToken, node->endToken);
    }
}

// Returns the index of the header word for patchHeaderField.
static inline u32
pushNodeHeader(Serializer *s, u32 header, ASTNode *node) {
    u32 wordIndex = (u32)(s->wordsCursor - s->wordsBase);
    pushU32(s, header);
    pushNodeRange(s, node);
    return wordIndex;
}

// A node made of the single token whose string is in the header: the end of
// the range follows from the start and the string, so only the start is sent.
static inline void
pushTokenNodeHeader(Serializer *s, u32 header, String tokenString) {
    if(s->includeRanges) {
        pushU32Pair(s, header, tokenOffset(s, tokenString));
    } else {
        pushU32(s, header);
    }
}

#define WIRE_LIST_MISSING 0xffffffff

static bool
isListMissing(ASTNode *first) {
    return first == (ASTNode *)MISSING_ELEMENT;
}

// The wire format predates the parser keeping modifiers as token ids and
// reordering the token enum. These translate back to the codes the
// deserializers index their string tables with.
static u16
wireFlag(TokenId token) {
    return token != INVALID_TOKEN_ID ? 1 : 0;
}

static u16
wireFunctionVisibility(Serializer *s, TokenId token) {
    if(token == INVALID_TOKEN_ID) { return 0; }
    switch(getTokenType(s->tokens, token)) {
        case TokenType_Internal: return 1;
        case TokenType_External: return 2;
        case TokenType_Private: return 3;
        case TokenType_Public: return 4;
        default: assert(0); return 0;
    }
}

static u16
wireStateMutability(Serializer *s, TokenId token) {
    if(token == INVALID_TOKEN_ID) { return 0; }
    switch(getTokenType(s->tokens, token)) {
        case TokenType_Pure: return 1;
        case TokenType_View: return 2;
        case TokenType_Payable: return 3;
        case TokenType_Constant: return 4;
        default: assert(0); return 0;
    }
}

static u16
wireVariableVisibility(Serializer *s, TokenId token) {
    if(token == INVALID_TOKEN_ID) { return 0; }
    switch(getTokenType(s->tokens, token)) {
        case TokenType_Public: return 1;
        case TokenType_Private: return 2;
        case TokenType_Internal: return 3;
        default: assert(0); return 0;
    }
}

static u16
wireVariableMutability(Serializer *s, TokenId token) {
    if(token == INVALID_TOKEN_ID) { return 0; }
    switch(getTokenType(s->tokens, token)) {
        case TokenType_Constant: return 1;
        case TokenType_Immutable: return 2;
        case TokenType_Transient: return 3;
        default: assert(0); return 0;
    }
}

static u32
wireDataLocation(Serializer *s, TokenId token) {
    if(token == INVALID_TOKEN_ID) { return 0; }
    switch(getTokenType(s->tokens, token)) {
        case TokenType_Memory: return 1;
        case TokenType_Storage: return 2;
        case TokenType_Calldata: return 3;
        case TokenType_Indexed: return 4;
        default: assert(0); return 0;
    }
}

#define WIRE_OPERATOR_BASE 68

static u32
wireOperator(u32 operator) {
    if(operator == 0) { return 0; }
    if(operator == TokenType_Delete) { return WIRE_OPERATOR_BASE; }
    if(operator == TokenType_Exclamation) { return WIRE_OPERATOR_BASE + 1; }
    if(operator >= TokenType_Tylde && operator <= TokenType_MinusMinus) {
        return WIRE_OPERATOR_BASE + 14 + (operator - TokenType_Tylde);
    }
    if(operator >= TokenType_Plus && operator <= TokenType_RightShiftZero) {
        return WIRE_OPERATOR_BASE + 2 + (operator - TokenType_Plus);
    }
    assert(operator >= TokenType_LTick);
    assert(operator <= TokenType_PercentEqual);
    return WIRE_OPERATOR_BASE + 17 + (operator - TokenType_LTick);
}

// Header layouts, low bit first after the kind. Widths are spelled out at the
// push site through headerField; the deserializer mirrors them.

static inline u32
operatorIndex(u32 operator) {
    assert(operator != 0);
    return wireOperator(operator) - WIRE_OPERATOR_BASE;
}

static void pushExpression(Serializer *s, ASTNode *node);
static void pushParameters(Serializer *s, ASTNode *first);

static void
pushType(Serializer *s, ASTNode *node) {
    switch(node->type) {
        case ASTNodeType_BaseType: {
            // [payable:1][string id:24]
            String string = getTokenString(s->tokens, node->baseTypeNode.typeName);
            u32 header = ASTNodeType_BaseType | headerField(internString(s, string), 8, 24);
            if(node->baseTypeNode.payable == 0) {
                pushTokenNodeHeader(s, header, string);
            } else {
                pushNodeHeader(s, header | headerField(1, 7, 1), node);
            }
        } break;
        case ASTNodeType_IdentifierPath: {
            TokenIdList *identifiers = &node->identifierPathNode.identifiers;
            if(identifiers->count == 1) {
                String string = getTokenString(s->tokens, listGetTokenId(identifiers, 0));
                u32 id = internString(s, string);
                pushTokenNodeHeader(s, WireKind_IdentifierPathSingle | headerField(id, HEADER_REST_SHIFT, HEADER_REST_WIDTH), string);
            } else {
                pushNodeHeader(s, ASTNodeType_IdentifierPath | headerField(identifiers->count, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);
                for(u32 i = 0; i < identifiers->count; i++) {
                    pushU32(s, internToken(s, listGetTokenId(identifiers, i)));
                }
            }
        } break;
        case ASTNodeType_MappingType: {
            pushNodeHeader(s, ASTNodeType_MappingType, node);
            pushType(s, node->mappingNode.keyType);
            pushIdentifierToken(s, node->mappingNode.keyIdentifier);
            pushType(s, node->mappingNode.valueType);
            pushIdentifierToken(s, node->mappingNode.valueIdentifier);
        } break;
        case ASTNodeType_ArrayType: {
            // [has length:1]
            u32 hasLength = node->arrayTypeNode.lengthExpression != 0x0;
            pushNodeHeader(s, ASTNodeType_ArrayType | headerField(hasLength, 7, 1), node);
            pushType(s, node->arrayTypeNode.elementType);
            if(hasLength) {
                pushExpression(s, node->arrayTypeNode.lengthExpression);
            }
        } break;
        case ASTNodeType_FunctionType: {
            // [visibility:3][state mutability:3]
            u32 header = ASTNodeType_FunctionType
                       | headerField(wireFunctionVisibility(s, node->functionTypeNode.visibility), 7, 3)
                       | headerField(wireStateMutability(s, node->functionTypeNode.stateMutability), 10, 3);
            pushNodeHeader(s, header, node);
            pushParameters(s, node->functionTypeNode.firstParameter);
            pushParameters(s, node->functionTypeNode.firstReturnParameter);
        } break;
        default: {
            assert(0);
        }
    }
}

// The node kind is implied by where a declaration appears, so it has no header.
static void
pushVariableDeclaration(Serializer *s, ASTNode *node) {
    pushNodeRange(s, node);

    ASTNodeVariableDeclaration *decl = &node->variableDeclarationNode;
    pushType(s, decl->type);

    // [data location:4][name string id + 1:28], zero for an unnamed one
    u32 dataLocation = wireDataLocation(s, decl->dataLocation);
    assert(dataLocation < 16);
    if(decl->name == INVALID_TOKEN_ID) {
        pushU32(s, dataLocation);
    } else {
        String name = getTokenString(s->tokens, decl->name);
        u32 id = internString(s, name);
        assert(id + 1 < (1u << 28));
        u32 word = dataLocation | ((id + 1) << 4);
        if(s->includeRanges) {
            pushU32Pair(s, word, tokenOffset(s, name));
        } else {
            pushU32(s, word);
        }
    }
}

static u32
pushExpressions(Serializer *s, ASTNode *first) {
    assert(!isListMissing(first));

    u32 pushed = 0;
    for(ASTNode *expression = first; expression != 0x0; expression = expression->next) {
        pushExpression(s, expression);
        pushed += 1;
    }
    return pushed;
}

// For the callers whose argument names no deserializer reads.
static void
pushCallArgumentsUnnamed(Serializer *s, ASTNode *firstExpression) {
    if(isListMissing(firstExpression)) {
        pushU32(s, WIRE_LIST_MISSING);
        return;
    }

    u32 count = reserveU32(s);
    patchU32(s, count, pushExpressions(s, firstExpression));
}

static void
pushCallArgumentList(Serializer *s, ASTNode *firstExpression, TokenIdList *names) {
    if(isListMissing(firstExpression)) {
        pushU32(s, WIRE_LIST_MISSING);
        return;
    }

    u32 count = reserveU32(s);
    patchU32(s, count, pushExpressions(s, firstExpression));

    pushU32(s, names->count);
    for(u32 i = 0; i < names->count; i++) {
        pushIdentifierToken(s, listGetTokenId(names, i));
    }
}

static void
pushStringLiteralParts(Serializer *s, ASTNode *node) {
    TokenIdList *values = &node->stringLitExpressionNode.values;
    pushNodeHeader(s, node->type | headerField(values->count, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);
    for(u32 i = 0; i < values->count; i++) {
        pushU32(s, internToken(s, listGetTokenId(values, i)));
    }
}

static void
pushExpression(Serializer *s, ASTNode *node) {
    switch(node->type) {
        case ASTNodeType_IdentifierExpression: {
            String string = getTokenString(s->tokens, node->identifierExpressionNode.value);
            u32 id = internString(s, string);
            pushTokenNodeHeader(s, ASTNodeType_IdentifierExpression | headerField(id, HEADER_REST_SHIFT, HEADER_REST_WIDTH), string);
        } break;
        case ASTNodeType_NumberLitExpression: {
            String string = getTokenString(s->tokens, node->numberLitExpressionNode.value);
            u32 valueField = headerField(internString(s, string), HEADER_REST_SHIFT, HEADER_REST_WIDTH);
            TokenId subdenomination = node->numberLitExpressionNode.subdenomination;
            if(subdenomination == INVALID_TOKEN_ID) {
                pushTokenNodeHeader(s, WireKind_NumberLitWithoutUnit | valueField, string);
            } else {
                pushNodeHeader(s, ASTNodeType_NumberLitExpression | valueField, node);
                pushU32(s, internToken(s, subdenomination));
            }
        } break;
        case ASTNodeType_MemberAccessExpression: {
            // [member string id + 1:25]
            ASTNodeMemberAccessExpression *member = &node->memberAccessExpressionNode;
            u32 memberId = internToken(s, member->memberName);
            pushNodeHeader(s, ASTNodeType_MemberAccessExpression | headerField(memberId + 1, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);
            pushExpression(s, member->expression);
        } break;
        case ASTNodeType_FunctionCallExpression: {
            ASTNodeFunctionCallExpression *function = &node->functionCallExpressionNode;
            if(!isListMissing(function->firstArgumentExpression) && function->argumentsName.count == 0) {
                u32 header = pushNodeHeader(s, WireKind_FunctionCallPositional, node);
                pushExpression(s, function->expression);
                u32 argumentCount = pushExpressions(s, function->firstArgumentExpression);
                patchHeaderField(s, header, argumentCount, HEADER_REST_SHIFT, HEADER_REST_WIDTH);
            } else {
                pushNodeHeader(s, ASTNodeType_FunctionCallExpression, node);
                pushExpression(s, function->expression);
                pushCallArgumentList(s, function->firstArgumentExpression, &function->argumentsName);
            }
        } break;
        case ASTNodeType_BinaryExpression: {
            u32 operator = operatorIndex(node->binaryExpressionNode.operator);
            pushNodeHeader(s, ASTNodeType_BinaryExpression | headerField(operator, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);
            pushExpression(s, node->binaryExpressionNode.left);
            pushExpression(s, node->binaryExpressionNode.right);
        } break;
        case ASTNodeType_ArrayAccessExpression: {
            // [has index:1]
            ASTNodeArrayAccessExpression *array = &node->arrayAccessExpressionNode;
            u32 hasIndex = array->indexExpression != 0x0;
            pushNodeHeader(s, ASTNodeType_ArrayAccessExpression | headerField(hasIndex, 7, 1), node);
            pushExpression(s, array->expression);
            if(hasIndex) {
                pushExpression(s, array->indexExpression);
            }
        } break;
        case ASTNodeType_UnaryExpression:
        case ASTNodeType_UnaryExpressionPostfix: {
            u32 operator = operatorIndex(node->unaryExpressionNode.operator);
            pushNodeHeader(s, node->type | headerField(operator, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);
            pushExpression(s, node->unaryExpressionNode.subExpression);
        } break;
        case ASTNodeType_BoolLitExpression: {
            // [is true:1]
            String string = getTokenString(s->tokens, node->boolLitExpressionNode.value);
            u32 isTrue = string.size == 4;
            pushTokenNodeHeader(s, ASTNodeType_BoolLitExpression | headerField(isTrue, 7, 1), string);
        } break;
        case ASTNodeType_StringLitExpression: {
            TokenIdList *values = &node->stringLitExpressionNode.values;
            if(values->count == 1) {
                u32 id = internToken(s, listGetTokenId(values, 0));
                pushNodeHeader(s, WireKind_StringLitSingle | headerField(id, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);
            } else {
                pushStringLiteralParts(s, node);
            }
        } break;
        case ASTNodeType_HexStringLitExpression:
        case ASTNodeType_UnicodeStringLitExpression: {
            pushStringLiteralParts(s, node);
        } break;
        case ASTNodeType_TupleExpression: {
            u32 header = pushNodeHeader(s, ASTNodeType_TupleExpression, node);
            u32 pushed = 0;
            for(ASTNode *element = node->tupleExpressionNode.firstElement; element != 0x0; element = element->next) {
                u32 isPresent = element->type != ASTNodeType_None;
                pushU32(s, isPresent);
                if(isPresent) {
                    pushExpression(s, element);
                }
                pushed += 1;
            }
            patchHeaderField(s, header, pushed, HEADER_REST_SHIFT, HEADER_REST_WIDTH);
        } break;
        case ASTNodeType_IdentifierPath:
        case ASTNodeType_ArrayType:
        case ASTNodeType_MappingType: {
            pushType(s, node);
        } break;
        case ASTNodeType_BaseType: {
            String string = getTokenString(s->tokens, node->baseTypeNode.typeName);

            // NOTE(radomski): @HACK: the solidity parser when parsing
            // `address(this)` will not return the address as a type name but
            // as an identifier.
            if(stringMatch(string, LIT_TO_STR("address"))) {
                u32 idField = headerField(internString(s, string), HEADER_REST_SHIFT, HEADER_REST_WIDTH);
                if(node->baseTypeNode.payable == 0) {
                    pushTokenNodeHeader(s, ASTNodeType_IdentifierExpression | idField, string);
                } else {
                    pushNodeHeader(s, WireKind_IdentifierSpanningTokens | idField, node);
                }
            } else {
                pushType(s, node);
            }
        } break;
        case ASTNodeType_NewExpression: {
            pushNodeHeader(s, ASTNodeType_NewExpression, node);
            pushType(s, node->newExpressionNode.typeName);
        } break;
        case ASTNodeType_ArraySliceExpression: {
            // [has left fence:1][has right fence:1]
            ASTNodeArraySliceExpression *array = &node->arraySliceExpressionNode;
            u32 hasLeftFence = array->leftFenceExpression != 0x0;
            u32 hasRightFence = array->rightFenceExpression != 0x0;
            pushNodeHeader(s, ASTNodeType_ArraySliceExpression | headerField(hasLeftFence, 7, 1) | headerField(hasRightFence, 8, 1), node);
            pushExpression(s, array->expression);
            if(hasLeftFence) {
                pushExpression(s, array->leftFenceExpression);
            }
            if(hasRightFence) {
                pushExpression(s, array->rightFenceExpression);
            }
        } break;
        case ASTNodeType_InlineArrayExpression: {
            u32 header = pushNodeHeader(s, ASTNodeType_InlineArrayExpression, node);
            u32 pushed = pushExpressions(s, node->inlineArrayExpressionNode.firstExpression);
            patchHeaderField(s, header, pushed, HEADER_REST_SHIFT, HEADER_REST_WIDTH);
        } break;
        case ASTNodeType_TerneryExpression: {
            ASTNodeTerneryExpression *ternery = &node->terneryExpressionNode;
            pushNodeHeader(s, ASTNodeType_TerneryExpression, node);
            pushExpression(s, ternery->condition);
            pushExpression(s, ternery->trueExpression);
            pushExpression(s, ternery->falseExpression);
        } break;
        case ASTNodeType_NamedParameterExpression: {
            ASTNodeNamedParametersExpression *named = &node->namedParametersExpressionNode;
            pushNodeHeader(s, ASTNodeType_NamedParameterExpression | headerField(named->names.count, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);
            pushExpression(s, named->expression);

            if(s->includeRanges) {
                pushByteRanges(s, named->listStartToken, named->listEndToken);
            }
            u32 pushed = 0;
            for(ASTNode *expression = named->firstExpression; expression != 0x0; expression = expression->next) {
                pushIdentifierToken(s, listGetTokenId(&named->names, pushed));
                pushExpression(s, expression);
                pushed += 1;
            }
            assert(pushed == named->names.count);
        } break;
        default: {
            javascriptPrintNumber(node->type);
            javascriptPrintString("here");
            assert(0);
        }
    }
}

static void pushYulExpression(Serializer *s, ASTNode *node);

static void
pushYulFunctionCall(Serializer *s, ASTNode *node) {
    ASTNodeYulFunctionCallExpression *function = &node->yulFunctionCallExpressionNode;

    u32 header = pushNodeHeader(s, ASTNodeType_YulFunctionCallExpression, node);
    pushU32(s, internToken(s, function->identifier));
    u32 pushed = 0;
    for(ASTNode *argument = function->firstArgument; argument != 0x0; argument = argument->next) {
        pushYulExpression(s, argument);
        pushed += 1;
    }
    patchHeaderField(s, header, pushed, HEADER_REST_SHIFT, HEADER_REST_WIDTH);
}

static void
pushYulTokenNode(Serializer *s, u32 kind, TokenId token) {
    String string = getTokenString(s->tokens, token);
    pushTokenNodeHeader(s, kind | headerField(internString(s, string), HEADER_REST_SHIFT, HEADER_REST_WIDTH), string);
}

static void
pushYulExpression(Serializer *s, ASTNode *node) {
    switch(node->type) {
        case ASTNodeType_YulMemberAccessExpression: {
            ASTNodeYulIdentifierPathExpression *path = &node->yulIdentifierPathExpressionNode;
            if(path->count == 1) {
                pushYulTokenNode(s, WireKind_YulIdentifier, path->identifiers[0]);
            } else {
                assert(path->count == 2);
                pushNodeHeader(s, ASTNodeType_YulMemberAccessExpression, node);
                pushIdentifierToken(s, path->identifiers[0]);
                pushIdentifierToken(s, path->identifiers[1]);
            }
        } break;
        case ASTNodeType_YulFunctionCallExpression: {
            pushYulFunctionCall(s, node);
        } break;
        case ASTNodeType_YulHexNumberLitExpression: {
            pushYulTokenNode(s, ASTNodeType_YulHexNumberLitExpression, node->yulHexNumberLitExpressionNode.value);
        } break;
        case ASTNodeType_YulNumberLitExpression: {
            pushYulTokenNode(s, ASTNodeType_YulNumberLitExpression, node->yulNumberLitExpressionNode.value);
        } break;
        case ASTNodeType_YulStringLitExpression: {
            u32 id = internToken(s, node->yulStringLitExpressionNode.value);
            pushNodeHeader(s, ASTNodeType_YulStringLitExpression | headerField(id, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);
        } break;
        case ASTNodeType_YulBoolLitExpression: {
            // [is true:1]
            String string = getTokenString(s->tokens, node->yulBoolLitExpressionNode.value);
            u32 isTrue = string.size == 4;
            pushTokenNodeHeader(s, ASTNodeType_YulBoolLitExpression | headerField(isTrue, 7, 1), string);
        } break;
        case ASTNodeType_YulHexStringLitExpression: {
            u32 id = internToken(s, node->yulHexStringLitExpressionNode.value);
            pushNodeHeader(s, ASTNodeType_YulHexStringLitExpression | headerField(id, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);
        } break;
        default: {
            javascriptPrintNumber(node->type);
            assert(0);
        }
    }
}

static void pushStatement(Serializer *s, ASTNode *node);

static void
pushStatementBlock(Serializer *s, ASTNode *node, ASTNode *firstStatement) {
    u32 header = pushNodeHeader(s, node->type, node);
    u32 pushed = 0;
    for(ASTNode *statement = firstStatement; statement != 0x0; statement = statement->next) {
        pushStatement(s, statement);
        pushed += 1;
    }
    patchHeaderField(s, header, pushed, HEADER_REST_SHIFT, HEADER_REST_WIDTH);
}

static void
pushTryStatement(Serializer *s, ASTNode *node) {
    ASTNodeTryStatement *statement = &node->tryStatementNode;

    u32 header = pushNodeHeader(s, ASTNodeType_TryStatement, node);
    pushExpression(s, statement->expression);
    pushParameters(s, statement->firstReturnParameter);
    pushStatement(s, statement->body);

    u32 pushed = 0;
    for(ASTNode *catchNode = statement->firstCatch; catchNode != 0x0; catchNode = catchNode->next) {
        ASTNodeCatchStatement *catch = &catchNode->catchStatementNode;
        pushNodeRange(s, catchNode);
        pushU32(s, internToken(s, catch->identifier));
        pushParameters(s, catch->firstParameter);
        pushStatement(s, catch->body);
        pushed += 1;
    }
    patchHeaderField(s, header, pushed, HEADER_REST_SHIFT, HEADER_REST_WIDTH);
}

static void
pushYulSwitchStatement(Serializer *s, ASTNode *node) {
    // [has default:1][case count:24]
    ASTNodeYulSwitchStatement *statement = &node->yulSwitchStatementNode;
    u32 hasDefault = statement->defaultBlock != 0x0;

    u32 header = pushNodeHeader(s, ASTNodeType_YulSwitchStatement | headerField(hasDefault, 7, 1), node);
    pushYulExpression(s, statement->expression);

    u32 pushed = 0;
    for(ASTNode *caseNode = statement->firstCase; caseNode != 0x0; caseNode = caseNode->next) {
        pushNodeRange(s, caseNode);
        pushStatement(s, caseNode->yulCaseNode.block);
        pushYulExpression(s, caseNode->yulCaseNode.literal);
        pushed += 1;
    }
    patchHeaderField(s, header, pushed, 8, 24);

    if(hasDefault) {
        pushNodeRange(s, statement->defaultBlock);
        pushStatement(s, statement->defaultBlock->yulCaseNode.block);
    }
}

static void
pushYulStatement(Serializer *s, ASTNode *node) {
    switch(node->type) {
        case ASTNodeType_YulBlockStatement: {
            pushStatementBlock(s, node, node->yulBlockStatementNode.firstStatement);
        } break;
        case ASTNodeType_YulVariableDeclaration: {
            // [has value:1][identifier count:24]
            ASTNodeYulVariableDeclaration *statement = &node->yulVariableDeclarationNode;
            u32 hasValue = statement->value != 0x0;
            u32 header = ASTNodeType_YulVariableDeclaration
                       | headerField(hasValue, 7, 1)
                       | headerField(statement->identifiers.count, 8, 24);
            pushNodeHeader(s, header, node);
            for(u32 i = 0; i < statement->identifiers.count; i++) {
                pushIdentifierToken(s, listGetTokenId(&statement->identifiers, i));
            }
            if(hasValue) {
                pushYulExpression(s, statement->value);
            }
        } break;
        case ASTNodeType_YulVariableAssignment: {
            // [has value:1][path count:24]
            ASTNodeYulVariableAssignment *statement = &node->yulVariableAssignmentNode;
            u32 hasValue = statement->value != 0x0;
            u32 header = pushNodeHeader(s, ASTNodeType_YulVariableAssignment | headerField(hasValue, 7, 1), node);
            u32 pushed = 0;
            for(ASTNode *path = statement->firstPath; path != 0x0; path = path->next) {
                pushYulExpression(s, path);
                pushed += 1;
            }
            patchHeaderField(s, header, pushed, 8, 24);
            if(hasValue) {
                pushYulExpression(s, statement->value);
            }
        } break;
        case ASTNodeType_YulFunctionCallExpression: {
            pushYulFunctionCall(s, node);
        } break;
        case ASTNodeType_YulIfStatement: {
            ASTNodeYulIfStatement *statement = &node->yulIfStatementNode;
            pushNodeHeader(s, ASTNodeType_YulIfStatement, node);
            pushYulExpression(s, statement->expression);
            pushStatement(s, statement->body);
        } break;
        case ASTNodeType_YulForStatement: {
            ASTNodeYulForStatement *statement = &node->yulForStatementNode;
            pushNodeHeader(s, ASTNodeType_YulForStatement, node);
            pushStatement(s, statement->variableDeclaration);
            pushYulExpression(s, statement->condition);
            pushStatement(s, statement->increment);
            pushStatement(s, statement->body);
        } break;
        case ASTNodeType_YulFunctionDefinition: {
            // [parameter count:12][return parameter count:13]
            ASTNodeYulFunctionDefinition *statement = &node->yulFunctionDefinitionNode;
            u32 header = ASTNodeType_YulFunctionDefinition
                       | headerField(statement->parameters.count, 7, 12)
                       | headerField(statement->returnParameters.count, 19, 13);
            pushNodeHeader(s, header, node);
            pushU32(s, internToken(s, statement->identifier));
            for(u32 i = 0; i < statement->parameters.count; i++) {
                pushIdentifierToken(s, listGetTokenId(&statement->parameters, i));
            }
            for(u32 i = 0; i < statement->returnParameters.count; i++) {
                pushIdentifierToken(s, listGetTokenId(&statement->returnParameters, i));
            }
            pushStatement(s, statement->body);
        } break;
        case ASTNodeType_YulSwitchStatement: {
            pushYulSwitchStatement(s, node);
        } break;
        default: {
            javascriptPrintString("Unreachable, unhandled statement type = ");
            javascriptPrintNumber(node->type);
            assert(0);
        }
    }
}

static void
pushStatement(Serializer *s, ASTNode *node) {
    switch(node->type) {
        case ASTNodeType_BlockStatement: {
            pushStatementBlock(s, node, node->blockStatementNode.firstStatement);
        } break;
        case ASTNodeType_UncheckedBlockStatement: {
            pushNodeHeader(s, ASTNodeType_UncheckedBlockStatement, node);
            pushStatement(s, node->uncheckedBlockStatementNode.block);
        } break;
        case ASTNodeType_ReturnStatement: {
            // [has expression:1]
            u32 hasExpression = node->returnStatementNode.expression != 0x0;
            pushNodeHeader(s, ASTNodeType_ReturnStatement | headerField(hasExpression, 7, 1), node);
            if(hasExpression) {
                pushExpression(s, node->returnStatementNode.expression);
            }
        } break;
        case ASTNodeType_ExpressionStatement: {
            // [has expression:1]
            u32 hasExpression = node->expressionStatementNode.expression != 0x0;
            pushNodeHeader(s, ASTNodeType_ExpressionStatement | headerField(hasExpression, 7, 1), node);
            if(hasExpression) {
                pushExpression(s, node->expressionStatementNode.expression);
            }
        } break;
        case ASTNodeType_IfStatement: {
            // [has false statement:1]
            u32 hasFalseStatement = node->ifStatementNode.falseStatement != 0x0;
            pushNodeHeader(s, ASTNodeType_IfStatement | headerField(hasFalseStatement, 7, 1), node);
            pushExpression(s, node->ifStatementNode.conditionExpression);
            pushStatement(s, node->ifStatementNode.trueStatement);
            if(hasFalseStatement) {
                pushStatement(s, node->ifStatementNode.falseStatement);
            }
        } break;
        case ASTNodeType_VariableDeclarationStatement: {
            // [has initial value:1]
            ASTNodeVariableDeclarationStatement *statement = &node->variableDeclarationStatementNode;
            u32 hasInitialValue = statement->initialValue != 0x0;
            pushNodeHeader(s, ASTNodeType_VariableDeclarationStatement | headerField(hasInitialValue, 7, 1), node);
            pushVariableDeclaration(s, statement->variableDeclaration);
            if(hasInitialValue) {
                pushExpression(s, statement->initialValue);
            }
        } break;
        case ASTNodeType_VariableDeclarationTupleStatement: {
            ASTNodeVariableDeclarationTupleStatement *statement = &node->variableDeclarationTupleStatementNode;
            u32 header = pushNodeHeader(s, ASTNodeType_VariableDeclarationTupleStatement, node);
            u32 pushed = 0;
            for(ASTNode *decl = statement->firstDeclaration; decl != 0x0; decl = decl->next) {
                u32 isPresent = decl->type != ASTNodeType_None;
                pushU32(s, isPresent);
                if(isPresent) {
                    pushVariableDeclaration(s, decl);
                }
                pushed += 1;
            }
            patchHeaderField(s, header, pushed, HEADER_REST_SHIFT, HEADER_REST_WIDTH);

            pushExpression(s, statement->initialValue);
        } break;
        case ASTNodeType_DoWhileStatement:
        case ASTNodeType_WhileStatement: {
            ASTNodeWhileStatement *statement = &node->whileStatementNode;
            pushNodeHeader(s, node->type, node);
            pushExpression(s, statement->expression);
            pushStatement(s, statement->body);
        } break;
        case ASTNodeType_ForStatement: {
            // [has variable statement:1][has condition:1][has increment:1]
            ASTNodeForStatement *statement = &node->forStatementNode;
            u32 hasVariableStatement = statement->variableStatement != 0x0;
            u32 hasCondition = statement->conditionExpression != 0x0;
            u32 hasIncrement = statement->incrementExpression != 0x0;
            u32 header = ASTNodeType_ForStatement
                       | headerField(hasVariableStatement, 7, 1)
                       | headerField(hasCondition, 8, 1)
                       | headerField(hasIncrement, 9, 1);
            pushNodeHeader(s, header, node);
            if(hasVariableStatement) {
                pushStatement(s, statement->variableStatement);
            }
            if(hasCondition) {
                pushExpression(s, statement->conditionExpression);
            }
            if(hasIncrement) {
                pushExpression(s, statement->incrementExpression);
            }
            pushStatement(s, statement->body);
        } break;
        case ASTNodeType_RevertStatement: {
            pushNodeHeader(s, ASTNodeType_RevertStatement, node);
            pushExpression(s, node->revertStatementNode.expression);
        } break;
        case ASTNodeType_EmitStatement: {
            pushNodeHeader(s, ASTNodeType_EmitStatement, node);
            pushExpression(s, node->emitStatementNode.expression);
        } break;
        case ASTNodeType_TryStatement: {
            pushTryStatement(s, node);
        } break;
        case ASTNodeType_BreakStatement:
        case ASTNodeType_ContinueStatement:
        case ASTNodeType_YulLeaveStatement:
        case ASTNodeType_YulBreakStatement:
        case ASTNodeType_YulContinueStatement: {
            pushNodeHeader(s, node->type, node);
        } break;
        case ASTNodeType_AssemblyStatement: {
            // [is EVM assembly:1][flag count:24]
            ASTNodeAssemblyStatement *statement = &node->assemblyStatementNode;
            u32 header = ASTNodeType_AssemblyStatement
                       | headerField(statement->isEVMAsm != 0, 7, 1)
                       | headerField(statement->flags.count, 8, 24);
            pushNodeHeader(s, header, node);
            for(u32 i = 0; i < statement->flags.count; i++) {
                pushU32(s, internToken(s, listGetTokenId(&statement->flags, i)));
            }
            pushStatement(s, statement->body);
        } break;
        default: {
            pushYulStatement(s, node);
        }
    }
}

static void
pushParameters(Serializer *s, ASTNode *first) {
    if(isListMissing(first)) {
        pushU32(s, WIRE_LIST_MISSING);
        return;
    }

    u32 count = reserveU32(s);
    u32 pushed = 0;
    for(ASTNode *parameter = first; parameter != 0x0; parameter = parameter->next) {
        pushVariableDeclaration(s, parameter);
        pushed += 1;
    }
    patchU32(s, count, pushed);
}

// For the lists that are never missing and whose count lives in the header.
static u32
pushVariableDeclarations(Serializer *s, ASTNode *first) {
    assert(!isListMissing(first));

    u32 pushed = 0;
    for(ASTNode *declaration = first; declaration != 0x0; declaration = declaration->next) {
        pushVariableDeclaration(s, declaration);
        pushed += 1;
    }
    return pushed;
}

static u32
pushTypes(Serializer *s, ASTNode *first) {
    u32 pushed = 0;
    for(ASTNode *type = first; type != 0x0; type = type->next) {
        pushType(s, type);
        pushed += 1;
    }
    return pushed;
}

static void
pushTypeList(Serializer *s, ASTNode *first) {
    u32 count = reserveU32(s);
    patchU32(s, count, pushTypes(s, first));
}

static u32
pushModifierInvocations(Serializer *s, ASTNode *first) {
    u32 pushed = 0;
    for(ASTNode *modifier = first; modifier != 0x0; modifier = modifier->next) {
        ASTNodeModifierInvocation *invocation = &modifier->modifierInvocationNode;
        pushNodeRange(s, modifier);
        pushType(s, invocation->identifier);
        pushCallArgumentsUnnamed(s, invocation->firstArgumentExpression);
        pushed += 1;
    }
    return pushed;
}

static void
pushPragma(Serializer *s, ASTNode *node) {
    pushNodeHeader(s, ASTNodeType_Pragma, node);
    ASTNodePragma *pragma = &node->pragmaNode;

    pushU32(s, internToken(s, pragma->major));
    TokenId firstTokenId = listGetTokenId(&pragma->following, 0);
    TokenId lastTokenId = listGetTokenId(&pragma->following, pragma->following.count - 1);
    String first = getTokenString(s->tokens, firstTokenId);
    String last = getTokenString(s->tokens, lastTokenId);
    String string = {
        .data = first.data,
        .size = (u32)(last.data - first.data) + last.size,
    };

    pushU32(s, internString(s, string));
}

static void
pushImportDirective(Serializer *s, ASTNode *node) {
    ASTNodeImport *import = &node->importNode;
    pushNodeHeader(s, ASTNodeType_Import | headerField(import->symbols.count, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);

    pushIdentifierToken(s, import->pathTokenId);
    pushIdentifierToken(s, import->unitAliasTokenId);

    for(u32 i = 0; i < import->symbols.count; i++) {
        pushIdentifierToken(s, listGetTokenId(&import->symbols, i));
        pushIdentifierToken(s, listGetTokenId(&import->symbolAliases, i));
    }
}

static void
pushUsing(Serializer *s, ASTNode *node) {
    // [has for type:1][is global:1][is on library:1][identifier count:22]
    ASTNodeUsing *using = &node->usingNode;
    u32 hasForType = using->forType != 0x0;
    u32 header = ASTNodeType_Using
               | headerField(hasForType, 7, 1)
               | headerField(wireFlag(using->global), 8, 1)
               | headerField(using->onLibrary != 0, 9, 1);
    u32 headerIndex = pushNodeHeader(s, header, node);

    patchHeaderField(s, headerIndex, pushTypes(s, using->firstIdentifier), 10, 22);

    pushU32(s, using->operators.count);
    for(u32 i = 0; i < using->operators.count; i++) {
        // A function attached without an operator has none to index with; the
        // deserializer reads the out of range index as no operator.
        pushU32(s, wireOperator(listGetU16(&using->operators, i)) - WIRE_OPERATOR_BASE);
    }

    if(hasForType) {
        pushType(s, using->forType);
    }
}

static void
pushEnumDefinition(Serializer *s, ASTNode *node) {
    ASTNodeEnum *enumNode = &node->enumNode;
    pushNodeHeader(s, ASTNodeType_EnumDefinition | headerField(enumNode->values.count, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);

    pushU32(s, internToken(s, enumNode->nameTokenId));
    for(u32 i = 0; i < enumNode->values.count; i++) {
        pushIdentifierToken(s, listGetTokenId(&enumNode->values, i));
    }
}

static void
pushStruct(Serializer *s, ASTNode *node) {
    u32 header = pushNodeHeader(s, ASTNodeType_Struct, node);

    pushU32(s, internToken(s, node->structNode.nameTokenId));
    u32 memberCount = pushVariableDeclarations(s, node->structNode.firstMember);
    patchHeaderField(s, header, memberCount, HEADER_REST_SHIFT, HEADER_REST_WIDTH);
}

static void
pushError(Serializer *s, ASTNode *node) {
    u32 header = pushNodeHeader(s, ASTNodeType_Error, node);

    ASTNodeError *error = &node->errorNode;
    pushU32(s, internToken(s, error->identifier));
    u32 parameterCount = pushVariableDeclarations(s, error->firstParameter);
    patchHeaderField(s, header, parameterCount, HEADER_REST_SHIFT, HEADER_REST_WIDTH);
}

static void
pushEvent(Serializer *s, ASTNode *node) {
    // [is anonymous:1][parameter count:24]
    ASTNodeEvent *event = &node->eventNode;
    u32 header = pushNodeHeader(s, ASTNodeType_Event | headerField(event->anonymous != 0, 7, 1), node);

    pushU32(s, internToken(s, event->identifier));
    u32 parameterCount = pushVariableDeclarations(s, event->firstParameter);
    patchHeaderField(s, header, parameterCount, 8, 24);
}

static void
pushTypedef(Serializer *s, ASTNode *node) {
    ASTNodeTypedef *typedefNode = &node->typedefNode;
    u32 id = internToken(s, typedefNode->identifier);
    pushNodeHeader(s, ASTNodeType_Typedef | headerField(id, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);
    pushType(s, typedefNode->type);
}

static void
pushConstVariable(Serializer *s, ASTNode *node) {
    ASTNodeConstVariable *constNode = &node->constVariableNode;
    u32 id = internToken(s, constNode->identifier);
    pushNodeHeader(s, ASTNodeType_ConstVariable | headerField(id, HEADER_REST_SHIFT, HEADER_REST_WIDTH), node);
    pushType(s, constNode->type);
    pushExpression(s, constNode->expression);
}

static void
pushStateVariableDeclaration(Serializer *s, ASTNode *node) {
    // [visibility:3][mutability:3][is override:1][has expression:1]
    ASTNodeConstVariable *decl = &node->constVariableNode;
    u32 isOverride = wireFlag(decl->override);
    u32 hasExpression = decl->expression != 0x0;
    u32 header = ASTNodeType_StateVariableDeclaration
               | headerField(wireVariableVisibility(s, decl->visibility), 7, 3)
               | headerField(wireVariableMutability(s, decl->mutability), 10, 3)
               | headerField(isOverride, 13, 1)
               | headerField(hasExpression, 14, 1);
    pushNodeHeader(s, header, node);

    pushIdentifierToken(s, decl->identifier);
    pushType(s, decl->type);

    if(isOverride) {
        pushTypeList(s, decl->firstOverride);
    }

    if(hasExpression) {
        pushExpression(s, decl->expression);
    }
}

static void
pushFunctionDefinition(Serializer *s, ASTNode *node, u32 contractNameId) {
    // [visibility:3][state mutability:3][is virtual:1][is override:1]
    // [has body:1][is constructor:1][modifier count:15]
    ASTNodeFunctionDefinition *function = &node->functionDefinitionNode;
    u32 nameId = internToken(s, function->name);

    // A function named after its contract is a constructor from before 0.5.
    u32 isConstructor = 0;
    if(node->type == ASTNodeType_FunctionDefinition) {
        if(contractNameId != INVALID_TOKEN_ID) {
            isConstructor = nameId == contractNameId;
        }
    }

    u32 isOverride = wireFlag(function->override);
    u32 hasBody = function->body != 0x0;
    u32 header = node->type
               | headerField(wireFunctionVisibility(s, function->visibility), 7, 3)
               | headerField(wireStateMutability(s, function->stateMutability), 10, 3)
               | headerField(wireFlag(function->virtual), 13, 1)
               | headerField(isOverride, 14, 1)
               | headerField(hasBody, 15, 1)
               | headerField(isConstructor, 16, 1);
    u32 headerIndex = pushNodeHeader(s, header, node);

    pushU32(s, nameId);
    pushParameters(s, function->firstParameter);

    if(isOverride) {
        pushTypeList(s, function->firstOverride);
    }

    // The parser gives an omitted `returns` and an empty `returns ()` the same
    // empty list; both go out as missing, which is what an omitted one means.
    if(function->firstReturnParameter == 0x0) {
        pushU32(s, WIRE_LIST_MISSING);
    } else {
        pushParameters(s, function->firstReturnParameter);
    }

    patchHeaderField(s, headerIndex, pushModifierInvocations(s, function->firstModifier), 17, 15);

    if(hasBody) {
        pushStatement(s, function->body);
    }
}

static void
pushModifierDefinition(Serializer *s, ASTNode *node) {
    // [is virtual:1][is override:1][has body:1]
    ASTNodeFunctionDefinition *function = &node->functionDefinitionNode;
    u32 isOverride = wireFlag(function->override);
    u32 hasBody = function->body != 0x0;
    u32 header = ASTNodeType_ModifierDefinition
               | headerField(wireFlag(function->virtual), 7, 1)
               | headerField(isOverride, 8, 1)
               | headerField(hasBody, 9, 1);
    pushNodeHeader(s, header, node);

    pushU32(s, internToken(s, function->name));
    pushParameters(s, function->firstParameter);

    if(isOverride) {
        pushTypeList(s, function->firstOverride);
    }

    if(hasBody) {
        pushStatement(s, function->body);
    }
}

static void
pushInheritanceSpecifier(Serializer *s, ASTNode *node) {
    pushNodeRange(s, node);

    ASTNodeInheritanceSpecifier *inheritance = &node->inheritanceSpecifierNode;
    pushType(s, inheritance->identifier);

    // The deserializers expect a base without parentheses to carry an empty
    // argument list rather than a missing one.
    ASTNode *firstArgument = inheritance->firstArgumentExpression;
    if(isListMissing(firstArgument)) {
        firstArgument = 0x0;
    }
    pushCallArgumentsUnnamed(s, firstArgument);
}

static void
pushContractDefinition(Serializer *s, ASTNode *node) {
    // [has layout:1][base contract count:24]
    ASTNodeContractDefinition *contract = &node->contractDefinitionNode;
    u32 hasLayout = contract->layoutExpression != 0x0;
    u32 header = pushNodeHeader(s, node->type | headerField(hasLayout, 7, 1), node);

    u32 contractNameId = internToken(s, contract->name);
    pushU32(s, contractNameId);

    u32 baseContractsPushed = 0;
    for(ASTNode *baseContract = contract->firstBaseContract; baseContract != 0x0; baseContract = baseContract->next) {
        pushInheritanceSpecifier(s, baseContract);
        baseContractsPushed += 1;
    }
    patchHeaderField(s, header, baseContractsPushed, 8, 24);

    if(hasLayout) {
        pushExpression(s, contract->layoutExpression);
    }

    u32 elementCount = reserveU32(s);
    u32 elementsPushed = 0;
    for(ASTNode *element = contract->firstElement; element != 0x0; element = element->next) {
        pushASTNode(s, element, contractNameId);
        elementsPushed += 1;
    }
    patchU32(s, elementCount, elementsPushed);
}

static void
pushConstructorDefinition(Serializer *s, ASTNode *node) {
    // [visibility:3][state mutability:3][modifier count:19]
    ASTNodeConstructorDefinition *constructor = &node->constructorDefinitionNode;
    u32 header = ASTNodeType_ConstructorDefinition
               | headerField(wireFunctionVisibility(s, constructor->visibility), 7, 3)
               | headerField(wireStateMutability(s, constructor->stateMutability), 10, 3);
    u32 headerIndex = pushNodeHeader(s, header, node);

    pushParameters(s, constructor->firstParameter);
    patchHeaderField(s, headerIndex, pushModifierInvocations(s, constructor->firstModifier), 13, 19);

    pushStatement(s, constructor->body);
}

static void
pushASTNode(Serializer *s, ASTNode *node, u32 contractNameId) {
    switch(node->type) {
        case ASTNodeType_Pragma: {
            pushPragma(s, node);
        } break;
        case ASTNodeType_Import: {
            pushImportDirective(s, node);
        } break;
        case ASTNodeType_Using: {
            pushUsing(s, node);
        } break;
        case ASTNodeType_EnumDefinition: {
            pushEnumDefinition(s, node);
        } break;
        case ASTNodeType_Struct: {
            pushStruct(s, node);
        } break;
        case ASTNodeType_Error: {
            pushError(s, node);
        } break;
        case ASTNodeType_Event: {
            pushEvent(s, node);
        } break;
        case ASTNodeType_Typedef: {
            pushTypedef(s, node);
        } break;
        case ASTNodeType_ConstVariable: {
            pushConstVariable(s, node);
        } break;
        case ASTNodeType_StateVariableDeclaration: {
            pushStateVariableDeclaration(s, node);
        } break;
        case ASTNodeType_FallbackFunction:
        case ASTNodeType_ReceiveFunction:
        case ASTNodeType_FunctionDefinition: {
            pushFunctionDefinition(s, node, contractNameId);
        } break;
        case ASTNodeType_ConstructorDefinition: {
            pushConstructorDefinition(s, node);
        } break;
        case ASTNodeType_ModifierDefinition: {
            pushModifierDefinition(s, node);
        } break;
        case ASTNodeType_LibraryDefinition:
        case ASTNodeType_ContractDefinition:
        case ASTNodeType_InterfaceDefinition:
        case ASTNodeType_AbstractContractDefinition: {
            pushContractDefinition(s, node);
        } break;
        default: {
            assert(0);
        } break;
    }
};

static void
pushSourceUnit(Serializer *s, ASTNode *node) {
    u32 header = pushNodeHeader(s, ASTNodeType_SourceUnit, node);

    u32 pushed = 0;
    for(ASTNode *child = node->sourceUnitNode.firstChild; child != 0x0; child = child->next) {
        pushASTNode(s, child, INVALID_TOKEN_ID);
        pushed += 1;
    }
    patchHeaderField(s, header, pushed, HEADER_REST_SHIFT, HEADER_REST_WIDTH);
}

#define WORD_CAPACITY_MIN 512

static void
pushStringTable(Serializer *s) {
    ensureWords(s, s->stringCount * 2);
    u32 *cursor = s->wordsCursor;
    for(u32 i = 0; i < s->stringCount; i++) {
        *cursor++ = s->strings[i].offset;
        *cursor++ = s->strings[i].length;
    }
    s->wordsCursor = cursor;
}

static String
serialize(Serializer *s, ASTNode *node, u32 inputSize) {
    // Measured on the fixtures: a byte of source takes about a word with
    // ranges and under half of one without. A wrong guess only costs a copy.
    u32 wordCapacity = MAX(WORD_CAPACITY_MIN, s->includeRanges ? inputSize : inputSize / 2);
    s->wordsBase = arrayPush(s->arena, u32, wordCapacity);
    s->wordsCursor = s->wordsBase + WIRE_HEADER_WORD_COUNT;
    s->wordsEnd = s->wordsBase + wordCapacity;
    assert(((size_t)s->wordsBase & 3) == 0);

    pushSourceUnit(s, node);

    u32 stringTableWordOffset = (u32)(s->wordsCursor - s->wordsBase);
    pushStringTable(s);

    s->wordsBase[0] = s->includeRanges ? WIRE_FLAG_RANGES : 0;
    s->wordsBase[1] = s->stringCount;
    s->wordsBase[2] = stringTableWordOffset;

    return (String){
        .data = (u8 *)s->wordsBase,
        .size = (size_t)((u8 *)s->wordsCursor - (u8 *)s->wordsBase),
    };
}
