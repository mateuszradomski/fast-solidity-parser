enum {
    TokenType_None,
    TokenType_Library,
    TokenType_Contract,
    TokenType_Abstract,
    TokenType_Interface,
    TokenType_Struct,
    TokenType_Private,
    TokenType_Transient,
    TokenType_Immutable,
    TokenType_Constant,
    TokenType_Function,
    TokenType_Internal,
    TokenType_Pure,
    TokenType_At,
    TokenType_Layout,
    TokenType_Payable,
    TokenType_New,
    TokenType_Return,
    TokenType_Returns,
    TokenType_Memory,
    TokenType_While,
    TokenType_For,
    TokenType_Import,
    TokenType_As,
    TokenType_Is,
    TokenType_From,
    TokenType_External,
    TokenType_View,
    TokenType_Public,
    TokenType_Override,
    TokenType_Virtual,
    TokenType_Modifier,
    TokenType_Fallback,
    TokenType_Receive,
    TokenType_Enum,
    TokenType_Type,
    TokenType_Indexed,
    TokenType_Event,
    TokenType_Anonymous,
    TokenType_Error,
    TokenType_Using,
    TokenType_Global,
    TokenType_Delete,
    TokenType_True,
    TokenType_False,
    TokenType_Unchecked,
    TokenType_If,
    TokenType_Else,
    TokenType_Do,
    TokenType_Continue,
    TokenType_Break,
    TokenType_Try,
    TokenType_Catch,
    TokenType_Emit,
    TokenType_Revert,
    TokenType_Assembly,
    TokenType_Pragma,
    TokenType_Mapping,
    TokenType_Storage,
    TokenType_Calldata,
    TokenType_Wei,
    TokenType_Gwei,
    TokenType_Ether,
    TokenType_Seconds,
    TokenType_Minutes,
    TokenType_Hours,
    TokenType_Days,
    TokenType_Weeks,
    TokenType_Years,
    TokenType_Exclamation,
    TokenType_Tylde,
    TokenType_PlusPlus,
    TokenType_MinusMinus,
    TokenType_Plus,
    TokenType_Minus,
    TokenType_Percent,
    TokenType_Divide,
    TokenType_Star,
    TokenType_StarStar,
    TokenType_Ampersand,
    TokenType_Pipe,
    TokenType_Carrot,
    TokenType_LeftShift,
    TokenType_RightShift,
    TokenType_RightShiftZero,
    TokenType_LTick,
    TokenType_RTick,
    TokenType_LeftEqual,
    TokenType_RightEqual,
    TokenType_EqualEqual,
    TokenType_NotEqual,
    TokenType_LogicalAnd,
    TokenType_LogicalOr,
    TokenType_QuestionMark,
    TokenType_Equal,
    TokenType_OrEqual,
    TokenType_XorEqual,
    TokenType_AndEqual,
    TokenType_LeftShiftEqual,
    TokenType_RightShiftEqual,
    TokenType_PlusEqual,
    TokenType_MinusEqual,
    TokenType_StarEqual,
    TokenType_DivideEqual,
    TokenType_PercentEqual,
    TokenType_LBracket,
    TokenType_RBracket,
    TokenType_LBrace,
    TokenType_RBrace,
    TokenType_LParen,
    TokenType_RParen,
    TokenType_Colon,
    TokenType_Semicolon,
    TokenType_Comma,
    TokenType_Dot,
    TokenType_Symbol,
    TokenType_StringLit,
    TokenType_HexStringLit,
    TokenType_UnicodeStringLit,
    TokenType_NumberLit,
    TokenType_HexNumberLit,
    TokenType_Constructor,
    TokenType_Szabo,
    TokenType_Finney,
    TokenType_EOF,
    TokenType_Count,
};

typedef u16 TokenType;

#define TOKEN_TYPE_MASK          ((TokenType)0x7fff)
#define TOKEN_COMMENT_AFTER_FLAG ((TokenType)0x8000)

#define INVALID_TOKEN_ID ((u32)(-1))
typedef u32 TokenId;

typedef struct TokenIdBucket {
    TokenId tokens[16];
    u32 count;
    struct TokenIdBucket *next;
} TokenIdBucket;

typedef struct TokenIdList {
    TokenIdBucket *first;
    TokenIdBucket *last;
    u32 count;
} TokenIdList;

typedef struct Token {
    TokenType type;
    String string;
} Token;

typedef struct TokenizeResult {
    TokenType *tokenTypes;
    String *tokenStrings;
    u32 count;
    u32 capacity;

    u32 sourceSize;
} TokenizeResult;

