const ASTNodeType_SourceUnit = 1;
const ASTNodeType_Import = 2;
const ASTNodeType_EnumDefinition = 3;
const ASTNodeType_StructDefinition = 4;
const ASTNodeType_BaseType = 5;
const ASTNodeType_FunctionType = 6;
const ASTNodeType_MappingType = 7;
const ASTNodeType_IdentifierPath = 8;
const ASTNodeType_ArrayType = 9;
const ASTNodeType_Error = 10;
const ASTNodeType_Event = 11;
const ASTNodeType_Typedef = 12;
const ASTNodeType_ConstVariable = 13;
const ASTNodeType_NumberLitExpression = 14;
const ASTNodeType_StringLitExpression = 15;
const ASTNodeType_BoolLitExpression = 16;
const ASTNodeType_LiteralExpression = 17;
const ASTNodeType_BinaryExpression = 18;
const ASTNodeType_TupleExpression = 19;
const ASTNodeType_UnaryExpression = 20;
const ASTNodeType_FunctionCallExpression = 21;
const ASTNodeType_MemberAccessExpression = 22;
const ASTNodeType_ArrayAccessExpression = 23;
const ASTNodeType_FunctionDefinition = 24;
const ASTNodeType_BlockStatement = 25;
const ASTNodeType_ReturnStatement = 26;
const ASTNodeType_ExpressionStatement = 27;
const ASTNodeType_IfStatement = 28;
const ASTNodeType_VariableDeclarationStatement = 29;
const ASTNodeType_VariableDeclaration = 30;
const ASTNodeType_NewExpression = 31;
const ASTNodeType_VariableDeclarationTupleStatement = 32;
const ASTNodeType_WhileStatement = 33;
const ASTNodeType_ContractDefinition = 34;
const ASTNodeType_RevertStatement = 35;
const ASTNodeType_StateVariableDeclaration = 36;
const ASTNodeType_LibraryDefinition = 37;
const ASTNodeType_TerneryExpression = 38;
const ASTNodeType_ForStatement = 39;
const ASTNodeType_BreakStatement = 40;
const ASTNodeType_ContinueStatement = 41;
const ASTNodeType_UnaryExpressionPostfix = 42;
const ASTNodeType_HexStringLitExpression = 43;
const ASTNodeType_ArraySliceExpression = 44;
const ASTNodeType_UncheckedBlockStatement = 45;
const ASTNodeType_ModifierDefinition = 46;
const ASTNodeType_FallbackFunction = 47;
const ASTNodeType_ReceiveFunction = 48;
const ASTNodeType_EmitStatement = 49;
const ASTNodeType_ConstructorDefinition = 50;
const ASTNodeType_NamedParametersExpression = 51;
const ASTNodeType_InterfaceDefinition = 52;
const ASTNodeType_AbstractContractDefinition = 53;
const ASTNodeType_InheritanceSpecifier = 54;
const ASTNodeType_Pragma = 55;
const ASTNodeType_ModifierInvocation = 56;
const ASTNodeType_Using = 57;
const ASTNodeType_UnicodeStringLitExpression = 58;
const ASTNodeType_InlineArrayExpression = 59;
const ASTNodeType_DoWhileStatement = 60;
const ASTNodeType_TryStatement = 61;
const ASTNodeType_AssemblyStatement = 63;
const ASTNodeType_YulBlockStatement = 64;
const ASTNodeType_YulVariableDeclaration = 65;
const ASTNodeType_YulNumberLitExpression = 66;
const ASTNodeType_YulStringLitExpression = 67;
const ASTNodeType_YulHexNumberLitExpression = 68;
const ASTNodeType_YulBoolLitExpression = 69;
const ASTNodeType_YulHexStringLitExpression = 70;
const ASTNodeType_YulMemberAccessExpression = 71;
const ASTNodeType_YulFunctionCallExpression = 72;
const ASTNodeType_YulVariableAssignment = 73;
const ASTNodeType_YulIfStatement = 74;
const ASTNodeType_YulForStatement = 75;
const ASTNodeType_YulLeaveStatement = 76;
const ASTNodeType_YulBreakStatement = 77;
const ASTNodeType_YulContinueStatement = 78;
const ASTNodeType_YulFunctionDefinition = 79;
const ASTNodeType_YulSwitchStatement = 80;

// Mirrors WireKind in serializer.c, which continues where ASTNodeType ends.
const OP_NUM_LIT_SIMPLE = 82;
const OP_FUNC_CALL_SIMPLE = 83;
const OP_STR_LIT_1 = 84;
const OP_YUL_IDENT = 85;
const OP_IDENT_PATH_1 = 86;
const OP_IDENT_RANGE = 87;

const WIRE_HEADER_WORD_COUNT = 3;
const WIRE_FLAG_RANGES = 1;

const OP_STR = [
	"delete", "!", "+", "-", "%", "/", "*", "**", "&", "|", "^",
	"<<", ">>", ">>>", "~", "++", "--", "<", ">", "<=", ">=",
	"==", "!=", "&&", "||", "?", "=", "|=", "^=", "&=", "<<=",
	">>=", "+=", "-=", "*=", "/=", "%=",
];

const STATE_MUT = [null, "pure", "view", "payable", "constant"];
const STORAGE_LOC = [null, "memory", "storage", "calldata", null];
const VISIBILITY = ["default", "internal", "external", "private", "public"];
const VAR_VISIBILITY = ["default", "public", "private", "internal", "constant", "immutable"];

const CONTRACT_KIND = [];
CONTRACT_KIND[ASTNodeType_ContractDefinition] = "contract";
CONTRACT_KIND[ASTNodeType_LibraryDefinition] = "library";
CONTRACT_KIND[ASTNodeType_InterfaceDefinition] = "interface";
CONTRACT_KIND[ASTNodeType_AbstractContractDefinition] = "abstract";

// Active decoder state
let buf = null;
let strs = null;
let p = 0;

// ============================================================================
// NO-RANGE DECODER (compact stream without offset words, omits `range` field)
// ============================================================================

function readTypeNR() {
	const w = buf[p++];
	switch (w & 0x7f) {
		case ASTNodeType_BaseType:
			return {
				type: "ElementaryTypeName",
				name: strs[w >> 8],
				stateMutability: (w & 128) !== 0 ? "payable" : null,
			};
		case OP_IDENT_PATH_1:
			return { type: "UserDefinedTypeName", namePath: strs[w >> 7] };
		case ASTNodeType_IdentifierPath: {
			const n = w >> 7;
			let namePath;
			if (n === 2) {
				namePath = strs[buf[p++]] + "." + strs[buf[p++]];
			} else {
				namePath = strs[buf[p++]];
				for (let i = 1; i < n; i++) namePath += "." + strs[buf[p++]];
			}
			return { type: "UserDefinedTypeName", namePath };
		}
		case ASTNodeType_ArrayType: {
			const baseTypeName = readTypeNR();
			const length = (w & 128) !== 0 ? readExprNR() : null;
			return { type: "ArrayTypeName", baseTypeName, length };
		}
		case ASTNodeType_MappingType: {
			const keyType = readTypeNR();
			const kid = buf[p++];
			const keyName = kid === -1 ? null : { type: "Identifier", name: strs[kid] };
			const valueType = readTypeNR();
			const vid = buf[p++];
			const valueName = vid === -1 ? null : { type: "Identifier", name: strs[vid] };
			return { type: "Mapping", keyType, keyName, valueType, valueName };
		}
		case ASTNodeType_FunctionType: {
			const parameterTypes = readParamsNR();
			const returnTypes = readParamsNR();
			return {
				type: "FunctionTypeName",
				parameterTypes,
				returnTypes,
				visibility: VISIBILITY[(w >> 7) & 7],
				stateMutability: STATE_MUT[(w >> 10) & 7],
			};
		}
		default:
			throw new Error(`Unknown/Unsupported type kind: ${w & 0x7f}`);
	}
}

function readVarDeclNR() {
	const tw = buf[p];
	const tk = tw & 0x7f;
	let typeName;
	if (tk === ASTNodeType_BaseType) {
		p++;
		typeName = {
			type: "ElementaryTypeName",
			name: strs[tw >> 8],
			stateMutability: (tw & 128) !== 0 ? "payable" : null,
		};
	} else if (tk === OP_IDENT_PATH_1) {
		p++;
		typeName = { type: "UserDefinedTypeName", namePath: strs[tw >> 7] };
	} else {
		typeName = readTypeNR();
	}
	const w = buf[p++];
	const idPlus1 = w >> 4;
	const dataLocation = w & 15;
	if (idPlus1 === 0) {
		return {
			type: "VariableDeclaration",
			typeName,
			name: null,
			identifier: null,
			storageLocation: STORAGE_LOC[dataLocation],
			isStateVar: false,
			isIndexed: dataLocation === 4,
			expression: null,
		};
	}
	const name = strs[idPlus1 - 1];
	return {
		type: "VariableDeclaration",
		typeName,
		name,
		identifier: { type: "Identifier", name },
		storageLocation: STORAGE_LOC[dataLocation],
		isStateVar: false,
		isIndexed: dataLocation === 4,
		expression: null,
	};
}

function readVarDeclEventNR() {
	const tw = buf[p];
	const tk = tw & 0x7f;
	let typeName;
	if (tk === ASTNodeType_BaseType) {
		p++;
		typeName = {
			type: "ElementaryTypeName",
			name: strs[tw >> 8],
			stateMutability: (tw & 128) !== 0 ? "payable" : null,
		};
	} else if (tk === OP_IDENT_PATH_1) {
		p++;
		typeName = { type: "UserDefinedTypeName", namePath: strs[tw >> 7] };
	} else {
		typeName = readTypeNR();
	}
	const w = buf[p++];
	const idPlus1 = w >> 4;
	const dataLocation = w & 15;
	if (idPlus1 === 0) {
		return {
			type: "VariableDeclaration",
			typeName,
			name: null,
			identifier: null,
			isStateVar: false,
			isIndexed: dataLocation === 4,
			storageLocation: STORAGE_LOC[dataLocation],
			expression: null,
		};
	}
	const name = strs[idPlus1 - 1];
	return {
		type: "VariableDeclaration",
		typeName,
		name,
		identifier: { type: "Identifier", name },
		isStateVar: false,
		isIndexed: dataLocation === 4,
		storageLocation: STORAGE_LOC[dataLocation],
		expression: null,
	};
}