static String
tokenTypeToString(TokenType tokenType) {
    switch(tokenType) {
        case TokenType_None: return LIT_TO_STR("None");
        case TokenType_Library: return LIT_TO_STR("Library");
        case TokenType_Contract: return LIT_TO_STR("Contract");
        case TokenType_Abstract: return LIT_TO_STR("Abstract");
        case TokenType_Interface: return LIT_TO_STR("Interface");
        case TokenType_Struct: return LIT_TO_STR("Struct");
        case TokenType_Private: return LIT_TO_STR("Private");
        case TokenType_Transient: return LIT_TO_STR("Transient");
        case TokenType_Immutable: return LIT_TO_STR("Immutable");
        case TokenType_At: return LIT_TO_STR("At");
        case TokenType_Layout: return LIT_TO_STR("Layout");
        case TokenType_Constant: return LIT_TO_STR("Constant");
        case TokenType_Function: return LIT_TO_STR("Function");
        case TokenType_Internal: return LIT_TO_STR("Internal");
        case TokenType_Pure: return LIT_TO_STR("Pure");
        case TokenType_Payable: return LIT_TO_STR("Payable");
        case TokenType_New: return LIT_TO_STR("New");
        case TokenType_Return: return LIT_TO_STR("Return");
        case TokenType_Returns: return LIT_TO_STR("Returns");
        case TokenType_Memory: return LIT_TO_STR("Memory");
        case TokenType_While: return LIT_TO_STR("While");
        case TokenType_For: return LIT_TO_STR("For");
        case TokenType_Import: return LIT_TO_STR("Import");
        case TokenType_As: return LIT_TO_STR("As");
        case TokenType_Is: return LIT_TO_STR("Is");
        case TokenType_From: return LIT_TO_STR("From");
        case TokenType_External: return LIT_TO_STR("External");
        case TokenType_View: return LIT_TO_STR("View");
        case TokenType_Public: return LIT_TO_STR("Public");
        case TokenType_Override: return LIT_TO_STR("Override");
        case TokenType_Virtual: return LIT_TO_STR("Virtual");
        case TokenType_Modifier: return LIT_TO_STR("Modifier");
        case TokenType_Fallback: return LIT_TO_STR("Fallback");
        case TokenType_Receive: return LIT_TO_STR("Receive");
        case TokenType_Enum: return LIT_TO_STR("Enum");
        case TokenType_Type: return LIT_TO_STR("Type");
        case TokenType_Indexed: return LIT_TO_STR("Indexed");
        case TokenType_Event: return LIT_TO_STR("Event");
        case TokenType_Anonymous: return LIT_TO_STR("Anonymous");
        case TokenType_Error: return LIT_TO_STR("Error");
        case TokenType_Using: return LIT_TO_STR("Using");
        case TokenType_Global: return LIT_TO_STR("Global");
        case TokenType_Delete: return LIT_TO_STR("delete");
        case TokenType_True: return LIT_TO_STR("True");
        case TokenType_False: return LIT_TO_STR("False");
        case TokenType_Unchecked: return LIT_TO_STR("Unchecked");
        case TokenType_If: return LIT_TO_STR("If");
        case TokenType_Else: return LIT_TO_STR("Else");
        case TokenType_Do: return LIT_TO_STR("Do");
        case TokenType_Continue: return LIT_TO_STR("Continue");
        case TokenType_Break: return LIT_TO_STR("Break");
        case TokenType_Try: return LIT_TO_STR("Try");
        case TokenType_Catch: return LIT_TO_STR("Catch");
        case TokenType_Emit: return LIT_TO_STR("Emit");
        case TokenType_Revert: return LIT_TO_STR("Revert");
        case TokenType_Assembly: return LIT_TO_STR("Assembly");
        case TokenType_Pragma: return LIT_TO_STR("Pragma");
        case TokenType_Mapping: return LIT_TO_STR("Mapping");
        case TokenType_Storage: return LIT_TO_STR("Storage");
        case TokenType_Calldata: return LIT_TO_STR("Calldata");
        case TokenType_Wei: return LIT_TO_STR("Wei");
        case TokenType_Gwei: return LIT_TO_STR("Gwei");
        case TokenType_Ether: return LIT_TO_STR("Ether");
        case TokenType_Seconds: return LIT_TO_STR("Seconds");
        case TokenType_Minutes: return LIT_TO_STR("Minutes");
        case TokenType_Hours: return LIT_TO_STR("Hours");
        case TokenType_Days: return LIT_TO_STR("Days");
        case TokenType_Weeks: return LIT_TO_STR("Weeks");
        case TokenType_Years: return LIT_TO_STR("Years");
        case TokenType_Szabo: return LIT_TO_STR("Szabo");
        case TokenType_Finney: return LIT_TO_STR("Finney");
        case TokenType_Exclamation: return LIT_TO_STR("!");
        case TokenType_Plus: return LIT_TO_STR("+");
        case TokenType_Minus: return LIT_TO_STR("-");
        case TokenType_Percent: return LIT_TO_STR("%");
        case TokenType_Divide: return LIT_TO_STR("/");
        case TokenType_Star: return LIT_TO_STR("*");
        case TokenType_StarStar: return LIT_TO_STR("**");
        case TokenType_Ampersand: return LIT_TO_STR("&");
        case TokenType_Pipe: return LIT_TO_STR("|");
        case TokenType_Carrot: return LIT_TO_STR("^");
        case TokenType_LeftShift: return LIT_TO_STR("<<");
        case TokenType_RightShift: return LIT_TO_STR(">>");
        case TokenType_RightShiftZero: return LIT_TO_STR(">>>");
        case TokenType_Tylde: return LIT_TO_STR("~");
        case TokenType_PlusPlus: return LIT_TO_STR("++");
        case TokenType_MinusMinus: return LIT_TO_STR("--");
        case TokenType_QuestionMark: return LIT_TO_STR("?");
        case TokenType_LeftEqual: return LIT_TO_STR("<=");
        case TokenType_RightEqual: return LIT_TO_STR(">=");
        case TokenType_Equal: return LIT_TO_STR("=");
        case TokenType_OrEqual: return LIT_TO_STR("|=");
        case TokenType_XorEqual: return LIT_TO_STR("^=");
        case TokenType_AndEqual: return LIT_TO_STR("&=");
        case TokenType_LeftShiftEqual: return LIT_TO_STR("<<=");
        case TokenType_RightShiftEqual: return LIT_TO_STR(">>=");
        case TokenType_PlusEqual: return LIT_TO_STR("+=");
        case TokenType_MinusEqual: return LIT_TO_STR("-=");
        case TokenType_StarEqual: return LIT_TO_STR("*=");
        case TokenType_DivideEqual: return LIT_TO_STR("/=");
        case TokenType_PercentEqual: return LIT_TO_STR("%=");
        case TokenType_EqualEqual: return LIT_TO_STR("==");
        case TokenType_NotEqual: return LIT_TO_STR("!=");
        case TokenType_LogicalAnd: return LIT_TO_STR("&&");
        case TokenType_LogicalOr: return LIT_TO_STR("||");
        case TokenType_LBracket: return LIT_TO_STR("LBracket");
        case TokenType_RBracket: return LIT_TO_STR("RBracket");
        case TokenType_LBrace: return LIT_TO_STR("LBrace");
        case TokenType_RBrace: return LIT_TO_STR("RBrace");
        case TokenType_LParen: return LIT_TO_STR("LParen");
        case TokenType_RParen: return LIT_TO_STR("RParen");
        case TokenType_LTick: return LIT_TO_STR("<");
        case TokenType_RTick: return LIT_TO_STR(">");
        case TokenType_Colon: return LIT_TO_STR("Colon");
        case TokenType_Semicolon: return LIT_TO_STR("Semicolon");
        case TokenType_Comma: return LIT_TO_STR("Comma");
        case TokenType_Dot: return LIT_TO_STR("Dot");
        case TokenType_Symbol: return LIT_TO_STR("Symbol");
        case TokenType_StringLit: return LIT_TO_STR("StringLit");
        case TokenType_HexStringLit: return LIT_TO_STR("HexStringLit");
        case TokenType_NumberLit: return LIT_TO_STR("NumberLit");
        case TokenType_HexNumberLit: return LIT_TO_STR("HexNumberLit");
        case TokenType_UnicodeStringLit: return LIT_TO_STR("UnicodeStringLit");
        case TokenType_Constructor: return LIT_TO_STR("Constructor");
        case TokenType_Count: return LIT_TO_STR("Count");
        case TokenType_EOF: return LIT_TO_STR("EOF");
        default: return LIT_TO_STR("<UNKNOWN>");
    }
}

static u32
getBinaryOperatorPrecedence(TokenType type) {
    static s8 LUT[] = {
        -5, -5, -4, -4, -4, -3, -7, -9,
        -8, -6, -6, -6, -10, -10, -10, -10,
        -11, -11, -12, -13, -14, -15, -15, -15,
        -15, -15, -15, -15, -15, -15, -15, -15
    };

    if(type >= TokenType_Plus && type <= TokenType_PercentEqual) {
        return LUT[type - TokenType_Plus];
    } else {
        return 0;
    }
}

static TokenIdBucket *
listPushTokenId(TokenIdList *list, TokenId token, Arena *arena) {
    TokenIdBucket *bucket = 0x0;
    if(list->count == 0) {
        assert(list->first == 0x0);
        assert(list->last == 0x0);
        bucket = structPush(arena, TokenIdBucket);
        bucket->count = 0;
        SLL_QUEUE_PUSH(list->first, list->last, bucket);
    } else {
        bucket = list->last;
    }

    if(bucket->count >= ARRAY_LENGTH(bucket->tokens)) {
        bucket = structPush(arena, TokenIdBucket);
        bucket->count = 0;
        SLL_QUEUE_PUSH(list->first, list->last, bucket);
    }

    bucket->tokens[bucket->count++] = token;
    list->count += 1;

    return bucket;
}

static TokenId
listGetTokenId(TokenIdList *list, u32 index) {
    assert(index < list->count);
    TokenIdBucket *bucket = list->first;
    for(u32 i = 0; i < index / ARRAY_LENGTH(bucket->tokens); i++) {
        bucket = bucket->next;
    }

    return bucket->tokens[index % ARRAY_LENGTH(bucket->tokens)];
}

static TokenizeResult
allocateTokenSpace(Arena *arena, u32 capacity, u32 sourceSize) {
    TokenizeResult result = {0};
    result.tokenTypes = arrayPush(arena, TokenType, capacity);
    result.tokenStrings = arrayPush(arena, String, capacity);
    result.capacity = capacity;
    result.sourceSize = capacity;
    return result;
}