function readVarDeclTupleNR() {
	const typeName = readTypeNR();
	const w = buf[p++];
	const name = strs[(w >>> 4) - 1];
	return {
		type: "VariableDeclaration",
		name,
		identifier: { type: "Identifier", name },
		typeName,
		storageLocation: STORAGE_LOC[w & 15],
		isStateVar: false,
		isIndexed: false,
		expression: null,
	};
}

function readParamsNR() {
	const n = buf[p++];
	if (n === 0) return [];
	if (n === -1) return null;
	if (n === 1) return [readVarDeclNR()];
	if (n === 2) return [readVarDeclNR(), readVarDeclNR()];
	const params = new Array(n);
	for (let i = 0; i < n; i++) params[i] = readVarDeclNR();
	return params;
}

function readCallArgsOnlyNR() {
	const n = buf[p++];
	if (n === -1) return null;
	if (n === 0) return [];
	const args = new Array(n);
	for (let i = 0; i < n; i++) args[i] = readExprNR();
	return args;
}

function readExprNR() {
	const w = buf[p++];
	const kind = w & 0x7f;
	switch (kind) {
		case ASTNodeType_LiteralExpression:
			return { type: "Identifier", name: strs[w >>> 7] };

		case OP_NUM_LIT_SIMPLE:
			return { type: "NumberLiteral", number: strs[w >>> 7], subdenomination: null };

		case ASTNodeType_MemberAccessExpression: {
			const mId = w >>> 7;
			return {
				type: "MemberAccess",
				expression: readExprNR(),
				memberName: mId === 0 ? null : strs[mId - 1],
			};
		}

		case OP_FUNC_CALL_SIMPLE: {
			const n = w >>> 7;
			const expression = readExprNR();
			let args;
			if (n === 0) {
				args = [];
			} else if (n === 1) {
				args = [readExprNR()];
			} else if (n === 2) {
				args = [readExprNR(), readExprNR()];
			} else {
				args = new Array(n);
				for (let i = 0; i < n; i++) args[i] = readExprNR();
			}
			return {
				type: "FunctionCall",
				expression,
				arguments: args,
				names: [],
				identifiers: [],
			};
		}

		case ASTNodeType_BinaryExpression:
			return {
				type: "BinaryOperation",
				operator: OP_STR[w >>> 7],
				left: readExprNR(),
				right: readExprNR(),
			};

		case ASTNodeType_ArrayAccessExpression: {
			const base = readExprNR();
			const index = (w & 128) !== 0 ? readExprNR() : null;
			return { type: "IndexAccess", base, index };
		}

		case ASTNodeType_UnaryExpression:
			return {
				type: "UnaryOperation",
				operator: OP_STR[w >>> 7],
				subExpression: readExprNR(),
				isPrefix: true,
			};

		case ASTNodeType_UnaryExpressionPostfix:
			return {
				type: "UnaryOperation",
				operator: OP_STR[w >>> 7],
				subExpression: readExprNR(),
				isPrefix: false,
			};

		case ASTNodeType_BoolLitExpression:
			return { type: "BooleanLiteral", value: (w & 128) !== 0 };

		case OP_STR_LIT_1: {
			const s = strs[w >>> 7];
			return { type: "StringLiteral", value: s, parts: [s], isUnicode: [false] };
		}

		case ASTNodeType_TupleExpression: {
			const n = w >>> 7;
			if (n === 0) return { type: "TupleExpression", components: [], isArray: false };
			const components = new Array(n);
			for (let i = 0; i < n; i++) {
				components[i] = buf[p++] === 1 ? readExprNR() : null;
			}
			return { type: "TupleExpression", components, isArray: false };
		}

		case ASTNodeType_BaseType:
			return {
				type: "ElementaryTypeName",
				name: strs[w >>> 8],
				stateMutability: (w & 128) !== 0 ? "payable" : null,
			};

		case OP_IDENT_PATH_1:
			return { type: "UserDefinedTypeName", namePath: strs[w >>> 7] };

		case ASTNodeType_TerneryExpression:
			return {
				type: "Conditional",
				condition: readExprNR(),
				trueExpression: readExprNR(),
				falseExpression: readExprNR(),
			};

		default:
			return readExprColdNR(w, kind);
	}
}

function readExprColdNR(w, kind) {
	switch (kind) {
		case OP_IDENT_RANGE:
			return { type: "Identifier", name: strs[w >>> 7] };
		case ASTNodeType_NumberLitExpression: {
			const subId = buf[p++];
			return {
				type: "NumberLiteral",
				number: strs[w >>> 7],
				subdenomination: subId === -1 ? null : strs[subId],
			};
		}
		case ASTNodeType_FunctionCallExpression: {
			const expression = readExprNR();
			const argCount = buf[p++];
			if (argCount === -1) {
				return {
					type: "FunctionCall",
					expression,
					arguments: null,
					names: [],
					identifiers: null,
				};
			}
			const args = argCount === 0 ? [] : new Array(argCount);
			for (let i = 0; i < argCount; i++) args[i] = readExprNR();
			const idCount = buf[p++];
			if (idCount === 0) {
				return { type: "FunctionCall", expression, arguments: args, names: [], identifiers: [] };
			}
			const names = new Array(idCount);
			const identifiers = new Array(idCount);
			for (let i = 0; i < idCount; i++) {
				const name = strs[buf[p++]];
				names[i] = name;
				identifiers[i] = { type: "Identifier", name };
			}
			return { type: "FunctionCall", expression, arguments: args, names, identifiers };
		}
		case ASTNodeType_StringLitExpression: {
			const count = w >>> 7;
			const parts = new Array(count);
			const isUnicode = new Array(count);
			for (let i = 0; i < count; i++) {
				parts[i] = strs[buf[p++]];
				isUnicode[i] = false;
			}
			return { type: "StringLiteral", value: parts.join(""), parts, isUnicode };
		}
		case ASTNodeType_HexStringLitExpression: {
			const count = w >>> 7;
			if (count === 1) {
				const s = strs[buf[p++]];
				return { type: "HexLiteral", value: s, parts: [s] };
			}
			const parts = new Array(count);
			for (let i = 0; i < count; i++) parts[i] = strs[buf[p++]];
			return { type: "HexLiteral", value: parts.join(""), parts };
		}
		case ASTNodeType_UnicodeStringLitExpression: {
			const count = w >>> 7;
			if (count === 1) {
				const s = strs[buf[p++]];
				return { type: "StringLiteral", value: s, parts: [s], isUnicode: [true] };
			}
			const parts = new Array(count);
			const isUnicode = new Array(count);
			for (let i = 0; i < count; i++) {
				parts[i] = strs[buf[p++]];
				isUnicode[i] = true;
			}
			return { type: "StringLiteral", value: parts.join(""), parts, isUnicode };
		}
		case ASTNodeType_IdentifierPath: {
			const n = w >>> 7;
			let namePath = strs[buf[p++]];
			for (let i = 1; i < n; i++) namePath += "." + strs[buf[p++]];
			return { type: "UserDefinedTypeName", namePath };
		}
		case ASTNodeType_ArrayType: {
			const baseTypeName = readTypeNR();
			const length = (w & 128) !== 0 ? readExprNR() : null;
			return { type: "ArrayTypeName", baseTypeName, length };
		}
		case ASTNodeType_MappingType: {
			const keyType = readTypeNR();
			const kid = buf[p++];
			const keyName = kid === -1 ? null : { type: "Identifier", name: strs[kid] };
			const valueType = readTypeNR();
			const vid = buf[p++];
			const valueName = vid === -1 ? null : { type: "Identifier", name: strs[vid] };
			return { type: "Mapping", keyType, keyName, valueType, valueName };
		}
		case ASTNodeType_NewExpression:
			return { type: "NewExpression", typeName: readTypeNR() };
		case ASTNodeType_InlineArrayExpression: {
			const n = w >>> 7;
			const components = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) components[i] = readExprNR();
			return { type: "TupleExpression", components, isArray: true };
		}
		case ASTNodeType_ArraySliceExpression: {
			const base = readExprNR();
			const result = { type: "IndexRangeAccess", base };
			if ((w & 128) !== 0) result.indexStart = readExprNR();
			if ((w & 256) !== 0) result.indexEnd = readExprNR();
			return result;
		}
		case ASTNodeType_NamedParametersExpression: {
			const count = w >>> 7;
			const expression = readExprNR();
			let names, identifiers, parameters;
			if (count === 0) {
				names = [];
				identifiers = [];
				parameters = [];
			} else {
				names = new Array(count);
				identifiers = new Array(count);
				parameters = new Array(count);
				for (let i = 0; i < count; i++) {
					const name = strs[buf[p++]];
					names[i] = name;
					identifiers[i] = { type: "Identifier", name };
					parameters[i] = readExprNR();
				}
			}
			return {
				type: "NameValueExpression",
				expression,
				arguments: {
					type: "NameValueList",
					names,
					identifiers,
					arguments: parameters,
				},
			};
		}
		default:
			throw new Error(`Unknown/Unsupported expression type: ${kind}`);
	}
}

function readYulExprNR() {
	const w = buf[p++];
	switch (w & 0x7f) {
		case OP_YUL_IDENT:
			return { type: "Identifier", name: strs[w >>> 7] };
		case ASTNodeType_YulFunctionCallExpression: {
			const n = w >>> 7;
			const functionName = strs[buf[p++]];
			let args;
			if (n === 0) {
				args = [];
			} else if (n === 1) {
				args = [readYulExprNR()];
			} else if (n === 2) {
				args = [readYulExprNR(), readYulExprNR()];
			} else {
				args = new Array(n);
				for (let i = 0; i < n; i++) args[i] = readYulExprNR();
			}
			return { type: "AssemblyCall", functionName, arguments: args };
		}
		case ASTNodeType_YulHexNumberLitExpression:
			return { type: "HexNumber", value: strs[w >>> 7] };
		case ASTNodeType_YulNumberLitExpression:
			return { type: "DecimalNumber", value: strs[w >>> 7] };
		case ASTNodeType_YulMemberAccessExpression: {
			const eId = buf[p++];
			const mId = buf[p++];
			return {
				type: "AssemblyMemberAccess",
				expression: eId === -1 ? null : { type: "Identifier", name: strs[eId] },
				memberName: mId === -1 ? null : { type: "Identifier", name: strs[mId] },
			};
		}
		case ASTNodeType_YulStringLitExpression: {
			const value = strs[w >>> 7];
			return { type: "StringLiteral", value, parts: [value], isUnicode: [false] };
		}
		case ASTNodeType_YulBoolLitExpression:
			return { type: "BooleanLiteral", value: (w & 128) !== 0 };
		case ASTNodeType_YulHexStringLitExpression: {
			const value = strs[w >>> 7];
			return { type: "HexLiteral", value, parts: [value] };
		}
		default:
			throw new Error(`Unknown/Unsupported Yul expression type: ${w & 0x7f}`);
	}
}