static TokenType
getTokenType(TokenizeResult tokens, TokenId tokenId) {
    return tokens.tokenTypes[tokenId] & TOKEN_TYPE_MASK;
}

static bool
tokenHasCommentAfter(TokenizeResult tokens, TokenId tokenId) {
    return tokens.tokenTypes[tokenId] >> 15;
}

static String
getTokenString(TokenizeResult tokens, TokenId tokenId) {
    return tokens.tokenStrings[tokenId];
}

static void
pushToken(TokenizeResult *result, TokenType tokenType, String string) {
    assert(result->count < result->capacity);

    result->tokenTypes[result->count] = tokenType;
    result->tokenStrings[result->count] = string;
    result->count += 1;
}

static void
markCommentAfterLastToken(TokenizeResult *result) {
    if(result->count > 0) {
        result->tokenTypes[result->count - 1] |= TOKEN_COMMENT_AFTER_FLAG;
    }
}

static const u8 isIdentifierChar[256] = {
    ['_'] = 1, ['$'] = 1,
    ['0' ... '9'] = 1,
    ['A' ... 'Z'] = 1,
    ['a' ... 'z'] = 1,
};

static const TokenType singleCharTokenLUT[256] = {
    ['['] = TokenType_LBracket,
    [']'] = TokenType_RBracket,
    ['{'] = TokenType_LBrace,
    ['}'] = TokenType_RBrace,
    ['('] = TokenType_LParen,
    [')'] = TokenType_RParen,
    [':'] = TokenType_Colon,
    [';'] = TokenType_Semicolon,
    [','] = TokenType_Comma,
    ['~'] = TokenType_Tylde,
    ['?'] = TokenType_QuestionMark,
};

static const u8 charClass[256] = {
    ['0'] = 0x3, ['1'] = 0x3, ['2'] = 0x3, ['3'] = 0x3, ['4'] = 0x3,
    ['5'] = 0x3, ['6'] = 0x3, ['7'] = 0x3, ['8'] = 0x3, ['9'] = 0x3,

    ['a'] = 0x2, ['b'] = 0x2, ['c'] = 0x2, ['d'] = 0x2, ['e'] = 0x2, ['f'] = 0x2,
    ['A'] = 0x2, ['B'] = 0x2, ['C'] = 0x2, ['D'] = 0x2, ['E'] = 0x2, ['F'] = 0x2,

    ['_'] = 0x3,
};

#define IS_DEC(b) (charClass[(b)] & 1)
#define IS_HEX(b) (charClass[(b)] & 2)

static Token
tokenizeNumberLiteral(ByteConsumer *c, u8 byte) {
    u8 *start = c->head - 1;
    TokenType type = TokenType_NumberLit;
    u8 next = peekByte(c);

    if (byte == '0' && (next == 'x' || next == 'X')) {
        consumeByte(c);
        while (IS_HEX(peekByte(c))) consumeByte(c);
        type = TokenType_HexNumberLit;
    } else {
        while (IS_DEC(peekByte(c))) consumeByte(c);

        if(peekByte(c) == '.' && isDigit(peekString(c, 2).data[1])) {
            consumeByte(c);
            while (IS_DEC(peekByte(c))) consumeByte(c);
        }

        u8 e = peekByte(c);
        if (e == 'e' || e == 'E') {
            consumeByte(c);
            u8 s = peekByte(c);
            if (s == '-' || s == '+') consumeByte(c);
            while (IS_DEC(peekByte(c))) consumeByte(c);
        }
    }

    return (Token){
        .type = type,
        .string = { .data = start, .size = (size_t)(c->head - start) },
    };
}