function readStmtNR() {
	const w = buf[p++];
	const kind = w & 0x7f;
	switch (kind) {
		case ASTNodeType_BlockStatement: {
			const n = w >> 7;
			let statements;
			if (n === 0) {
				statements = [];
			} else if (n === 1) {
				statements = [readStmtNR()];
			} else if (n === 2) {
				statements = [readStmtNR(), readStmtNR()];
			} else {
				statements = new Array(n);
				for (let i = 0; i < n; i++) statements[i] = readStmtNR();
			}
			return { type: "Block", statements };
		}
		case ASTNodeType_ExpressionStatement:
			return { type: "ExpressionStatement", expression: (w & 128) !== 0 ? readExprNR() : null };
		case ASTNodeType_VariableDeclarationStatement: {
			const variable = readVarDeclNR();
			return {
				type: "VariableDeclarationStatement",
				variables: [variable],
				initialValue: (w & 128) !== 0 ? readExprNR() : null,
			};
		}
		case ASTNodeType_IfStatement: {
			const condition = readExprNR();
			const trueBody = readStmtNR();
			const falseBody = (w & 128) !== 0 ? readStmtNR() : null;
			return { type: "IfStatement", condition, trueBody, falseBody };
		}
		case ASTNodeType_ReturnStatement:
			return { type: "ReturnStatement", expression: (w & 128) !== 0 ? readExprNR() : null };
		case ASTNodeType_YulBlockStatement: {
			const n = w >> 7;
			let operations;
			if (n === 0) {
				operations = [];
			} else if (n === 1) {
				operations = [readStmtNR()];
			} else if (n === 2) {
				operations = [readStmtNR(), readStmtNR()];
			} else {
				operations = new Array(n);
				for (let i = 0; i < n; i++) operations[i] = readStmtNR();
			}
			return { type: "AssemblyBlock", operations };
		}
		case ASTNodeType_YulVariableAssignment: {
			const n = w >>> 8;
			let names;
			if (n === 1) {
				names = [readYulExprNR()];
			} else if (n === 0) {
				names = [];
			} else {
				names = new Array(n);
				for (let i = 0; i < n; i++) names[i] = readYulExprNR();
			}
			return {
				type: "AssemblyAssignment",
				names,
				expression: (w & 128) !== 0 ? readYulExprNR() : null,
			};
		}
		case ASTNodeType_YulFunctionCallExpression: {
			const n = w >>> 7;
			const functionName = strs[buf[p++]];
			let args;
			if (n === 0) {
				args = [];
			} else if (n === 1) {
				args = [readYulExprNR()];
			} else if (n === 2) {
				args = [readYulExprNR(), readYulExprNR()];
			} else {
				args = new Array(n);
				for (let i = 0; i < n; i++) args[i] = readYulExprNR();
			}
			return { type: "AssemblyCall", functionName, arguments: args };
		}
		case ASTNodeType_YulVariableDeclaration: {
			const n = w >>> 8;
			let names;
			if (n === 1) {
				const id = buf[p++];
				names = [id === -1 ? null : { type: "Identifier", name: strs[id] }];
			} else if (n === 0) {
				names = [];
			} else {
				names = new Array(n);
				for (let i = 0; i < n; i++) {
					const id = buf[p++];
					names[i] = id === -1 ? null : { type: "Identifier", name: strs[id] };
				}
			}
			return {
				type: "AssemblyLocalDefinition",
				names,
				expression: (w & 128) !== 0 ? readYulExprNR() : null,
			};
		}
		case ASTNodeType_YulIfStatement:
			return { type: "AssemblyIf", condition: readYulExprNR(), body: readStmtNR() };
		case ASTNodeType_AssemblyStatement: {
			const flagCount = w >>> 8;
			let flags;
			if (flagCount === 0) {
				flags = [];
			} else {
				flags = new Array(flagCount);
				for (let i = 0; i < flagCount; i++) flags[i] = strs[buf[p++]];
			}
			return {
				type: "InlineAssemblyStatement",
				language: (w & 128) !== 0 ? "evmasm" : null,
				flags,
				body: readStmtNR(),
			};
		}
		case ASTNodeType_RevertStatement:
			return { type: "RevertStatement", revertCall: readExprNR() };
		case ASTNodeType_EmitStatement:
			return { type: "EmitStatement", eventCall: readExprNR() };
		case ASTNodeType_UncheckedBlockStatement:
			return { type: "UncheckedStatement", block: readStmtNR() };
		case ASTNodeType_ForStatement: {
			const initExpression = (w & 128) !== 0 ? readStmtNR() : null;
			const conditionExpression = (w & 256) !== 0 ? readExprNR() : null;
			const loopExpression = {
				type: "ExpressionStatement",
				expression: (w & 512) !== 0 ? readExprNR() : null,
			};
			const body = readStmtNR();
			return {
				type: "ForStatement",
				initExpression,
				conditionExpression,
				loopExpression,
				body,
			};
		}
		default:
			return readStmtColdNR(w, kind);
	}
}

function readStmtColdNR(w, kind) {
	switch (kind) {
		case ASTNodeType_VariableDeclarationTupleStatement: {
			const n = w >>> 7;
			const variables = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) {
				variables[i] = buf[p++] === 1 ? readVarDeclTupleNR() : null;
			}
			return {
				type: "VariableDeclarationStatement",
				variables,
				initialValue: readExprNR(),
			};
		}
		case ASTNodeType_WhileStatement:
			return { type: "WhileStatement", condition: readExprNR(), body: readStmtNR() };
		case ASTNodeType_DoWhileStatement:
			return { type: "DoWhileStatement", condition: readExprNR(), body: readStmtNR() };
		case ASTNodeType_BreakStatement:
			return { type: "BreakStatement" };
		case ASTNodeType_ContinueStatement:
			return { type: "ContinueStatement" };
		case ASTNodeType_TryStatement: {
			const catchCount = w >>> 7;
			const expression = readExprNR();
			const returnParameters = readParamsNR();
			const body = readStmtNR();
			const catchClauses = catchCount === 0 ? [] : new Array(catchCount);
			for (let i = 0; i < catchCount; i++) {
				const id = buf[p++];
				const identifier = id === -1 ? null : strs[id];
				const catchParams = readParamsNR();
				const catchBody = readStmtNR();
				catchClauses[i] = {
					type: "CatchClause",
					isReasonStringType: identifier === "Error",
					kind: identifier,
					parameters: catchParams,
					body: catchBody,
				};
			}
			return { type: "TryStatement", expression, returnParameters, body, catchClauses };
		}
		case ASTNodeType_YulForStatement:
			return {
				type: "AssemblyFor",
				pre: readStmtNR(),
				condition: readYulExprNR(),
				post: readStmtNR(),
				body: readStmtNR(),
			};
		case ASTNodeType_YulFunctionDefinition: {
			const pCount = (w >>> 7) & 0xfff;
			const rCount = w >>> 19;
			const nameId = buf[p++];
			const name = nameId === -1 ? null : strs[nameId];
			const args = pCount === 0 ? [] : new Array(pCount);
			for (let i = 0; i < pCount; i++) {
				const id = buf[p++];
				args[i] = id === -1 ? null : { type: "Identifier", name: strs[id] };
			}
			const returnArguments = rCount === 0 ? [] : new Array(rCount);
			for (let i = 0; i < rCount; i++) {
				const id = buf[p++];
				returnArguments[i] = id === -1 ? null : { type: "Identifier", name: strs[id] };
			}
			return {
				type: "AssemblyFunctionDefinition",
				name,
				arguments: args,
				returnArguments,
				body: readStmtNR(),
			};
		}
		case ASTNodeType_YulSwitchStatement: {
			const hasDefault = (w & 128) !== 0;
			const count = w >>> 8;
			const expression = readYulExprNR();
			const cases = new Array(hasDefault ? count + 1 : count);
			for (let i = 0; i < count; i++) {
				const block = readStmtNR();
				const value = readYulExprNR();
				cases[i] = { type: "AssemblyCase", block, value, default: false };
			}
			if (hasDefault) {
				cases[count] = {
					type: "AssemblyCase",
					block: readStmtNR(),
					value: null,
					default: true,
				};
			}
			return { type: "AssemblySwitch", expression, cases };
		}
		case ASTNodeType_YulLeaveStatement:
			return { type: "Identifier", name: "leave" };
		case ASTNodeType_YulContinueStatement:
			return { type: "Continue" };
		case ASTNodeType_YulBreakStatement:
			return { type: "Break" };
		default:
			throw new Error("Unknown/Unsupported statement kind " + kind);
	}
}

function readASTNodeNR() {
	const w = buf[p++];
	const kind = w & 0x7f;
	switch (kind) {
		case ASTNodeType_FunctionDefinition: {
			const nameId = buf[p++];
			const isFallback = nameId === -1;
			const name = isFallback ? "" : strs[nameId];
			const parameters = readParamsNR();
			let override = null;
			if ((w & (1 << 14)) !== 0) {
				const n = buf[p++];
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeNR();
			}
			const returnParameters = readParamsNR();
			const modCount = w >>> 17;
			let modifiers;
			if (modCount === 0) {
				modifiers = [];
			} else {
				modifiers = new Array(modCount);
				for (let i = 0; i < modCount; i++) {
					const mName = readTypeNR().namePath;
					const mArgs = readCallArgsOnlyNR();
					modifiers[i] = { type: "ModifierInvocation", name: mName, arguments: mArgs };
				}
			}
			const body = (w & (1 << 15)) !== 0 ? readStmtNR() : null;
			return {
				type: "FunctionDefinition",
				name,
				parameters,
				returnParameters,
				body,
				visibility: VISIBILITY[(w >> 7) & 7],
				modifiers,
				override,
				isConstructor: (w & (1 << 16)) !== 0,
				isReceiveEther: false,
				isFallback,
				isVirtual: (w & (1 << 13)) !== 0,
				stateMutability: STATE_MUT[(w >> 10) & 7],
			};
		}

		case ASTNodeType_StateVariableDeclaration: {
			const name = strs[buf[p++]];
			const identifier = { type: "Identifier", name };
			const typeName = readTypeNR();
			let override = null;
			if ((w & (1 << 13)) !== 0) {
				const n = buf[p++];
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeNR();
			}
			const expression = (w & (1 << 14)) !== 0 ? readExprNR() : null;
			const mutability = (w >>> 10) & 7;
			return {
				type: "StateVariableDeclaration",
				variables: [
					{
						type: "VariableDeclaration",
						typeName,
						name,
						identifier,
						expression,
						visibility: VAR_VISIBILITY[(w >>> 7) & 7],
						isStateVar: true,
						isDeclaredConst: mutability === 1,
						isIndexed: false,
						isImmutable: mutability === 2,
						isTransient: mutability === 3,
						override,
						storageLocation: null,
					},
				],
				initialValue: expression,
			};
		}

		case ASTNodeType_ConstVariable: {
			const name = strs[w >>> 7];
			const typeName = readTypeNR();
			const initialValue = readExprNR();
			return {
				type: "FileLevelConstant",
				typeName,
				name,
				initialValue,
				isDeclaredConst: true,
				isImmutable: false,
			};
		}

		case ASTNodeType_Event: {
			const name = strs[buf[p++]];
			const paramCount = w >>> 8;
			const parameters = paramCount === 0 ? [] : new Array(paramCount);
			for (let i = 0; i < paramCount; i++) parameters[i] = readVarDeclEventNR();
			return { type: "EventDefinition", name, parameters, isAnonymous: (w & 128) !== 0 };
		}

		case ASTNodeType_ContractDefinition:
		case ASTNodeType_LibraryDefinition:
		case ASTNodeType_InterfaceDefinition:
		case ASTNodeType_AbstractContractDefinition: {
			const name = strs[buf[p++]];
			const baseCount = w >>> 8;
			let baseContracts;
			if (baseCount === 0) {
				baseContracts = [];
			} else {
				baseContracts = new Array(baseCount);
				for (let i = 0; i < baseCount; i++) {
					baseContracts[i] = {
						type: "InheritanceSpecifier",
						baseName: readTypeNR(),
						arguments: readCallArgsOnlyNR(),
					};
				}
			}
			const storageLayout = (w & 128) !== 0 ? readExprNR() : undefined;
			const subCount = buf[p++];
			let subNodes;
			if (subCount === 0) {
				subNodes = [];
			} else if (subCount === 1) {
				subNodes = [readASTNodeNR()];
			} else {
				subNodes = new Array(subCount);
				for (let i = 0; i < subCount; i++) subNodes[i] = readASTNodeNR();
			}
			return {
				type: "ContractDefinition",
				name,
				baseContracts,
				subNodes,
				kind: CONTRACT_KIND[kind],
				storageLayout,
			};
		}

		case ASTNodeType_StructDefinition: {
			const name = strs[buf[p++]];
			const n = w >>> 7;
			const members = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) members[i] = readVarDeclNR();
			return { type: "StructDefinition", name, members };
		}

		case ASTNodeType_Error: {
			const name = strs[buf[p++]];
			const n = w >>> 7;
			const parameters = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) parameters[i] = readVarDeclNR();
			return { type: "CustomErrorDefinition", name, parameters };
		}

		default:
			return readASTNodeColdNR(w, kind);
	}
}

function readASTNodeColdNR(w, kind) {
	switch (kind) {
		case ASTNodeType_FallbackFunction:
		case ASTNodeType_ReceiveFunction: {
			p++; // unused nameId
			const parameters = readParamsNR();
			let override = null;
			if ((w & (1 << 14)) !== 0) {
				const n = buf[p++];
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeNR();
			}
			const returnParameters = readParamsNR();
			const modCount = w >>> 17;
			const modifiers = modCount === 0 ? [] : new Array(modCount);
			for (let i = 0; i < modCount; i++) {
				const mName = readTypeNR().namePath;
				const mArgs = readCallArgsOnlyNR();
				modifiers[i] = { type: "ModifierInvocation", name: mName, arguments: mArgs };
			}
			const body = (w & (1 << 15)) !== 0 ? readStmtNR() : null;
			return {
				type: "FunctionDefinition",
				name: null,
				parameters,
				returnParameters,
				body,
				visibility: VISIBILITY[(w >> 7) & 7],
				modifiers,
				override,
				isConstructor: false,
				isReceiveEther: kind === ASTNodeType_ReceiveFunction,
				isFallback: kind === ASTNodeType_FallbackFunction,
				isVirtual: (w & (1 << 13)) !== 0,
				stateMutability: STATE_MUT[(w >> 10) & 7],
			};
		}
		case ASTNodeType_Pragma:
			return { type: "PragmaDirective", name: strs[buf[p++]], value: strs[buf[p++]] };

		case ASTNodeType_Import: {
			const pathStr = strs[buf[p++]];
			const pathLiteral = {
				type: "StringLiteral",
				value: pathStr,
				parts: [pathStr],
				isUnicode: [false],
			};
			const uaId = buf[p++];
			const unitAlias = uaId === -1 ? null : strs[uaId];
			const unitAliasIdentifier = uaId === -1 ? null : { type: "Identifier", name: unitAlias };
			const n = w >>> 7;
			let symbolAliases = null;
			let symbolAliasesIdentifiers = null;
			if (n > 0) {
				symbolAliases = new Array(n);
				symbolAliasesIdentifiers = new Array(n);
				for (let i = 0; i < n; i++) {
					const sId = buf[p++];
					const aId = buf[p++];
					const sName = sId === -1 ? null : strs[sId];
					const aName = aId === -1 ? null : strs[aId];
					symbolAliases[i] = [sName, aName];
					symbolAliasesIdentifiers[i] = [
						sId === -1 ? null : { type: "Identifier", name: sName },
						aId === -1 ? null : { type: "Identifier", name: aName },
					];
				}
			}
			return {
				type: "ImportDirective",
				path: pathStr,
				pathLiteral,
				unitAlias,
				unitAliasIdentifier,
				symbolAliases,
				symbolAliasesIdentifiers,
			};
		}

		case ASTNodeType_Using: {
			const count = w >>> 10;
			const idents = count === 0 ? [] : new Array(count);
			for (let i = 0; i < count; i++) idents[i] = readTypeNR().namePath;
			const opCount = buf[p++];
			const operators = opCount === 0 ? [] : new Array(opCount);
			for (let i = 0; i < opCount; i++) operators[i] = OP_STR[buf[p++]];
			const typeName = (w & 128) !== 0 ? readTypeNR() : null;
			const isGlobal = (w & 256) !== 0;
			const isLibrary = (w & 512) !== 0;
			return {
				type: "UsingForDeclaration",
				isGlobal,
				typeName,
				libraryName: isLibrary ? idents[0] : null,
				functions: !isLibrary ? idents : [],
				operators: !isLibrary ? operators : [],
			};
		}

		case ASTNodeType_EnumDefinition: {
			const name = strs[buf[p++]];
			const n = w >>> 7;
			const members = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) {
				const id = buf[p++];
				members[i] = id === -1 ? null : { type: "EnumValue", name: strs[id] };
			}
			return { type: "EnumDefinition", name, members };
		}

		case ASTNodeType_Typedef:
			return { type: "TypeDefinition", name: strs[w >>> 7], definition: readTypeNR() };

		case ASTNodeType_ModifierDefinition: {
			const name = strs[buf[p++]];
			const parameters = readParamsNR();
			let override = null;
			if ((w & 256) !== 0) {
				const n = buf[p++];
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeNR();
			}
			const body = (w & 512) !== 0 ? readStmtNR() : null;
			return {
				type: "ModifierDefinition",
				name,
				parameters,
				body,
				isVirtual: (w & 128) !== 0,
				override,
			};
		}

		case ASTNodeType_ConstructorDefinition: {
			const parameters = readParamsNR();
			const modCount = w >>> 13;
			const modifiers = modCount === 0 ? [] : new Array(modCount);
			for (let i = 0; i < modCount; i++) {
				const mName = readTypeNR().namePath;
				const mArgs = readCallArgsOnlyNR();
				modifiers[i] = { type: "ModifierInvocation", name: mName, arguments: mArgs };
			}
			const body = readStmtNR();
			return {
				type: "FunctionDefinition",
				name: null,
				parameters,
				returnParameters: null,
				body,
				visibility: VISIBILITY[(w >>> 7) & 7],
				modifiers,
				override: null,
				isConstructor: true,
				isReceiveEther: false,
				isFallback: false,
				isVirtual: false,
				stateMutability: STATE_MUT[(w >>> 10) & 7],
			};
		}

		case ASTNodeType_InheritanceSpecifier:
			return {
				type: "InheritanceSpecifier",
				baseName: readTypeNR(),
				arguments: readCallArgsOnlyNR(),
			};

		default:
			throw new Error(`Unknown/Unsupported ASTNode kind: ${kind}`);
	}
}

function readSourceUnitNR() {
	const w = buf[p++];
	if ((w & 0x7f) !== ASTNodeType_SourceUnit) {
		throw new Error("Invalid SourceUnit type");
	}
	const n = w >>> 7;
	const children = new Array(n);
	for (let i = 0; i < n; i++) children[i] = readASTNodeNR();
	return { type: "SourceUnit", children };
}

// ============================================================================
// WITH-RANGE DECODER (options.range === true)
// ============================================================================

function readIdentR() {
	const id = buf[p++];
	if (id === -1) return null;
	const o = buf[p++];
	const name = strs[id];
	return { type: "Identifier", name, range: [o, o + name.length - 1] };
}