static TokenType
categorizeSymbolSwitch(String symbol) {
    switch(symbol.size) {
        case 2: {
            if(stringMatch(symbol, LIT_TO_STR("as"))) return TokenType_As;
            if(stringMatch(symbol, LIT_TO_STR("do"))) return TokenType_Do;
            if(stringMatch(symbol, LIT_TO_STR("if"))) return TokenType_If;
            if(stringMatch(symbol, LIT_TO_STR("is"))) return TokenType_Is;
            return TokenType_Symbol;
        }break;
        case 3: {
            if(stringMatch(symbol, LIT_TO_STR("for"))) return TokenType_For;
            if(stringMatch(symbol, LIT_TO_STR("new"))) return TokenType_New;
            if(stringMatch(symbol, LIT_TO_STR("try"))) return TokenType_Try;
            if(stringMatch(symbol, LIT_TO_STR("wei"))) return TokenType_Wei;
            return TokenType_Symbol;
        } break;
        case 4: {
            if(stringMatch(symbol, LIT_TO_STR("days"))) return TokenType_Days;
            if(stringMatch(symbol, LIT_TO_STR("else"))) return TokenType_Else;
            if(stringMatch(symbol, LIT_TO_STR("emit"))) return TokenType_Emit;
            if(stringMatch(symbol, LIT_TO_STR("enum"))) return TokenType_Enum;
            if(stringMatch(symbol, LIT_TO_STR("from"))) return TokenType_From;
            if(stringMatch(symbol, LIT_TO_STR("gwei"))) return TokenType_Gwei;
            if(stringMatch(symbol, LIT_TO_STR("pure"))) return TokenType_Pure;
            if(stringMatch(symbol, LIT_TO_STR("true"))) return TokenType_True;
            if(stringMatch(symbol, LIT_TO_STR("type"))) return TokenType_Type;
            if(stringMatch(symbol, LIT_TO_STR("view"))) return TokenType_View;
            return TokenType_Symbol;
        } break;
        case 5: {
            if(stringMatch(symbol, LIT_TO_STR("break"))) return TokenType_Break;
            if(stringMatch(symbol, LIT_TO_STR("catch"))) return TokenType_Catch;
            if(stringMatch(symbol, LIT_TO_STR("error"))) return TokenType_Error;
            if(stringMatch(symbol, LIT_TO_STR("ether"))) return TokenType_Ether;
            if(stringMatch(symbol, LIT_TO_STR("event"))) return TokenType_Event;
            if(stringMatch(symbol, LIT_TO_STR("false"))) return TokenType_False;
            if(stringMatch(symbol, LIT_TO_STR("hours"))) return TokenType_Hours;
            if(stringMatch(symbol, LIT_TO_STR("using"))) return TokenType_Using;
            if(stringMatch(symbol, LIT_TO_STR("weeks"))) return TokenType_Weeks;
            if(stringMatch(symbol, LIT_TO_STR("while"))) return TokenType_While;
            if(stringMatch(symbol, LIT_TO_STR("years"))) return TokenType_Years;
            if(stringMatch(symbol, LIT_TO_STR("szabo"))) return TokenType_Szabo;
            return TokenType_Symbol;
        } break;
        case 6: {
            if(stringMatch(symbol, LIT_TO_STR("delete"))) return TokenType_Delete;
            if(stringMatch(symbol, LIT_TO_STR("global"))) return TokenType_Global;
            if(stringMatch(symbol, LIT_TO_STR("import"))) return TokenType_Import;
            if(stringMatch(symbol, LIT_TO_STR("memory"))) return TokenType_Memory;
            if(stringMatch(symbol, LIT_TO_STR("pragma"))) return TokenType_Pragma;
            if(stringMatch(symbol, LIT_TO_STR("public"))) return TokenType_Public;
            if(stringMatch(symbol, LIT_TO_STR("return"))) return TokenType_Return;
            if(stringMatch(symbol, LIT_TO_STR("revert"))) return TokenType_Revert;
            if(stringMatch(symbol, LIT_TO_STR("struct"))) return TokenType_Struct;
            if(stringMatch(symbol, LIT_TO_STR("finney"))) return TokenType_Finney;
            return TokenType_Symbol;
        } break;
        case 7: {
            if(stringMatch(symbol, LIT_TO_STR("indexed"))) return TokenType_Indexed;
            if(stringMatch(symbol, LIT_TO_STR("library"))) return TokenType_Library;
            if(stringMatch(symbol, LIT_TO_STR("mapping"))) return TokenType_Mapping;
            if(stringMatch(symbol, LIT_TO_STR("minutes"))) return TokenType_Minutes;
            if(stringMatch(symbol, LIT_TO_STR("payable"))) return TokenType_Payable;
            if(stringMatch(symbol, LIT_TO_STR("private"))) return TokenType_Private;
            if(stringMatch(symbol, LIT_TO_STR("receive"))) return TokenType_Receive;
            if(stringMatch(symbol, LIT_TO_STR("returns"))) return TokenType_Returns;
            if(stringMatch(symbol, LIT_TO_STR("seconds"))) return TokenType_Seconds;
            if(stringMatch(symbol, LIT_TO_STR("storage"))) return TokenType_Storage;
            if(stringMatch(symbol, LIT_TO_STR("virtual"))) return TokenType_Virtual;
            return TokenType_Symbol;
        } break;
        case 8: {
            if(stringMatch(symbol, LIT_TO_STR("abstract"))) return TokenType_Abstract;
            if(stringMatch(symbol, LIT_TO_STR("assembly"))) return TokenType_Assembly;
            if(stringMatch(symbol, LIT_TO_STR("calldata"))) return TokenType_Calldata;
            if(stringMatch(symbol, LIT_TO_STR("constant"))) return TokenType_Constant;
            if(stringMatch(symbol, LIT_TO_STR("continue"))) return TokenType_Continue;
            if(stringMatch(symbol, LIT_TO_STR("contract"))) return TokenType_Contract;
            if(stringMatch(symbol, LIT_TO_STR("external"))) return TokenType_External;
            if(stringMatch(symbol, LIT_TO_STR("fallback"))) return TokenType_Fallback;
            if(stringMatch(symbol, LIT_TO_STR("function"))) return TokenType_Function;
            if(stringMatch(symbol, LIT_TO_STR("internal"))) return TokenType_Internal;
            if(stringMatch(symbol, LIT_TO_STR("modifier"))) return TokenType_Modifier;
            if(stringMatch(symbol, LIT_TO_STR("override"))) return TokenType_Override;
            return TokenType_Symbol;
        } break;
        case 9:  {
            if(stringMatch(symbol, LIT_TO_STR("anonymous"))) return TokenType_Anonymous;
            if(stringMatch(symbol, LIT_TO_STR("immutable"))) return TokenType_Immutable;
            if(stringMatch(symbol, LIT_TO_STR("interface"))) return TokenType_Interface;
            if(stringMatch(symbol, LIT_TO_STR("unchecked"))) return TokenType_Unchecked;
            return TokenType_Symbol;
        }break;
        case 11: {
            if(stringMatch(symbol, LIT_TO_STR("constructor"))) return TokenType_Constructor;
            return TokenType_Symbol;
        } break;
        default: {
            return TokenType_Symbol;
        }
    }
}

#include "src/engine/table.h"

static TokenType
categorizeSymbolPTable(String symbol) {
    const u8 *actual = symbol.data;
    u32 size = (u32)symbol.size;

    u32 preHash = (((u32)*(u16 *)actual) << 16) | ((u32)*(u16 *)(actual + size - 2));
    u32 index = ((preHash * keywordHashC) >> keywordHashS) & 255;

    if(keywordPreHashes[index] != preHash) {
        return TokenType_Symbol;
    }

    if(keywordLens[index] != size) {
        return TokenType_Symbol;
    }

    if(size <= 4) {
        return keywordTypes[index];
    }

    const u8 *expected = (const u8 *)keywordTexts[index];
    u64 diff = *(u64 *)actual ^ *(u64 *)expected;
    if (size < 8) {
        diff <<= (8 - size) << 3;
    } else if (size > 8) {
        diff |= *(u64 *)(actual + size - 8) ^ *(u64 *)(expected + size - 8);
    }
    return diff == 0 ? keywordTypes[index] : TokenType_Symbol;
}

static TokenType
categorizeSymbol(String symbol) {
    return categorizeSymbolPTable(symbol);
}

static u32
consumeUntilDelimiter(ByteConsumer *c, u8 delimiter) {
    u32 remaining = (size_t)(c->end - c->head);
    u8 *found = memchr(c->head, delimiter, remaining);
    u32 read = found ? (u32)(found - c->head) : remaining;
    c->head += read;
    return read;
}

static u32
consumeUntilMultilineCommentEnd(ByteConsumer *c) {
    u32 read = 0;

    while(peekByte(c)) {
        u32 remaining = (size_t)(c->end - c->head) - 1;
        u8 *found = memchr(c->head + 1, '/', remaining);
        if(!found) {
            // Unterminated: the comment owns everything up to the end of input.
            read += (u32)(c->end - c->head);
            c->head = c->end;
            break;
        }
        u32 skip = (u32)(found - c->head);
        read += skip;
        c->head = found;
        if(found[-1] == '*') {
            read += 1;
            c->head += 1;
            break;
        }
        read += 1;
        c->head += 1;
    }

    return read;
}

static String
parseStringWithEscapes(ByteConsumer *c, u8 delimiter) {
    String symbol = { .data = c->head, .size = 0 };

    u8 *start = c->head;
    u8 *p = start;
    for (;;) {
        u8 *d = memchr(p, delimiter, (size_t)(c->end - p));
        if(d == 0x0) {
            // Unterminated: the literal owns everything up to the end of input.
            c->head = c->end;
            symbol.size = (size_t)(c->end - start);
            return symbol;
        }
        u8 *b = d;
        while (b > start && b[-1] == '\\') b--;
        if (((d - b) & 1) == 0) {
            c->head = d + 1;

            symbol.size = d - start;
            return symbol;
        }
        p = d + 1;
    }
}

#ifndef WASM
static void
printTokenHistogram(TokenizeResult *t) {
    assert(t != 0x0);

    u32 counts[TokenType_Count] = {0};
    for(u32 i = 0; i < t->count; i++) {
        TokenType type = getTokenType(*t, i);
        assert(type < TokenType_Count);
        counts[type] += 1;
    }

    u32 order[TokenType_Count];
    for(u32 i = 0; i < TokenType_Count; i++) {
        order[i] = i;
    }

    // Selection sort by count descending. Bounded, predictable, no recursion.
    for(u32 i = 0; i < TokenType_Count; i++) {
        u32 maxIndex = i;
        for(u32 j = i + 1; j < TokenType_Count; j++) {
            if(counts[order[j]] > counts[order[maxIndex]]) {
                maxIndex = j;
            }
        }
        u32 tmp = order[i];
        order[i] = order[maxIndex];
        order[maxIndex] = tmp;
    }

    u32 total = t->count;
    printf("Node histogram (%u nodes total):\n", total);
    for(u32 i = 0; i < TokenType_Count; i++) {
        u32 type = order[i];
        u32 count = counts[type];
        if(count == 0) { break; }
        double percent = total > 0 ? (100.0 * (double)count / (double)total) : 0.0;
        printf("  %-36s %8u  %6.2f%%\n", tokenTypeToString(type).data, count, percent);
    }
}
#endif