function readTypeR() {
	const q = p;
	const w = buf[q];
	const s = buf[q + 1];
	p = q + 2;
	switch (w & 0x7f) {
		case ASTNodeType_BaseType: {
			const name = strs[w >>> 8];
			if ((w & 128) === 0) {
				return {
					type: "ElementaryTypeName",
					name,
					stateMutability: null,
					range: [s, s + name.length - 1],
				};
			}
			return {
				type: "ElementaryTypeName",
				name,
				stateMutability: "payable",
				range: [s, buf[p++]],
			};
		}
		case OP_IDENT_PATH_1: {
			const namePath = strs[w >>> 7];
			return { type: "UserDefinedTypeName", namePath, range: [s, s + namePath.length - 1] };
		}
		case ASTNodeType_IdentifierPath: {
			const e = buf[p++];
			const n = w >>> 7;
			let namePath;
			if (n === 2) {
				namePath = strs[buf[p++]] + "." + strs[buf[p++]];
			} else {
				namePath = strs[buf[p++]];
				for (let i = 1; i < n; i++) namePath += "." + strs[buf[p++]];
			}
			return { type: "UserDefinedTypeName", namePath, range: [s, e] };
		}
		case ASTNodeType_ArrayType: {
			const e = buf[p++];
			const baseTypeName = readTypeR();
			const length = (w & 128) !== 0 ? readExprR() : null;
			return { type: "ArrayTypeName", baseTypeName, length, range: [s, e] };
		}
		case ASTNodeType_MappingType: {
			const e = buf[p++];
			const keyType = readTypeR();
			const keyName = readIdentR();
			const valueType = readTypeR();
			const valueName = readIdentR();
			return { type: "Mapping", keyType, keyName, valueType, valueName, range: [s, e] };
		}
		case ASTNodeType_FunctionType: {
			const e = buf[p++];
			const parameterTypes = readParamsR();
			const returnTypes = readParamsR();
			return {
				type: "FunctionTypeName",
				parameterTypes,
				returnTypes,
				visibility: VISIBILITY[(w >>> 7) & 7],
				stateMutability: STATE_MUT[(w >>> 10) & 7],
				range: [s, e],
			};
		}
		default:
			throw new Error(`Unknown/Unsupported type kind: ${w & 0x7f}`);
	}
}

function readVarDeclR() {
	const q = p;
	const s = buf[q];
	const e = buf[q + 1];
	p = q + 2;
	const tw = buf[p];
	const tk = tw & 0x7f;
	let typeName;
	if (tk === ASTNodeType_BaseType && (tw & 128) === 0) {
		const ts = buf[p + 1];
		p += 2;
		const tName = strs[tw >>> 8];
		typeName = {
			type: "ElementaryTypeName",
			name: tName,
			stateMutability: null,
			range: [ts, ts + tName.length - 1],
		};
	} else if (tk === OP_IDENT_PATH_1) {
		const ts = buf[p + 1];
		p += 2;
		const tName = strs[tw >>> 7];
		typeName = { type: "UserDefinedTypeName", namePath: tName, range: [ts, ts + tName.length - 1] };
	} else {
		typeName = readTypeR();
	}
	const w = buf[p++];
	const idPlus1 = w >>> 4;
	const dataLocation = w & 15;
	if (idPlus1 === 0) {
		return {
			type: "VariableDeclaration",
			typeName,
			name: null,
			identifier: null,
			storageLocation: STORAGE_LOC[dataLocation],
			isStateVar: false,
			isIndexed: dataLocation === 4,
			expression: null,
			range: [s, e],
		};
	}
	const o = buf[p++];
	const name = strs[idPlus1 - 1];
	return {
		type: "VariableDeclaration",
		typeName,
		name,
		identifier: { type: "Identifier", name, range: [o, o + name.length - 1] },
		storageLocation: STORAGE_LOC[dataLocation],
		isStateVar: false,
		isIndexed: dataLocation === 4,
		expression: null,
		range: [s, e],
	};
}

function readVarDeclEventR() {
	const q = p;
	const s = buf[q];
	const e = buf[q + 1];
	p = q + 2;
	const tw = buf[p];
	const tk = tw & 0x7f;
	let typeName;
	if (tk === ASTNodeType_BaseType && (tw & 128) === 0) {
		const ts = buf[p + 1];
		p += 2;
		const tName = strs[tw >> 8];
		typeName = {
			type: "ElementaryTypeName",
			name: tName,
			stateMutability: null,
			range: [ts, ts + tName.length - 1],
		};
	} else if (tk === OP_IDENT_PATH_1) {
		const ts = buf[p + 1];
		p += 2;
		const tName = strs[tw >> 7];
		typeName = { type: "UserDefinedTypeName", namePath: tName, range: [ts, ts + tName.length - 1] };
	} else {
		typeName = readTypeR();
	}
	const w = buf[p++];
	const idPlus1 = w >> 4;
	const dataLocation = w & 15;
	if (idPlus1 === 0) {
		return {
			type: "VariableDeclaration",
			typeName,
			name: null,
			identifier: null,
			isStateVar: false,
			isIndexed: dataLocation === 4,
			storageLocation: STORAGE_LOC[dataLocation],
			expression: null,
			range: [s, e],
		};
	}
	const o = buf[p++];
	const name = strs[idPlus1 - 1];
	return {
		type: "VariableDeclaration",
		typeName,
		name,
		identifier: { type: "Identifier", name, range: [o, o + name.length - 1] },
		isStateVar: false,
		isIndexed: dataLocation === 4,
		storageLocation: STORAGE_LOC[dataLocation],
		expression: null,
		range: [s, e],
	};
}

function readVarDeclTupleR() {
	const s = buf[p++];
	const e = buf[p++];
	const typeName = readTypeR();
	const w = buf[p++];
	const o = buf[p++];
	const name = strs[(w >>> 4) - 1];
	return {
		type: "VariableDeclaration",
		name,
		identifier: { type: "Identifier", name, range: [o, o + name.length - 1] },
		typeName,
		storageLocation: STORAGE_LOC[w & 15],
		isStateVar: false,
		isIndexed: false,
		expression: null,
		range: [s, e],
	};
}

function readParamsR() {
	const n = buf[p++];
	if (n === 0) return [];
	if (n === -1) return null;
	if (n === 1) return [readVarDeclR()];
	if (n === 2) return [readVarDeclR(), readVarDeclR()];
	const params = new Array(n);
	for (let i = 0; i < n; i++) params[i] = readVarDeclR();
	return params;
}

function readCallArgsOnlyR() {
	const n = buf[p++];
	if (n === -1) return null;
	if (n === 0) return [];
	const args = new Array(n);
	for (let i = 0; i < n; i++) args[i] = readExprR();
	return args;
}

function readExprR() {
	const q = p;
	const w = buf[q];
	const s = buf[q + 1];
	p = q + 2;
	const kind = w & 0x7f;
	switch (kind) {
		case ASTNodeType_LiteralExpression: {
			const name = strs[w >>> 7];
			return { type: "Identifier", name, range: [s, s + name.length - 1] };
		}

		case OP_NUM_LIT_SIMPLE: {
			const number = strs[w >>> 7];
			return {
				type: "NumberLiteral",
				number,
				subdenomination: null,
				range: [s, s + number.length - 1],
			};
		}

		case ASTNodeType_MemberAccessExpression: {
			const e = buf[p++];
			const mId = w >>> 7;
			return {
				type: "MemberAccess",
				expression: readExprR(),
				memberName: mId === 0 ? null : strs[mId - 1],
				range: [s, e],
			};
		}

		case OP_FUNC_CALL_SIMPLE: {
			const e = buf[p++];
			const n = w >>> 7;
			const expression = readExprR();
			let args;
			if (n === 0) {
				args = [];
			} else if (n === 1) {
				args = [readExprR()];
			} else if (n === 2) {
				args = [readExprR(), readExprR()];
			} else {
				args = new Array(n);
				for (let i = 0; i < n; i++) args[i] = readExprR();
			}
			return {
				type: "FunctionCall",
				expression,
				arguments: args,
				names: [],
				identifiers: [],
				range: [s, e],
			};
		}

		case ASTNodeType_BinaryExpression: {
			const e = buf[p++];
			return {
				type: "BinaryOperation",
				operator: OP_STR[w >>> 7],
				left: readExprR(),
				right: readExprR(),
				range: [s, e],
			};
		}

		case ASTNodeType_ArrayAccessExpression: {
			const e = buf[p++];
			const base = readExprR();
			const index = (w & 128) !== 0 ? readExprR() : null;
			return { type: "IndexAccess", base, index, range: [s, e] };
		}

		case ASTNodeType_UnaryExpression: {
			const e = buf[p++];
			return {
				type: "UnaryOperation",
				operator: OP_STR[w >>> 7],
				subExpression: readExprR(),
				isPrefix: true,
				range: [s, e],
			};
		}

		case ASTNodeType_UnaryExpressionPostfix: {
			const e = buf[p++];
			return {
				type: "UnaryOperation",
				operator: OP_STR[w >>> 7],
				subExpression: readExprR(),
				isPrefix: false,
				range: [s, e],
			};
		}

		case ASTNodeType_BoolLitExpression: {
			const value = (w & 128) !== 0;
			return { type: "BooleanLiteral", value, range: [s, s + (value ? 3 : 4)] };
		}

		case OP_STR_LIT_1: {
			const e = buf[p++];
			const str = strs[w >>> 7];
			return {
				type: "StringLiteral",
				value: str,
				parts: [str],
				isUnicode: [false],
				range: [s, e],
			};
		}

		case ASTNodeType_TupleExpression: {
			const e = buf[p++];
			const n = w >>> 7;
			if (n === 0) return { type: "TupleExpression", components: [], isArray: false, range: [s, e] };
			const components = new Array(n);
			for (let i = 0; i < n; i++) {
				components[i] = buf[p++] === 1 ? readExprR() : null;
			}
			return { type: "TupleExpression", components, isArray: false, range: [s, e] };
		}

		case ASTNodeType_BaseType: {
			const name = strs[w >>> 8];
			if ((w & 128) === 0) {
				return {
					type: "ElementaryTypeName",
					name,
					stateMutability: null,
					range: [s, s + name.length - 1],
				};
			}
			return {
				type: "ElementaryTypeName",
				name,
				stateMutability: "payable",
				range: [s, buf[p++]],
			};
		}

		case OP_IDENT_PATH_1: {
			const namePath = strs[w >>> 7];
			return { type: "UserDefinedTypeName", namePath, range: [s, s + namePath.length - 1] };
		}

		case ASTNodeType_TerneryExpression: {
			const e = buf[p++];
			return {
				type: "Conditional",
				condition: readExprR(),
				trueExpression: readExprR(),
				falseExpression: readExprR(),
				range: [s, e],
			};
		}

		default:
			return readExprColdR(w, kind, s, buf[p++]);
	}
}

function readExprColdR(w, kind, s, e) {
	switch (kind) {
		case OP_IDENT_RANGE:
			return { type: "Identifier", name: strs[w >>> 7], range: [s, e] };
		case ASTNodeType_NumberLitExpression: {
			const subId = buf[p++];
			return {
				type: "NumberLiteral",
				number: strs[w >>> 7],
				subdenomination: subId === -1 ? null : strs[subId],
				range: [s, e],
			};
		}
		case ASTNodeType_FunctionCallExpression: {
			const expression = readExprR();
			const argCount = buf[p++];
			if (argCount === -1) {
				return {
					type: "FunctionCall",
					expression,
					arguments: null,
					names: [],
					identifiers: null,
					range: [s, e],
				};
			}
			const args = argCount === 0 ? [] : new Array(argCount);
			for (let i = 0; i < argCount; i++) args[i] = readExprR();
			const idCount = buf[p++];
			if (idCount === 0) {
				return {
					type: "FunctionCall",
					expression,
					arguments: args,
					names: [],
					identifiers: [],
					range: [s, e],
				};
			}
			const names = new Array(idCount);
			const identifiers = new Array(idCount);
			for (let i = 0; i < idCount; i++) {
				const ident = readIdentR();
				names[i] = ident.name;
				identifiers[i] = ident;
			}
			return {
				type: "FunctionCall",
				expression,
				arguments: args,
				names,
				identifiers,
				range: [s, e],
			};
		}
		case ASTNodeType_StringLitExpression: {
			const count = w >>> 7;
			const parts = new Array(count);
			const isUnicode = new Array(count);
			for (let i = 0; i < count; i++) {
				parts[i] = strs[buf[p++]];
				isUnicode[i] = false;
			}
			return { type: "StringLiteral", value: parts.join(""), parts, isUnicode, range: [s, e] };
		}
		case ASTNodeType_HexStringLitExpression: {
			const count = w >>> 7;
			if (count === 1) {
				const str = strs[buf[p++]];
				return { type: "HexLiteral", value: str, parts: [str], range: [s, e] };
			}
			const parts = new Array(count);
			for (let i = 0; i < count; i++) parts[i] = strs[buf[p++]];
			return { type: "HexLiteral", value: parts.join(""), parts, range: [s, e] };
		}
		case ASTNodeType_UnicodeStringLitExpression: {
			const count = w >>> 7;
			if (count === 1) {
				const str = strs[buf[p++]];
				return {
					type: "StringLiteral",
					value: str,
					parts: [str],
					isUnicode: [true],
					range: [s, e],
				};
			}
			const parts = new Array(count);
			const isUnicode = new Array(count);
			for (let i = 0; i < count; i++) {
				parts[i] = strs[buf[p++]];
				isUnicode[i] = true;
			}
			return { type: "StringLiteral", value: parts.join(""), parts, isUnicode, range: [s, e] };
		}
		case ASTNodeType_IdentifierPath: {
			const n = w >>> 7;
			let namePath = strs[buf[p++]];
			for (let i = 1; i < n; i++) namePath += "." + strs[buf[p++]];
			return { type: "UserDefinedTypeName", namePath, range: [s, e] };
		}
		case ASTNodeType_ArrayType: {
			const baseTypeName = readTypeR();
			const length = (w & 128) !== 0 ? readExprR() : null;
			return { type: "ArrayTypeName", baseTypeName, length, range: [s, e] };
		}
		case ASTNodeType_MappingType: {
			const keyType = readTypeR();
			const keyName = readIdentR();
			const valueType = readTypeR();
			const valueName = readIdentR();
			return { type: "Mapping", keyType, keyName, valueType, valueName, range: [s, e] };
		}
		case ASTNodeType_NewExpression:
			return { type: "NewExpression", typeName: readTypeR(), range: [s, e] };
		case ASTNodeType_InlineArrayExpression: {
			const n = w >>> 7;
			const components = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) components[i] = readExprR();
			return { type: "TupleExpression", components, isArray: true, range: [s, e] };
		}
		case ASTNodeType_ArraySliceExpression: {
			const base = readExprR();
			const result = { type: "IndexRangeAccess", base };
			if ((w & 128) !== 0) result.indexStart = readExprR();
			if ((w & 256) !== 0) result.indexEnd = readExprR();
			result.range = [s, e];
			return result;
		}
		case ASTNodeType_NamedParametersExpression: {
			const count = w >>> 7;
			const expression = readExprR();
			const listStart = buf[p++];
			const listEnd = buf[p++];
			let names, identifiers, parameters;
			if (count === 0) {
				names = [];
				identifiers = [];
				parameters = [];
			} else {
				names = new Array(count);
				identifiers = new Array(count);
				parameters = new Array(count);
				for (let i = 0; i < count; i++) {
					const ident = readIdentR();
					names[i] = ident.name;
					identifiers[i] = ident;
					parameters[i] = readExprR();
				}
			}
			return {
				type: "NameValueExpression",
				expression,
				arguments: {
					type: "NameValueList",
					names,
					identifiers,
					arguments: parameters,
					range: [listStart, listEnd],
				},
				range: [s, e],
			};
		}
		default:
			throw new Error(`Unknown/Unsupported expression type: ${kind}`);
	}
}

function readYulExprR() {
	const q = p;
	const w = buf[q];
	const s = buf[q + 1];
	p = q + 2;
	switch (w & 0x7f) {
		case OP_YUL_IDENT: {
			const name = strs[w >>> 7];
			return { type: "Identifier", name, range: [s, s + name.length - 1] };
		}
		case ASTNodeType_YulFunctionCallExpression: {
			const e = buf[p++];
			const n = w >>> 7;
			const functionName = strs[buf[p++]];
			let args;
			if (n === 0) {
				args = [];
			} else if (n === 1) {
				args = [readYulExprR()];
			} else if (n === 2) {
				args = [readYulExprR(), readYulExprR()];
			} else {
				args = new Array(n);
				for (let i = 0; i < n; i++) args[i] = readYulExprR();
			}
			return { type: "AssemblyCall", functionName, arguments: args, range: [s, e] };
		}
		case ASTNodeType_YulHexNumberLitExpression: {
			const value = strs[w >>> 7];
			return { type: "HexNumber", value, range: [s, s + value.length - 1] };
		}
		case ASTNodeType_YulNumberLitExpression: {
			const value = strs[w >>> 7];
			return { type: "DecimalNumber", value, range: [s, s + value.length - 1] };
		}
		case ASTNodeType_YulMemberAccessExpression: {
			const e = buf[p++];
			const expression = readIdentR();
			const memberName = readIdentR();
			return { type: "AssemblyMemberAccess", expression, memberName, range: [s, e] };
		}
		case ASTNodeType_YulStringLitExpression: {
			const e = buf[p++];
			const value = strs[w >>> 7];
			return { type: "StringLiteral", value, parts: [value], isUnicode: [false], range: [s, e] };
		}
		case ASTNodeType_YulBoolLitExpression: {
			const value = (w & 128) !== 0;
			return { type: "BooleanLiteral", value, range: [s, s + (value ? 3 : 4)] };
		}
		case ASTNodeType_YulHexStringLitExpression: {
			const e = buf[p++];
			const value = strs[w >>> 7];
			return { type: "HexLiteral", value, parts: [value], range: [s, e] };
		}
		default:
			throw new Error(`Unknown/Unsupported Yul expression type: ${w & 0x7f}`);
	}
}