static bool
isStringDelimiter(u8 byte) {
    return (byte == '"') | (byte == '\'');
}

static TokenizeResult
tokenize(String source, Arena *arena) {
    TokenizeResult result = allocateTokenSpace(arena, source.size, source.size);

    assert(source.data[source.size] == 0);
    ByteConsumer c = createByteConsumer(source.data, source.size);
    while(true) {
        while(isWhitespace(*c.head)) c.head++;

        u8 byte = consumeByte(&c);
        TokenType singleCharToken = singleCharTokenLUT[byte];
        if(singleCharToken != TokenType_None) {
            pushToken(&result, singleCharToken, (String){ .data = c.head - 1, .size = 1 });
        } else if(isAlphabet(byte) || byte == '_' || byte == '$') {
            String symbol = { .data = c.head - 1, .size = 1 };

            while(isIdentifierChar[c.head[0]] & isIdentifierChar[c.head[1]]) {
                symbol.size += 2;
                c.head += 2;
            }
            if(isIdentifierChar[*c.head]) {
                symbol.size++;
                c.head++;
            }

            TokenType tokenType = categorizeSymbol(symbol);
            if(tokenType != TokenType_HexStringLit && tokenType != TokenType_UnicodeStringLit) {
                pushToken(&result, tokenType, symbol);
            } else if(!isStringDelimiter(*c.head)) {
                // hex/unicode prefix a literal only when a quote follows directly; otherwise they are identifiers.
                pushToken(&result, TokenType_Symbol, symbol);
            } else if(tokenType == TokenType_HexStringLit) {
                u8 delimiter = consumeByte(&c);
                String symbol = { .data = c.head, .size = 0 };

                while(peekByte(&c)) {
                    u8 nextByte = consumeByte(&c);
                    if(nextByte == delimiter) {
                        break;
                    }
                    if(nextByte == '_') {
                        symbol.size += 1;
                        continue;
                    }

                    u8 leftNibble = nextByte;
                    u8 rightNibble = consumeByte(&c);

                    assert(isHexDigit(leftNibble) && isHexDigit(rightNibble));

                    symbol.size += 2;
                }

                pushToken(&result, TokenType_HexStringLit, symbol);
            } else {
                u8 delimiter = consumeByte(&c);
                String symbol = { .data = c.head, .size = 0 };
                symbol.size += consumeUntilDelimiter(&c, delimiter);
                consumeByte(&c);

                pushToken(&result, TokenType_UnicodeStringLit, symbol);
            }
        } else if(byte == '/') {
            u8 nextByte = peekByte(&c);

            if(nextByte == '*') {
                consumeByte(&c);
                consumeUntilMultilineCommentEnd(&c);
                markCommentAfterLastToken(&result);
            } else if(nextByte == '/') {
                consumeByte(&c);
                consumeUntilDelimiter(&c, '\n');
                markCommentAfterLastToken(&result);
            } else if(nextByte == '=') {
                consumeByte(&c);
                String symbol = { .data = c.head - 2, .size = 2 };
                pushToken(&result, TokenType_DivideEqual, symbol);
            } else {
                String symbol = { .data = c.head - 1, .size = 1 };
                pushToken(&result, TokenType_Divide, symbol);
            }
        } else if(byte == '"') {
            String symbol = parseStringWithEscapes(&c, '"');
            pushToken(&result, TokenType_StringLit, symbol);
        } else if(byte == '\'') {
            String symbol = parseStringWithEscapes(&c, '\'');
            pushToken(&result, TokenType_StringLit, symbol);
        } else if(isDigit(byte)) {
            Token token = tokenizeNumberLiteral(&c, byte);
            pushToken(&result, token.type, token.string);
        } else if(byte == '<') {
            u8 nextByte = peekByte(&c);
            if(nextByte == '<') {
                consumeByte(&c);
                u8 nextByte = peekByte(&c);
                if(nextByte == '=') {
                    consumeByte(&c);
                    pushToken(&result, TokenType_LeftShiftEqual, (String){ .data = c.head - 3, .size = 3 });
                } else {
                    pushToken(&result, TokenType_LeftShift, (String){ .data = c.head - 2, .size = 2 });
                }
            } else if(nextByte == '=') {
                consumeByte(&c);
                pushToken(&result, TokenType_LeftEqual, (String){ .data = c.head - 2, .size = 2 });
            } else {
                pushToken(&result, TokenType_LTick, (String){ .data = c.head - 1, .size = 1 });
            }
        } else if(byte == '>') {
            u8 nextByte = peekByte(&c);
            if(nextByte == '>') {
                consumeByte(&c);
                nextByte = peekByte(&c);
                if(nextByte == '>') {
                    consumeByte(&c);
                    pushToken(&result, TokenType_RightShiftZero, (String){ .data = c.head - 3, .size = 3 });
                } else if(nextByte == '=') {
                    consumeByte(&c);
                    pushToken(&result, TokenType_RightShiftEqual, (String){ .data = c.head - 3, .size = 3 });
                } else {
                    pushToken(&result, TokenType_RightShift, (String){ .data = c.head - 2, .size = 2 });
                }
            } else if(nextByte == '=') {
                consumeByte(&c);
                pushToken(&result, TokenType_RightEqual, (String){ .data = c.head - 2, .size = 2 });
            } else {
                pushToken(&result, TokenType_RTick, (String){ .data = c.head - 1, .size = 1 });
            }
        } else if(byte == '.') {
            u8 nextByte = peekByte(&c);
            if(isDigit(nextByte)) {
                Token token = tokenizeNumberLiteral(&c, byte);
                pushToken(&result, token.type, token.string);
            } else {
                pushToken(&result, TokenType_Dot, (String){ .data = c.head - 1, .size = 1 });
            }
        } else if(byte == '!') {
            u8 nextByte = peekByte(&c);
            if(nextByte == '=') {
                consumeByte(&c);
                pushToken(&result, TokenType_NotEqual, (String){ .data = c.head - 2, .size = 2 });
            } else {
                pushToken(&result, TokenType_Exclamation, (String){ .data = c.head - 1, .size = 1 });
            }
        } else if(byte == '+') {
            u8 nextByte = peekByte(&c);
            if(nextByte == '+') {
                consumeByte(&c);
                pushToken(&result, TokenType_PlusPlus, (String){ .data = c.head - 2, .size = 2 });
            } else if(nextByte == '=') {
                consumeByte(&c);
                pushToken(&result, TokenType_PlusEqual, (String){ .data = c.head - 2, .size = 2 });
            } else {
                pushToken(&result, TokenType_Plus, (String){ .data = c.head - 1, .size = 1 });
            }
        } else if(byte == '-') {
            u8 nextByte = peekByte(&c);
            if(nextByte == '-') {
                consumeByte(&c);
                pushToken(&result, TokenType_MinusMinus, (String){ .data = c.head - 2, .size = 2 });
            } else if(nextByte == '=') {
                consumeByte(&c);
                pushToken(&result, TokenType_MinusEqual, (String){ .data = c.head - 2, .size = 2 });
            } else {
                pushToken(&result, TokenType_Minus, (String){ .data = c.head - 1, .size = 1 });
            }
        } else if(byte == '%') {
            u8 nextByte = peekByte(&c);
            if(nextByte == '=') {
                consumeByte(&c);
                pushToken(&result, TokenType_PercentEqual, (String){ .data = c.head - 2, .size = 2 });
            } else {
                pushToken(&result, TokenType_Percent, (String){ .data = c.head - 1, .size = 1 });
            }
        } else if(byte == '*') {
            u8 nextByte = peekByte(&c);
            if(nextByte == '*') {
                consumeByte(&c);
                pushToken(&result, TokenType_StarStar, (String){ .data = c.head - 2, .size = 2 });
            } else if(nextByte == '=') {
                consumeByte(&c);
                pushToken(&result, TokenType_StarEqual, (String){ .data = c.head - 2, .size = 2 });
            } else {
                pushToken(&result, TokenType_Star, (String){ .data = c.head - 1, .size = 1 });
            }
        } else if(byte == '&') {
            u8 nextByte = peekByte(&c);
            if(nextByte == '&') {
                consumeByte(&c);
                pushToken(&result, TokenType_LogicalAnd, (String){ .data = c.head - 2, .size = 2 });
            } else if(nextByte == '=') {
                consumeByte(&c);
                pushToken(&result, TokenType_AndEqual, (String){ .data = c.head - 2, .size = 2 });
            } else {
                pushToken(&result, TokenType_Ampersand, (String){ .data = c.head - 1, .size = 1 });
            }
        } else if(byte == '|') {
            u8 nextByte = peekByte(&c);
            if(nextByte == '|') {
                consumeByte(&c);
                pushToken(&result, TokenType_LogicalOr, (String){ .data = c.head - 2, .size = 2 });
            } else if(nextByte == '=') {
                consumeByte(&c);
                pushToken(&result, TokenType_OrEqual, (String){ .data = c.head - 2, .size = 2 });
            } else {
                pushToken(&result, TokenType_Pipe, (String){ .data = c.head - 1, .size = 1 });
            }
        } else if(byte == '^') {
            u8 nextByte = peekByte(&c);
            if(nextByte == '=') {
                consumeByte(&c);
                pushToken(&result, TokenType_XorEqual, (String){ .data = c.head - 2, .size = 2 });
            } else {
                pushToken(&result, TokenType_Carrot, (String){ .data = c.head - 1, .size = 1 });
            }
        } else if(byte == '=') {
            u8 nextByte = peekByte(&c);
            if(nextByte == '=') {
                consumeByte(&c);
                pushToken(&result, TokenType_EqualEqual, (String){ .data = c.head - 2, .size = 2 });
            } else {
                pushToken(&result, TokenType_Equal, (String){ .data = c.head - 1, .size = 1 });
            }
        } else if(byte == '\0') {
            pushToken(&result, TokenType_EOF, (String){0});
            goto end;
        } else {
            javascriptPrintString("Ouch! Unhandled character: ");
            javascriptPrintNumber(byte);
            assert(false);
        }
    }
end:

    // printTokenHistogram(&result);

    return result;
}