function readStmtR() {
	const q = p;
	const w = buf[q];
	const s = buf[q + 1];
	const e = buf[q + 2];
	p = q + 3;
	const kind = w & 0x7f;
	switch (kind) {
		case ASTNodeType_BlockStatement: {
			const n = w >> 7;
			let statements;
			if (n === 0) {
				statements = [];
			} else if (n === 1) {
				statements = [readStmtR()];
			} else if (n === 2) {
				statements = [readStmtR(), readStmtR()];
			} else {
				statements = new Array(n);
				for (let i = 0; i < n; i++) statements[i] = readStmtR();
			}
			return { type: "Block", statements, range: [s, e] };
		}
		case ASTNodeType_ExpressionStatement:
			return {
				type: "ExpressionStatement",
				expression: (w & 128) !== 0 ? readExprR() : null,
				range: [s, e],
			};
		case ASTNodeType_VariableDeclarationStatement: {
			const variable = readVarDeclR();
			return {
				type: "VariableDeclarationStatement",
				variables: [variable],
				initialValue: (w & 128) !== 0 ? readExprR() : null,
				range: [s, e],
			};
		}
		case ASTNodeType_IfStatement: {
			const condition = readExprR();
			const trueBody = readStmtR();
			const falseBody = (w & 128) !== 0 ? readStmtR() : null;
			return { type: "IfStatement", condition, trueBody, falseBody, range: [s, e] };
		}
		case ASTNodeType_ReturnStatement:
			return {
				type: "ReturnStatement",
				expression: (w & 128) !== 0 ? readExprR() : null,
				range: [s, e],
			};
		case ASTNodeType_YulBlockStatement: {
			const n = w >> 7;
			let operations;
			if (n === 0) {
				operations = [];
			} else if (n === 1) {
				operations = [readStmtR()];
			} else if (n === 2) {
				operations = [readStmtR(), readStmtR()];
			} else {
				operations = new Array(n);
				for (let i = 0; i < n; i++) operations[i] = readStmtR();
			}
			return { type: "AssemblyBlock", operations, range: [s, e] };
		}
		case ASTNodeType_YulVariableAssignment: {
			const n = w >>> 8;
			let names;
			if (n === 1) {
				names = [readYulExprR()];
			} else if (n === 0) {
				names = [];
			} else {
				names = new Array(n);
				for (let i = 0; i < n; i++) names[i] = readYulExprR();
			}
			return {
				type: "AssemblyAssignment",
				names,
				expression: (w & 128) !== 0 ? readYulExprR() : null,
				range: [s, e],
			};
		}
		case ASTNodeType_YulFunctionCallExpression: {
			const n = w >>> 7;
			const functionName = strs[buf[p++]];
			let args;
			if (n === 0) {
				args = [];
			} else if (n === 1) {
				args = [readYulExprR()];
			} else if (n === 2) {
				args = [readYulExprR(), readYulExprR()];
			} else {
				args = new Array(n);
				for (let i = 0; i < n; i++) args[i] = readYulExprR();
			}
			return { type: "AssemblyCall", functionName, arguments: args, range: [s, e] };
		}
		case ASTNodeType_YulVariableDeclaration: {
			const n = w >>> 8;
			let names;
			if (n === 1) {
				names = [readIdentR()];
			} else if (n === 0) {
				names = [];
			} else {
				names = new Array(n);
				for (let i = 0; i < n; i++) names[i] = readIdentR();
			}
			return {
				type: "AssemblyLocalDefinition",
				names,
				expression: (w & 128) !== 0 ? readYulExprR() : null,
				range: [s, e],
			};
		}
		case ASTNodeType_YulIfStatement:
			return { type: "AssemblyIf", condition: readYulExprR(), body: readStmtR(), range: [s, e] };
		case ASTNodeType_AssemblyStatement: {
			const flagCount = w >>> 8;
			const flags = flagCount === 0 ? [] : new Array(flagCount);
			for (let i = 0; i < flagCount; i++) flags[i] = strs[buf[p++]];
			return {
				type: "InlineAssemblyStatement",
				language: (w & 128) !== 0 ? "evmasm" : null,
				flags,
				body: readStmtR(),
				range: [s, e],
			};
		}
		case ASTNodeType_RevertStatement:
			return { type: "RevertStatement", revertCall: readExprR(), range: [s, e] };
		case ASTNodeType_EmitStatement:
			return { type: "EmitStatement", eventCall: readExprR(), range: [s, e] };
		case ASTNodeType_UncheckedBlockStatement:
			return { type: "UncheckedStatement", block: readStmtR(), range: [s, e] };
		case ASTNodeType_ForStatement: {
			const initExpression = (w & 128) !== 0 ? readStmtR() : null;
			const conditionExpression = (w & 256) !== 0 ? readExprR() : null;
			const loopExpression = {
				type: "ExpressionStatement",
				expression: (w & 512) !== 0 ? readExprR() : null,
			};
			const body = readStmtR();
			return {
				type: "ForStatement",
				initExpression,
				conditionExpression,
				loopExpression,
				body,
				range: [s, e],
			};
		}
		default:
			return readStmtColdR(w, kind, s, e);
	}
}

function readStmtColdR(w, kind, s, e) {
	switch (kind) {
		case ASTNodeType_VariableDeclarationTupleStatement: {
			const n = w >>> 7;
			const variables = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) {
				variables[i] = buf[p++] === 1 ? readVarDeclTupleR() : null;
			}
			return {
				type: "VariableDeclarationStatement",
				variables,
				initialValue: readExprR(),
				range: [s, e],
			};
		}
		case ASTNodeType_WhileStatement:
			return { type: "WhileStatement", condition: readExprR(), body: readStmtR(), range: [s, e] };
		case ASTNodeType_DoWhileStatement:
			return { type: "DoWhileStatement", condition: readExprR(), body: readStmtR(), range: [s, e] };
		case ASTNodeType_BreakStatement:
			return { type: "BreakStatement", range: [s, e] };
		case ASTNodeType_ContinueStatement:
			return { type: "ContinueStatement", range: [s, e] };
		case ASTNodeType_TryStatement: {
			const catchCount = w >>> 7;
			const expression = readExprR();
			const returnParameters = readParamsR();
			const body = readStmtR();
			const catchClauses = catchCount === 0 ? [] : new Array(catchCount);
			for (let i = 0; i < catchCount; i++) {
				const cs = buf[p++];
				const ce = buf[p++];
				const id = buf[p++];
				const identifier = id === -1 ? null : strs[id];
				const catchParams = readParamsR();
				const catchBody = readStmtR();
				catchClauses[i] = {
					type: "CatchClause",
					isReasonStringType: identifier === "Error",
					kind: identifier,
					parameters: catchParams,
					body: catchBody,
					range: [cs, ce],
				};
			}
			return {
				type: "TryStatement",
				expression,
				returnParameters,
				body,
				catchClauses,
				range: [s, e],
			};
		}
		case ASTNodeType_YulForStatement:
			return {
				type: "AssemblyFor",
				pre: readStmtR(),
				condition: readYulExprR(),
				post: readStmtR(),
				body: readStmtR(),
				range: [s, e],
			};
		case ASTNodeType_YulFunctionDefinition: {
			const pCount = (w >>> 7) & 0xfff;
			const rCount = w >>> 19;
			const nameId = buf[p++];
			const name = nameId === -1 ? null : strs[nameId];
			const args = pCount === 0 ? [] : new Array(pCount);
			for (let i = 0; i < pCount; i++) args[i] = readIdentR();
			const returnArguments = rCount === 0 ? [] : new Array(rCount);
			for (let i = 0; i < rCount; i++) returnArguments[i] = readIdentR();
			return {
				type: "AssemblyFunctionDefinition",
				name,
				arguments: args,
				returnArguments,
				body: readStmtR(),
				range: [s, e],
			};
		}
		case ASTNodeType_YulSwitchStatement: {
			const hasDefault = (w & 128) !== 0;
			const count = w >>> 8;
			const expression = readYulExprR();
			const cases = new Array(hasDefault ? count + 1 : count);
			for (let i = 0; i < count; i++) {
				const cs = buf[p++];
				const ce = buf[p++];
				const block = readStmtR();
				const value = readYulExprR();
				cases[i] = { type: "AssemblyCase", block, value, default: false, range: [cs, ce] };
			}
			if (hasDefault) {
				const ds = buf[p++];
				const de = buf[p++];
				cases[count] = {
					type: "AssemblyCase",
					block: readStmtR(),
					value: null,
					default: true,
					range: [ds, de],
				};
			}
			return { type: "AssemblySwitch", expression, cases, range: [s, e] };
		}
		case ASTNodeType_YulLeaveStatement:
			return { type: "Identifier", name: "leave", range: [s, e] };
		case ASTNodeType_YulContinueStatement:
			return { type: "Continue", range: [s, e] };
		case ASTNodeType_YulBreakStatement:
			return { type: "Break", range: [s, e] };
		default:
			throw new Error("Unknown/Unsupported statement kind " + kind);
	}
}

function readASTNodeR() {
	const q = p;
	const w = buf[q];
	const s = buf[q + 1];
	const e = buf[q + 2];
	p = q + 3;
	const kind = w & 0x7f;
	switch (kind) {
		case ASTNodeType_FunctionDefinition: {
			const nameId = buf[p++];
			const isFallback = nameId === -1;
			const name = isFallback ? "" : strs[nameId];
			const parameters = readParamsR();
			let override = null;
			if ((w & (1 << 14)) !== 0) {
				const n = buf[p++];
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeR();
			}
			const returnParameters = readParamsR();
			const modCount = w >>> 17;
			let modifiers;
			if (modCount === 0) {
				modifiers = [];
			} else {
				modifiers = new Array(modCount);
				for (let i = 0; i < modCount; i++) {
					const ms = buf[p];
					const me = buf[p + 1];
					p += 2;
					const mName = readTypeR().namePath;
					const mArgs = readCallArgsOnlyR();
					modifiers[i] = {
						type: "ModifierInvocation",
						name: mName,
						arguments: mArgs,
						range: [ms, me],
					};
				}
			}
			const body = (w & (1 << 15)) !== 0 ? readStmtR() : null;
			return {
				type: "FunctionDefinition",
				name,
				parameters,
				returnParameters,
				body,
				visibility: VISIBILITY[(w >> 7) & 7],
				modifiers,
				override,
				isConstructor: (w & (1 << 16)) !== 0,
				isReceiveEther: false,
				isFallback,
				isVirtual: (w & (1 << 13)) !== 0,
				stateMutability: STATE_MUT[(w >> 10) & 7],
				range: [s, e],
			};
		}

		case ASTNodeType_StateVariableDeclaration: {
			const iq = p;
			const id = buf[iq];
			const io = buf[iq + 1];
			p = iq + 2;
			const name = strs[id];
			const identifier = { type: "Identifier", name, range: [io, io + name.length - 1] };
			const typeName = readTypeR();
			let override = null;
			if ((w & (1 << 13)) !== 0) {
				const n = buf[p++];
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeR();
			}
			const expression = (w & (1 << 14)) !== 0 ? readExprR() : null;
			const mutability = (w >> 10) & 7;
			return {
				type: "StateVariableDeclaration",
				variables: [
					{
						type: "VariableDeclaration",
						typeName,
						name,
						identifier,
						expression,
						visibility: VAR_VISIBILITY[(w >> 7) & 7],
						isStateVar: true,
						isDeclaredConst: mutability === 1,
						isIndexed: false,
						isImmutable: mutability === 2,
						isTransient: mutability === 3,
						override,
						storageLocation: null,
						range: [s, e],
					},
				],
				initialValue: expression,
				range: [s, e],
			};
		}

		case ASTNodeType_ConstVariable: {
			const name = strs[w >>> 7];
			const typeName = readTypeR();
			const initialValue = readExprR();
			return {
				type: "FileLevelConstant",
				typeName,
				name,
				initialValue,
				isDeclaredConst: true,
				isImmutable: false,
				range: [s, e],
			};
		}

		case ASTNodeType_Event: {
			const name = strs[buf[p++]];
			const paramCount = w >>> 8;
			const parameters = paramCount === 0 ? [] : new Array(paramCount);
			for (let i = 0; i < paramCount; i++) parameters[i] = readVarDeclEventR();
			return { type: "EventDefinition", name, parameters, isAnonymous: (w & 128) !== 0, range: [s, e] };
		}

		case ASTNodeType_ContractDefinition:
		case ASTNodeType_LibraryDefinition:
		case ASTNodeType_InterfaceDefinition:
		case ASTNodeType_AbstractContractDefinition: {
			const name = strs[buf[p++]];
			const baseCount = w >>> 8;
			let baseContracts;
			if (baseCount === 0) {
				baseContracts = [];
			} else {
				baseContracts = new Array(baseCount);
				for (let i = 0; i < baseCount; i++) {
					const is = buf[p];
					const ie = buf[p + 1];
					p += 2;
					baseContracts[i] = {
						type: "InheritanceSpecifier",
						baseName: readTypeR(),
						arguments: readCallArgsOnlyR(),
						range: [is, ie],
					};
				}
			}
			const storageLayout = (w & 128) !== 0 ? readExprR() : undefined;
			const subCount = buf[p++];
			let subNodes;
			if (subCount === 0) {
				subNodes = [];
			} else if (subCount === 1) {
				subNodes = [readASTNodeR()];
			} else {
				subNodes = new Array(subCount);
				for (let i = 0; i < subCount; i++) subNodes[i] = readASTNodeR();
			}
			return {
				type: "ContractDefinition",
				name,
				baseContracts,
				subNodes,
				kind: CONTRACT_KIND[kind],
				storageLayout,
				range: [s, e],
			};
		}

		case ASTNodeType_StructDefinition: {
			const name = strs[buf[p++]];
			const n = w >>> 7;
			const members = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) members[i] = readVarDeclR();
			return { type: "StructDefinition", name, members, range: [s, e] };
		}

		case ASTNodeType_Error: {
			const name = strs[buf[p++]];
			const n = w >>> 7;
			const parameters = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) parameters[i] = readVarDeclR();
			return { type: "CustomErrorDefinition", name, parameters, range: [s, e] };
		}

		default:
			return readASTNodeColdR(w, kind, s, e);
	}
}

function readASTNodeColdR(w, kind, s, e) {
	switch (kind) {
		case ASTNodeType_FallbackFunction:
		case ASTNodeType_ReceiveFunction: {
			p++; // unused nameId
			const parameters = readParamsR();
			let override = null;
			if ((w & (1 << 14)) !== 0) {
				const n = buf[p++];
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeR();
			}
			const returnParameters = readParamsR();
			const modCount = w >>> 17;
			const modifiers = modCount === 0 ? [] : new Array(modCount);
			for (let i = 0; i < modCount; i++) {
				const ms = buf[p];
				const me = buf[p + 1];
				p += 2;
				const mName = readTypeR().namePath;
				const mArgs = readCallArgsOnlyR();
				modifiers[i] = {
					type: "ModifierInvocation",
					name: mName,
					arguments: mArgs,
					range: [ms, me],
				};
			}
			const body = (w & (1 << 15)) !== 0 ? readStmtR() : null;
			return {
				type: "FunctionDefinition",
				name: null,
				parameters,
				returnParameters,
				body,
				visibility: VISIBILITY[(w >> 7) & 7],
				modifiers,
				override,
				isConstructor: false,
				isReceiveEther: kind === ASTNodeType_ReceiveFunction,
				isFallback: kind === ASTNodeType_FallbackFunction,
				isVirtual: (w & (1 << 13)) !== 0,
				stateMutability: STATE_MUT[(w >> 10) & 7],
				range: [s, e],
			};
		}
		case ASTNodeType_Pragma:
			return { type: "PragmaDirective", name: strs[buf[p++]], value: strs[buf[p++]], range: [s, e] };

		case ASTNodeType_Import: {
			const pId = buf[p++];
			const pOff = buf[p++];
			const pathStr = strs[pId];
			const pathLiteral = {
				type: "StringLiteral",
				value: pathStr,
				parts: [pathStr],
				isUnicode: [false],
				range: [pOff - 1, pOff + pathStr.length],
			};
			const unitAliasIdentifier = readIdentR();
			const n = w >>> 7;
			let symbolAliases = null;
			let symbolAliasesIdentifiers = null;
			if (n > 0) {
				symbolAliases = new Array(n);
				symbolAliasesIdentifiers = new Array(n);
				for (let i = 0; i < n; i++) {
					const sym = readIdentR();
					const alias = readIdentR();
					symbolAliases[i] = [sym !== null ? sym.name : null, alias !== null ? alias.name : null];
					symbolAliasesIdentifiers[i] = [sym, alias];
				}
			}
			return {
				type: "ImportDirective",
				path: pathStr,
				pathLiteral,
				unitAlias: unitAliasIdentifier !== null ? unitAliasIdentifier.name : null,
				unitAliasIdentifier,
				symbolAliases,
				symbolAliasesIdentifiers,
				range: [s, e],
			};
		}

		case ASTNodeType_Using: {
			const count = w >>> 10;
			const idents = count === 0 ? [] : new Array(count);
			for (let i = 0; i < count; i++) idents[i] = readTypeR().namePath;
			const opCount = buf[p++];
			const operators = opCount === 0 ? [] : new Array(opCount);
			for (let i = 0; i < opCount; i++) operators[i] = OP_STR[buf[p++]];
			const typeName = (w & 128) !== 0 ? readTypeR() : null;
			const isGlobal = (w & 256) !== 0;
			const isLibrary = (w & 512) !== 0;
			return {
				type: "UsingForDeclaration",
				isGlobal,
				typeName,
				libraryName: isLibrary ? idents[0] : null,
				functions: !isLibrary ? idents : [],
				operators: !isLibrary ? operators : [],
				range: [s, e],
			};
		}

		case ASTNodeType_EnumDefinition: {
			const name = strs[buf[p++]];
			const n = w >>> 7;
			const members = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) {
				const id = buf[p++];
				if (id === -1) {
					members[i] = null;
				} else {
					const o = buf[p++];
					const mName = strs[id];
					members[i] = { type: "EnumValue", name: mName, range: [o, o + mName.length - 1] };
				}
			}
			return { type: "EnumDefinition", name, members, range: [s, e] };
		}

		case ASTNodeType_Typedef:
			return { type: "TypeDefinition", name: strs[w >>> 7], definition: readTypeR(), range: [s, e] };

		case ASTNodeType_ModifierDefinition: {
			const name = strs[buf[p++]];
			const parameters = readParamsR();
			let override = null;
			if ((w & 256) !== 0) {
				const n = buf[p++];
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeR();
			}
			const body = (w & 512) !== 0 ? readStmtR() : null;
			return {
				type: "ModifierDefinition",
				name,
				parameters,
				body,
				isVirtual: (w & 128) !== 0,
				override,
				range: [s, e],
			};
		}

		case ASTNodeType_ConstructorDefinition: {
			const parameters = readParamsR();
			const modCount = w >>> 13;
			const modifiers = modCount === 0 ? [] : new Array(modCount);
			for (let i = 0; i < modCount; i++) {
				const ms = buf[p++];
				const me = buf[p++];
				const mName = readTypeR().namePath;
				const mArgs = readCallArgsOnlyR();
				modifiers[i] = {
					type: "ModifierInvocation",
					name: mName,
					arguments: mArgs,
					range: [ms, me],
				};
			}
			const body = readStmtR();
			return {
				type: "FunctionDefinition",
				name: null,
				parameters,
				returnParameters: null,
				body,
				visibility: VISIBILITY[(w >>> 7) & 7],
				modifiers,
				override: null,
				isConstructor: true,
				isReceiveEther: false,
				isFallback: false,
				isVirtual: false,
				stateMutability: STATE_MUT[(w >>> 10) & 7],
				range: [s, e],
			};
		}

		case ASTNodeType_InheritanceSpecifier:
			return {
				type: "InheritanceSpecifier",
				baseName: readTypeR(),
				arguments: readCallArgsOnlyR(),
				range: [s, e],
			};

		default:
			throw new Error(`Unknown/Unsupported ASTNode kind: ${kind}`);
	}
}

function readSourceUnitR() {
	const w = buf[p++];
	const s = buf[p++];
	const e = buf[p++];
	if ((w & 0x7f) !== ASTNodeType_SourceUnit) {
		throw new Error("Invalid SourceUnit type");
	}
	const n = w >>> 7;
	const children = new Array(n);
	for (let i = 0; i < n; i++) children[i] = readASTNodeR();
	return { type: "SourceUnit", children, range: [s, e] };
}

// The stream says whether it carries ranges, so the caller cannot ask for a
// decoder that disagrees with what the engine was told to serialize.
function deserializeWords(inputString, words) {
	const flags = words[0];
	const stringCount = words[1];
	const stringTableWordOffset = words[2];
	assert(stringTableWordOffset >= WIRE_HEADER_WORD_COUNT);
	assert(stringTableWordOffset + stringCount * 2 === words.length);

	// Identifiers repeat, so each distinct string is cut out of the source once
	// and shared by every node that names it.
	const table = new Array(stringCount);
	let tableWord = stringTableWordOffset;
	for (let i = 0; i < stringCount; i++) {
		const offset = words[tableWord];
		table[i] = inputString.substring(offset, offset + words[tableWord + 1]);
		tableWord += 2;
	}

	buf = words;
	strs = table;
	p = WIRE_HEADER_WORD_COUNT;
	try {
		const sourceUnit = (flags & WIRE_FLAG_RANGES) !== 0 ? readSourceUnitR() : readSourceUnitNR();
		assert(p === stringTableWordOffset);
		return sourceUnit;
	} finally {
		buf = null;
		strs = null;
	}
}

function assert(condition) {
	if (!condition) {
		throw new Error("Serialized AST is corrupt");
	}
}

class Deserializer {
	static operatorStrings = OP_STR;
	static stateMutabilityString = STATE_MUT;
	static storageLocationString = STORAGE_LOC;
	static visibilityString = VISIBILITY;
	static variableVisibilityString = VAR_VISIBILITY;
	static contractKindMap = {
		[ASTNodeType_ContractDefinition]: "contract",
		[ASTNodeType_LibraryDefinition]: "library",
		[ASTNodeType_InterfaceDefinition]: "interface",
		[ASTNodeType_AbstractContractDefinition]: "abstract",
	};

	// serializedWords is an Int32Array over exactly what the engine returned.
	constructor(inputString, serializedWords) {
		this.inputString = inputString;
		this.serializedWords = serializedWords;
	}

	popSourceUnit() {
		return deserializeWords(this.inputString, this.serializedWords);
	}
}

module.exports = Deserializer;
