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

const CHAR1 = new Array(128);
for (let i = 0; i < 128; i++) CHAR1[i] = String.fromCharCode(i);

// Active decoder state (module-level for zero `this.` overhead in hot loops)
let src = "";
let dv = null;
let off = 0;

function readStr() {
	const o = dv.getInt32(off, true);
	const l = dv.getInt32(off + 4, true);
	off += 8;
	if (o === -1) return null;
	if (l === 1) {
		const c = src.charCodeAt(o);
		return c < 128 ? CHAR1[c] : src.substring(o, o + 1);
	}
	return src.substring(o, o + l);
}

// Fast elementary type recognition (avoids substring allocations for common Solidity types)
function readBaseTypeName() {
	const o = dv.getInt32(off, true);
	const l = dv.getInt32(off + 4, true);
	off += 8;
	if (o === -1) return null;
	if (l === 7) {
		const c0 = src.charCodeAt(o);
		if (c0 === 117 && src.charCodeAt(o + 4) === 50 && src.charCodeAt(o + 5) === 53 && src.charCodeAt(o + 6) === 54) return "uint256";
		if (c0 === 97 && src.charCodeAt(o + 6) === 115) return "address";
		if (c0 === 98 && src.charCodeAt(o + 5) === 51 && src.charCodeAt(o + 6) === 50) return "bytes32";
	} else if (l === 4) {
		const c0 = src.charCodeAt(o);
		if (c0 === 98 && src.charCodeAt(o + 3) === 108) return "bool";
		if (c0 === 117 && src.charCodeAt(o + 3) === 116) return "uint";
	} else if (l === 5) {
		const c0 = src.charCodeAt(o);
		if (c0 === 98 && src.charCodeAt(o + 4) === 115) return "bytes";
		if (c0 === 117 && src.charCodeAt(o + 4) === 56) return "uint8";
	} else if (l === 6) {
		const c0 = src.charCodeAt(o);
		if (c0 === 115) return "string";
		if (c0 === 105 && src.charCodeAt(o + 3) === 50 && src.charCodeAt(o + 4) === 53 && src.charCodeAt(o + 5) === 54) return "int256";
		if (c0 === 117 && src.charCodeAt(o + 4) === 51 && src.charCodeAt(o + 5) === 50) return "uint32";
		if (c0 === 117 && src.charCodeAt(o + 4) === 54 && src.charCodeAt(o + 5) === 52) return "uint64";
		if (c0 === 117 && src.charCodeAt(o + 4) === 49 && src.charCodeAt(o + 5) === 54) return "uint16";
		if (c0 === 98 && src.charCodeAt(o + 5) === 52) return "bytes4";
	} else if (l === 3 && src.charCodeAt(o) === 105) {
		return "int";
	}
	return src.substring(o, o + l);
}

// ============================================================================
// NO-RANGE DECODER (default path: skips reading offsets, omits `range` field)
// ============================================================================

function readIdentNR() {
	const o = dv.getInt32(off, true);
	const l = dv.getInt32(off + 4, true);
	off += 8;
	if (o === -1) return null;
	let name;
	if (l === 1) {
		const c = src.charCodeAt(o);
		name = c < 128 ? CHAR1[c] : src.substring(o, o + 1);
	} else {
		name = src.substring(o, o + l);
	}
	return { type: "Identifier", name };
}

function readEnumValNR() {
	const o = dv.getInt32(off, true);
	const l = dv.getInt32(off + 4, true);
	off += 8;
	if (o === -1) return null;
	return { type: "EnumValue", name: src.substring(o, o + l) };
}

function readStrLitNR() {
	const o = dv.getInt32(off, true);
	const l = dv.getInt32(off + 4, true);
	off += 8;
	const str = src.substring(o, o + l);
	return { type: "StringLiteral", value: str, parts: [str], isUnicode: [false] };
}

function readTypeNR() {
	const kind = dv.getInt32(off, true);
	off += 12;
	switch (kind) {
		case ASTNodeType_BaseType: {
			const name = readBaseTypeName();
			const payable = dv.getInt32(off, true);
			off += 4;
			return {
				type: "ElementaryTypeName",
				name,
				stateMutability: payable === 0 ? null : "payable",
			};
		}
		case ASTNodeType_IdentifierPath: {
			const n = dv.getInt32(off, true);
			off += 4;
			let namePath;
			if (n === 1) {
				namePath = readStr();
			} else if (n === 2) {
				namePath = readStr() + "." + readStr();
			} else {
				namePath = "";
				for (let i = 0; i < n; i++) {
					if (i > 0) namePath += ".";
					namePath += readStr();
				}
			}
			return { type: "UserDefinedTypeName", namePath };
		}
		case ASTNodeType_ArrayType: {
			const baseTypeName = readTypeNR();
			const hasLen = dv.getInt32(off, true);
			off += 4;
			const length = hasLen === 1 ? readExprNR() : null;
			return { type: "ArrayTypeName", baseTypeName, length };
		}
		case ASTNodeType_MappingType: {
			const keyType = readTypeNR();
			const keyName = readIdentNR();
			const valueType = readTypeNR();
			const valueName = readIdentNR();
			return { type: "Mapping", keyType, keyName, valueType, valueName };
		}
		case ASTNodeType_FunctionType: {
			const parameterTypes = readParamsNR();
			const returnTypes = readParamsNR();
			const visibility = dv.getUint16(off, true);
			const stateMutability = dv.getUint16(off + 2, true);
			off += 4;
			return {
				type: "FunctionTypeName",
				parameterTypes,
				returnTypes,
				visibility: VISIBILITY[visibility],
				stateMutability: STATE_MUT[stateMutability],
			};
		}
		default:
			throw new Error(`Unknown/Unsupported type kind: ${kind}`);
	}
}

function readVarDeclNR() {
	off += 12; // kind + startOffset + endOffset
	const typeName = readTypeNR();
	const identifier = readIdentNR();
	const dataLocation = dv.getInt32(off, true);
	off += 4;
	return {
		type: "VariableDeclaration",
		typeName,
		name: identifier !== null ? identifier.name : null,
		identifier,
		storageLocation: STORAGE_LOC[dataLocation],
		isStateVar: false,
		isIndexed: dataLocation === 4,
		expression: null,
	};
}

function readVarDeclEventNR() {
	off += 12;
	const typeName = readTypeNR();
	const identifier = readIdentNR();
	const dataLocation = dv.getInt32(off, true);
	off += 4;
	return {
		type: "VariableDeclaration",
		typeName,
		name: identifier !== null ? identifier.name : null,
		identifier,
		isStateVar: false,
		isIndexed: dataLocation === 4,
		storageLocation: STORAGE_LOC[dataLocation],
		expression: null,
	};
}

function readVarDeclTupleNR() {
	off += 12;
	const typeName = readTypeNR();
	const identifier = readIdentNR();
	const dataLocation = dv.getInt32(off, true);
	off += 4;
	return {
		type: "VariableDeclaration",
		name: identifier.name,
		identifier,
		typeName,
		storageLocation: STORAGE_LOC[dataLocation],
		isStateVar: false,
		isIndexed: false,
		expression: null,
	};
}

function readParamsNR() {
	const n = dv.getInt32(off, true);
	off += 4;
	if (n === -1) return null;
	if (n === 0) return [];
	const params = new Array(n);
	for (let i = 0; i < n; i++) params[i] = readVarDeclNR();
	return params;
}

function readCallArgsOnlyNR() {
	const n = dv.getInt32(off, true);
	off += 4;
	if (n === -1) return null;
	let args;
	if (n === 0) {
		args = [];
	} else {
		args = new Array(n);
		for (let i = 0; i < n; i++) args[i] = readExprNR();
	}
	const identCount = dv.getInt32(off, true);
	off += 4 + identCount * 8;
	return args;
}

function readExprNR() {
	const kind = dv.getInt32(off, true);
	off += 12;
	switch (kind) {
		case ASTNodeType_LiteralExpression:
			return { type: "Identifier", name: readStr() };

		case ASTNodeType_NumberLitExpression: {
			const number = readStr();
			const subdenomination = readStr();
			return { type: "NumberLiteral", number, subdenomination };
		}

		case ASTNodeType_MemberAccessExpression: {
			const expression = readExprNR();
			const memberName = readStr();
			return { type: "MemberAccess", expression, memberName };
		}

		case ASTNodeType_FunctionCallExpression: {
			const expression = readExprNR();
			const argCount = dv.getInt32(off, true);
			off += 4;
			let args;
			let names;
			let identifiers;
			if (argCount === -1) {
				args = null;
				names = [];
				identifiers = null;
			} else {
				if (argCount === 0) {
					args = [];
				} else {
					args = new Array(argCount);
					for (let i = 0; i < argCount; i++) args[i] = readExprNR();
				}
				const idCount = dv.getInt32(off, true);
				off += 4;
				if (idCount === 0) {
					names = [];
					identifiers = [];
				} else {
					names = new Array(idCount);
					identifiers = new Array(idCount);
					for (let i = 0; i < idCount; i++) {
						const id = readIdentNR();
						identifiers[i] = id;
						names[i] = id.name;
					}
				}
			}
			return {
				type: "FunctionCall",
				expression,
				arguments: args,
				names,
				identifiers,
			};
		}

		case ASTNodeType_BinaryExpression: {
			const opId = dv.getInt32(off, true);
			off += 4;
			const left = readExprNR();
			const right = readExprNR();
			return { type: "BinaryOperation", operator: OP_STR[opId - 68], left, right };
		}

		case ASTNodeType_ArrayAccessExpression: {
			const base = readExprNR();
			const hasIdx = dv.getInt32(off, true);
			off += 4;
			const index = hasIdx === 1 ? readExprNR() : null;
			return { type: "IndexAccess", base, index };
		}

		case ASTNodeType_UnaryExpression:
		case ASTNodeType_UnaryExpressionPostfix: {
			const opId = dv.getInt32(off, true);
			off += 4;
			const subExpression = readExprNR();
			return {
				type: "UnaryOperation",
				operator: OP_STR[opId - 68],
				subExpression,
				isPrefix: kind !== ASTNodeType_UnaryExpressionPostfix,
			};
		}

		case ASTNodeType_BoolLitExpression: {
			const l = dv.getInt32(off + 4, true);
			off += 8;
			return { type: "BooleanLiteral", value: l === 4 };
		}

		case ASTNodeType_StringLitExpression: {
			const count = dv.getInt32(off, true);
			off += 4;
			if (count === 1) {
				const s = readStr();
				return { type: "StringLiteral", value: s, parts: [s], isUnicode: [false] };
			}
			const parts = new Array(count);
			const isUnicode = new Array(count);
			for (let i = 0; i < count; i++) {
				parts[i] = readStr();
				isUnicode[i] = false;
			}
			return { type: "StringLiteral", value: parts.join(""), parts, isUnicode };
		}

		case ASTNodeType_TupleExpression: {
			const n = dv.getInt32(off, true);
			off += 4;
			let components;
			if (n === 0) {
				components = [];
			} else {
				components = new Array(n);
				for (let i = 0; i < n; i++) {
					const has = dv.getUint16(off, true);
					off += 2;
					components[i] = has === 1 ? readExprNR() : null;
				}
			}
			return { type: "TupleExpression", components, isArray: false };
		}

		case ASTNodeType_BaseType:
		case ASTNodeType_IdentifierPath:
		case ASTNodeType_ArrayType:
			return readTypeNR();

		case ASTNodeType_TerneryExpression: {
			const condition = readExprNR();
			const trueExpression = readExprNR();
			const falseExpression = readExprNR();
			return { type: "Conditional", condition, trueExpression, falseExpression };
		}

		default:
			return readExprColdNR(kind);
	}
}

function readExprColdNR(kind) {
	switch (kind) {
		case ASTNodeType_HexStringLitExpression: {
			const count = dv.getInt32(off, true);
			off += 4;
			if (count === 1) {
				const s = readStr();
				return { type: "HexLiteral", value: s, parts: [s] };
			}
			const parts = new Array(count);
			for (let i = 0; i < count; i++) parts[i] = readStr();
			return { type: "HexLiteral", value: parts.join(""), parts };
		}
		case ASTNodeType_UnicodeStringLitExpression: {
			const count = dv.getInt32(off, true);
			off += 4;
			if (count === 1) {
				const s = readStr();
				return { type: "StringLiteral", value: s, parts: [s], isUnicode: [true] };
			}
			const parts = new Array(count);
			const isUnicode = new Array(count);
			for (let i = 0; i < count; i++) {
				parts[i] = readStr();
				isUnicode[i] = true;
			}
			return { type: "StringLiteral", value: parts.join(""), parts, isUnicode };
		}
		case ASTNodeType_NewExpression:
			return { type: "NewExpression", typeName: readTypeNR() };
		case ASTNodeType_InlineArrayExpression: {
			const n = dv.getInt32(off, true);
			off += 4;
			let components;
			if (n === 0) {
				components = [];
			} else {
				components = new Array(n);
				for (let i = 0; i < n; i++) components[i] = readExprNR();
			}
			return { type: "TupleExpression", components, isArray: true };
		}
		case ASTNodeType_ArraySliceExpression: {
			const base = readExprNR();
			const result = { type: "IndexRangeAccess", base };
			const hasStart = dv.getInt32(off, true);
			off += 4;
			if (hasStart === 1) result.indexStart = readExprNR();
			const hasEnd = dv.getInt32(off, true);
			off += 4;
			if (hasEnd === 1) result.indexEnd = readExprNR();
			return result;
		}
		case ASTNodeType_NamedParametersExpression: {
			const expression = readExprNR();
			off += 8; // nameValueList startOffset, endOffset
			const count = dv.getInt32(off, true);
			off += 4;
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
					const identifier = readIdentNR();
					names[i] = identifier.name;
					identifiers[i] = identifier;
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
	const kind = dv.getInt32(off, true);
	off += 12;
	switch (kind) {
		case ASTNodeType_YulMemberAccessExpression: {
			const count = dv.getInt32(off, true);
			off += 4;
			if (count === 1) {
				return { type: "Identifier", name: readStr() };
			}
			const expression = readIdentNR();
			const memberName = readIdentNR();
			if (count > 2) off += (count - 2) * 8;
			return { type: "AssemblyMemberAccess", expression, memberName };
		}
		case ASTNodeType_YulFunctionCallExpression: {
			const functionName = readStr();
			const n = dv.getInt32(off, true);
			off += 4;
			let args;
			if (n === 0) {
				args = [];
			} else {
				args = new Array(n);
				for (let i = 0; i < n; i++) args[i] = readYulExprNR();
			}
			return { type: "AssemblyCall", functionName, arguments: args };
		}
		case ASTNodeType_YulHexNumberLitExpression:
			return { type: "HexNumber", value: readStr() };
		case ASTNodeType_YulNumberLitExpression:
			return { type: "DecimalNumber", value: readStr() };
		case ASTNodeType_YulStringLitExpression: {
			const value = readStr();
			return { type: "StringLiteral", value, parts: [value], isUnicode: [false] };
		}
		case ASTNodeType_YulBoolLitExpression: {
			const l = dv.getInt32(off + 4, true);
			off += 8;
			return { type: "BooleanLiteral", value: l === 4 };
		}
		case ASTNodeType_YulHexStringLitExpression: {
			const value = readStr();
			return { type: "HexLiteral", value, parts: [value] };
		}
		default:
			throw new Error(`Unknown/Unsupported Yul expression type: ${kind}`);
	}
}

function readStmtNR() {
	const kind = dv.getInt32(off, true);
	off += 12;
	switch (kind) {
		case ASTNodeType_BlockStatement: {
			const n = dv.getInt32(off, true);
			off += 4;
			let statements;
			if (n === 0) {
				statements = [];
			} else {
				statements = new Array(n);
				for (let i = 0; i < n; i++) statements[i] = readStmtNR();
			}
			return { type: "Block", statements };
		}
		case ASTNodeType_ExpressionStatement: {
			const has = dv.getUint16(off, true);
			off += 2;
			return { type: "ExpressionStatement", expression: has === 1 ? readExprNR() : null };
		}
		case ASTNodeType_VariableDeclarationStatement: {
			const variable = readVarDeclNR();
			const noInit = dv.getInt32(off, true);
			off += 4;
			return {
				type: "VariableDeclarationStatement",
				variables: [variable],
				initialValue: noInit === 0 ? readExprNR() : null,
			};
		}
		case ASTNodeType_IfStatement: {
			const condition = readExprNR();
			const trueBody = readStmtNR();
			const hasFalse = dv.getInt32(off, true);
			off += 4;
			const falseBody = hasFalse !== 0 ? readStmtNR() : null;
			return { type: "IfStatement", condition, trueBody, falseBody };
		}
		case ASTNodeType_ReturnStatement: {
			const has = dv.getUint16(off, true);
			off += 2;
			return { type: "ReturnStatement", expression: has === 1 ? readExprNR() : null };
		}
		case ASTNodeType_YulBlockStatement: {
			const n = dv.getInt32(off, true);
			off += 4;
			let operations;
			if (n === 0) {
				operations = [];
			} else {
				operations = new Array(n);
				for (let i = 0; i < n; i++) operations[i] = readStmtNR();
			}
			return { type: "AssemblyBlock", operations };
		}
		case ASTNodeType_YulVariableAssignment: {
			const n = dv.getInt32(off, true);
			off += 4;
			const names = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) names[i] = readYulExprNR();
			const hasVal = dv.getUint16(off, true);
			off += 2;
			return {
				type: "AssemblyAssignment",
				names,
				expression: hasVal === 1 ? readYulExprNR() : null,
			};
		}
		case ASTNodeType_YulFunctionCallExpression: {
			const functionName = readStr();
			const n = dv.getInt32(off, true);
			off += 4;
			let args;
			if (n === 0) {
				args = [];
			} else {
				args = new Array(n);
				for (let i = 0; i < n; i++) args[i] = readYulExprNR();
			}
			return { type: "AssemblyCall", functionName, arguments: args };
		}
		case ASTNodeType_YulVariableDeclaration: {
			const n = dv.getInt32(off, true);
			off += 4;
			const names = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) names[i] = readIdentNR();
			const hasVal = dv.getUint16(off, true);
			off += 2;
			return {
				type: "AssemblyLocalDefinition",
				names,
				expression: hasVal === 1 ? readYulExprNR() : null,
			};
		}
		case ASTNodeType_YulIfStatement: {
			const condition = readYulExprNR();
			const body = readStmtNR();
			return { type: "AssemblyIf", condition, body };
		}
		case ASTNodeType_AssemblyStatement: {
			const isEVMAsm = dv.getUint16(off, true) === 1;
			const flagCount = dv.getUint16(off + 2, true);
			off += 4;
			let flags;
			if (flagCount === 0) {
				flags = [];
			} else {
				flags = new Array(flagCount);
				for (let i = 0; i < flagCount; i++) flags[i] = readStr();
			}
			const body = readStmtNR();
			return {
				type: "InlineAssemblyStatement",
				language: isEVMAsm ? "evmasm" : null,
				flags,
				body,
			};
		}
		case ASTNodeType_RevertStatement:
			return { type: "RevertStatement", revertCall: readExprNR() };
		case ASTNodeType_EmitStatement:
			return { type: "EmitStatement", eventCall: readExprNR() };
		case ASTNodeType_UncheckedBlockStatement:
			return { type: "UncheckedStatement", block: readStmtNR() };
		case ASTNodeType_ForStatement: {
			const hasInit = dv.getUint16(off, true) === 1;
			off += 2;
			const initExpression = hasInit ? readStmtNR() : null;
			const hasCond = dv.getUint16(off, true) === 1;
			off += 2;
			const conditionExpression = hasCond ? readExprNR() : null;
			const loopExpression = readStmtNR();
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
			return readStmtColdNR(kind);
	}
}

function readStmtColdNR(kind) {
	switch (kind) {
		case ASTNodeType_VariableDeclarationTupleStatement: {
			const n = dv.getInt32(off, true);
			off += 4;
			const variables = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) {
				const has = dv.getInt32(off, true);
				off += 4;
				variables[i] = has === 1 ? readVarDeclTupleNR() : null;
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
			const expression = readExprNR();
			const returnParameters = readParamsNR();
			const body = readStmtNR();
			const catchCount = dv.getInt32(off, true);
			off += 4;
			const catchClauses = catchCount === 0 ? [] : new Array(catchCount);
			for (let i = 0; i < catchCount; i++) {
				off += 12; // kind + start + end
				const identifier = readStr();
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
		case ASTNodeType_YulForStatement: {
			const pre = readStmtNR();
			const condition = readYulExprNR();
			const post = readStmtNR();
			const body = readStmtNR();
			return { type: "AssemblyFor", pre, condition, post, body };
		}
		case ASTNodeType_YulFunctionDefinition: {
			const name = readStr();
			const pCount = dv.getInt32(off, true);
			off += 4;
			const args = pCount === 0 ? [] : new Array(pCount);
			for (let i = 0; i < pCount; i++) args[i] = readIdentNR();
			const rCount = dv.getInt32(off, true);
			off += 4;
			const returnArguments = rCount === 0 ? [] : new Array(rCount);
			for (let i = 0; i < rCount; i++) returnArguments[i] = readIdentNR();
			const body = readStmtNR();
			return {
				type: "AssemblyFunctionDefinition",
				name,
				arguments: args,
				returnArguments,
				body,
			};
		}
		case ASTNodeType_YulSwitchStatement: {
			const expression = readYulExprNR();
			const count = dv.getInt32(off, true);
			off += 4;
			const cases = new Array(count);
			for (let i = 0; i < count; i++) {
				off += 12;
				const block = readStmtNR();
				const value = readYulExprNR();
				cases[i] = { type: "AssemblyCase", block, value, default: false };
			}
			const hasDefault = dv.getUint16(off, true) === 1;
			off += 2;
			if (hasDefault) {
				off += 12;
				cases.push({
					type: "AssemblyCase",
					block: readStmtNR(),
					value: null,
					default: true,
				});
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
	const kind = dv.getInt32(off, true);
	off += 12;
	switch (kind) {
		case ASTNodeType_FunctionDefinition:
		case ASTNodeType_FallbackFunction:
		case ASTNodeType_ReceiveFunction: {
			let name = readStr();
			if (name === null) name = "";
			const isFallback = kind === ASTNodeType_FallbackFunction || name === "";
			if (kind !== ASTNodeType_FunctionDefinition) name = null;
			const isReceiveEther = kind === ASTNodeType_ReceiveFunction;

			const parameters = readParamsNR();
			const visibility = dv.getUint16(off, true);
			const stateMutability = dv.getUint16(off + 2, true);
			const isVirtual = dv.getUint16(off + 4, true);
			const isOverride = dv.getUint16(off + 6, true);
			off += 8;
			let override = null;
			if (isOverride === 1) {
				const n = dv.getInt32(off, true);
				off += 4;
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeNR();
			}
			const returnParameters = readParamsNR();
			const modCount = dv.getInt32(off, true);
			off += 4;
			let modifiers;
			if (modCount === 0) {
				modifiers = [];
			} else {
				modifiers = new Array(modCount);
				for (let i = 0; i < modCount; i++) {
					off += 12;
					const mName = readTypeNR().namePath;
					const mArgs = readCallArgsOnlyNR();
					modifiers[i] = { type: "ModifierInvocation", name: mName, arguments: mArgs };
				}
			}
			const hasBody = dv.getInt32(off, true);
			off += 4;
			const body = hasBody !== 0 ? readStmtNR() : null;
			return {
				type: "FunctionDefinition",
				name,
				parameters,
				returnParameters,
				body,
				visibility: VISIBILITY[visibility],
				modifiers,
				override,
				isConstructor: false,
				isReceiveEther,
				isFallback,
				isVirtual: isVirtual === 1,
				stateMutability: STATE_MUT[stateMutability],
			};
		}

		case ASTNodeType_StateVariableDeclaration: {
			const identifier = readIdentNR();
			const typeName = readTypeNR();
			const visibility = dv.getUint16(off, true);
			const mutability = dv.getUint16(off + 2, true);
			const isOverride = dv.getUint16(off + 4, true);
			off += 6;
			let override = null;
			if (isOverride === 1) {
				const n = dv.getInt32(off, true);
				off += 4;
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeNR();
			}
			const hasExpr = dv.getInt32(off, true);
			off += 4;
			const expression = hasExpr === 1 ? readExprNR() : null;
			return {
				type: "StateVariableDeclaration",
				variables: [
					{
						type: "VariableDeclaration",
						typeName,
						name: identifier.name,
						identifier,
						expression,
						visibility: VAR_VISIBILITY[visibility],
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
			const name = readStr();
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
			const name = readStr();
			const isAnonymous = dv.getInt32(off, true) === 1;
			const paramCount = dv.getInt32(off + 4, true);
			off += 8;
			const parameters = paramCount === 0 ? [] : new Array(paramCount);
			for (let i = 0; i < paramCount; i++) parameters[i] = readVarDeclEventNR();
			return { type: "EventDefinition", name, parameters, isAnonymous };
		}

		case ASTNodeType_ContractDefinition:
		case ASTNodeType_LibraryDefinition:
		case ASTNodeType_InterfaceDefinition:
		case ASTNodeType_AbstractContractDefinition: {
			const name = readStr();
			const baseCount = dv.getInt32(off, true);
			off += 4;
			const baseContracts = baseCount === 0 ? [] : new Array(baseCount);
			for (let i = 0; i < baseCount; i++) baseContracts[i] = readASTNodeNR();
			const hasLayout = dv.getInt32(off, true);
			off += 4;
			const storageLayout = hasLayout !== 0 ? readExprNR() : undefined;
			const subCount = dv.getInt32(off, true);
			off += 4;
			const subNodes = subCount === 0 ? [] : new Array(subCount);
			for (let i = 0; i < subCount; i++) {
				const node = readASTNodeNR();
				if (node.type === "FunctionDefinition" && node.name === name) {
					node.isConstructor = true;
				}
				subNodes[i] = node;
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
			const name = readStr();
			const n = dv.getInt32(off, true);
			off += 4;
			const members = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) members[i] = readVarDeclNR();
			return { type: "StructDefinition", name, members };
		}

		case ASTNodeType_Error: {
			const name = readStr();
			const n = dv.getInt32(off, true);
			off += 4;
			const parameters = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) parameters[i] = readVarDeclNR();
			return { type: "CustomErrorDefinition", name, parameters };
		}

		default:
			return readASTNodeColdNR(kind);
	}
}

function readASTNodeColdNR(kind) {
	switch (kind) {
		case ASTNodeType_Pragma:
			return { type: "PragmaDirective", name: readStr(), value: readStr() };

		case ASTNodeType_Import: {
			const pathLiteral = readStrLitNR();
			const unitAliasIdentifier = readIdentNR();
			const n = dv.getInt32(off, true);
			off += 4;
			let symbolAliases = null;
			let symbolAliasesIdentifiers = null;
			if (n > 0) {
				symbolAliases = new Array(n);
				symbolAliasesIdentifiers = new Array(n);
				for (let i = 0; i < n; i++) {
					const sym = readIdentNR();
					const alias = readIdentNR();
					symbolAliases[i] = [sym !== null ? sym.name : null, alias !== null ? alias.name : null];
					symbolAliasesIdentifiers[i] = [sym, alias];
				}
			}
			return {
				type: "ImportDirective",
				path: pathLiteral.value,
				pathLiteral,
				unitAlias: unitAliasIdentifier !== null ? unitAliasIdentifier.name : null,
				unitAliasIdentifier,
				symbolAliases,
				symbolAliasesIdentifiers,
			};
		}

		case ASTNodeType_Using: {
			const count = dv.getInt32(off, true);
			off += 4;
			const idents = count === 0 ? [] : new Array(count);
			for (let i = 0; i < count; i++) idents[i] = readTypeNR().namePath;
			const opCount = dv.getInt32(off, true);
			off += 4;
			const operators = opCount === 0 ? [] : new Array(opCount);
			for (let i = 0; i < opCount; i++) {
				operators[i] = OP_STR[dv.getUint16(off, true) - 68];
				off += 2;
			}
			const hasForType = dv.getUint16(off, true);
			off += 2;
			const typeName = hasForType === 1 ? readTypeNR() : null;
			const isGlobal = dv.getUint16(off, true) === 1;
			const isLibrary = dv.getUint16(off + 2, true) === 1;
			off += 4;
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
			const name = readStr();
			const n = dv.getInt32(off, true);
			off += 4;
			const members = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) members[i] = readEnumValNR();
			return { type: "EnumDefinition", name, members };
		}

		case ASTNodeType_Typedef:
			return { type: "TypeDefinition", name: readStr(), definition: readTypeNR() };

		case ASTNodeType_ModifierDefinition: {
			const name = readStr();
			const parameters = readParamsNR();
			const isVirtual = dv.getUint16(off, true);
			const isOverride = dv.getUint16(off + 2, true);
			off += 4;
			let override = null;
			if (isOverride === 1) {
				const n = dv.getInt32(off, true);
				off += 4;
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeNR();
			}
			const hasBody = dv.getInt32(off, true);
			off += 4;
			const body = hasBody !== 0 ? readStmtNR() : null;
			return {
				type: "ModifierDefinition",
				name,
				parameters,
				body,
				isVirtual: isVirtual === 1,
				override,
			};
		}

		case ASTNodeType_ConstructorDefinition: {
			const parameters = readParamsNR();
			const visibility = dv.getUint16(off, true);
			const stateMutability = dv.getUint16(off + 2, true);
			const modCount = dv.getInt32(off + 4, true);
			off += 8;
			const modifiers = modCount === 0 ? [] : new Array(modCount);
			for (let i = 0; i < modCount; i++) {
				off += 12;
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
				visibility: VISIBILITY[visibility],
				modifiers,
				override: null,
				isConstructor: true,
				isReceiveEther: false,
				isFallback: false,
				isVirtual: false,
				stateMutability: STATE_MUT[stateMutability],
			};
		}

		case ASTNodeType_InheritanceSpecifier:
			return {
				type: "InheritanceSpecifier",
				baseName: readTypeNR(),
				arguments: readCallArgsOnlyNR(),
			};

		case ASTNodeType_SourceUnit:
			return readSourceUnitNR();

		default:
			throw new Error(`Unknown/Unsupported ASTNode kind: ${kind}`);
	}
}

function readSourceUnitNR() {
	const kind = dv.getInt32(off, true);
	off += 12;
	if (kind !== ASTNodeType_SourceUnit) {
		throw new Error("Invalid SourceUnit type");
	}
	const n = dv.getInt32(off, true);
	off += 4;
	const children = new Array(n);
	for (let i = 0; i < n; i++) children[i] = readASTNodeNR();
	return { type: "SourceUnit", children };
}

// ============================================================================
// WITH-RANGE DECODER (options.range === true: Smi ranges, allocation folding)
// ============================================================================

function readIdentR() {
	const o = dv.getInt32(off, true);
	const l = dv.getInt32(off + 4, true);
	off += 8;
	if (o === -1) return null;
	let name;
	if (l === 1) {
		const c = src.charCodeAt(o);
		name = c < 128 ? CHAR1[c] : src.substring(o, o + 1);
	} else {
		name = src.substring(o, o + l);
	}
	return { type: "Identifier", name, range: [o, o + l - 1] };
}

function readEnumValR() {
	const o = dv.getInt32(off, true);
	const l = dv.getInt32(off + 4, true);
	off += 8;
	if (o === -1) return null;
	return { type: "EnumValue", name: src.substring(o, o + l), range: [o, o + l - 1] };
}

function readStrLitR() {
	const o = dv.getInt32(off, true);
	const l = dv.getInt32(off + 4, true);
	off += 8;
	const str = src.substring(o, o + l);
	return {
		type: "StringLiteral",
		value: str,
		parts: [str],
		isUnicode: [false],
		range: [o - 1, o + l],
	};
}

function readTypeR() {
	const kind = dv.getInt32(off, true);
	const s = dv.getInt32(off + 4, true);
	const e = dv.getInt32(off + 8, true);
	off += 12;
	switch (kind) {
		case ASTNodeType_BaseType: {
			const name = readBaseTypeName();
			const payable = dv.getInt32(off, true);
			off += 4;
			return {
				type: "ElementaryTypeName",
				name,
				stateMutability: payable === 0 ? null : "payable",
				range: [s, e],
			};
		}
		case ASTNodeType_IdentifierPath: {
			const n = dv.getInt32(off, true);
			off += 4;
			let namePath;
			if (n === 1) {
				namePath = readStr();
			} else if (n === 2) {
				namePath = readStr() + "." + readStr();
			} else {
				namePath = "";
				for (let i = 0; i < n; i++) {
					if (i > 0) namePath += ".";
					namePath += readStr();
				}
			}
			return { type: "UserDefinedTypeName", namePath, range: [s, e] };
		}
		case ASTNodeType_ArrayType: {
			const baseTypeName = readTypeR();
			const hasLen = dv.getInt32(off, true);
			off += 4;
			const length = hasLen === 1 ? readExprR() : null;
			return { type: "ArrayTypeName", baseTypeName, length, range: [s, e] };
		}
		case ASTNodeType_MappingType: {
			const keyType = readTypeR();
			const keyName = readIdentR();
			const valueType = readTypeR();
			const valueName = readIdentR();
			return { type: "Mapping", keyType, keyName, valueType, valueName, range: [s, e] };
		}
		case ASTNodeType_FunctionType: {
			const parameterTypes = readParamsR();
			const returnTypes = readParamsR();
			const visibility = dv.getUint16(off, true);
			const stateMutability = dv.getUint16(off + 2, true);
			off += 4;
			return {
				type: "FunctionTypeName",
				parameterTypes,
				returnTypes,
				visibility: VISIBILITY[visibility],
				stateMutability: STATE_MUT[stateMutability],
				range: [s, e],
			};
		}
		default:
			throw new Error(`Unknown/Unsupported type kind: ${kind}`);
	}
}

function readVarDeclR() {
	const s = dv.getInt32(off + 4, true);
	const e = dv.getInt32(off + 8, true);
	off += 12;
	const typeName = readTypeR();
	const identifier = readIdentR();
	const dataLocation = dv.getInt32(off, true);
	off += 4;
	return {
		type: "VariableDeclaration",
		typeName,
		name: identifier !== null ? identifier.name : null,
		identifier,
		storageLocation: STORAGE_LOC[dataLocation],
		isStateVar: false,
		isIndexed: dataLocation === 4,
		expression: null,
		range: [s, e],
	};
}

function readVarDeclEventR() {
	const s = dv.getInt32(off + 4, true);
	const e = dv.getInt32(off + 8, true);
	off += 12;
	const typeName = readTypeR();
	const identifier = readIdentR();
	const dataLocation = dv.getInt32(off, true);
	off += 4;
	return {
		type: "VariableDeclaration",
		typeName,
		name: identifier !== null ? identifier.name : null,
		identifier,
		isStateVar: false,
		isIndexed: dataLocation === 4,
		storageLocation: STORAGE_LOC[dataLocation],
		expression: null,
		range: [s, e],
	};
}

function readVarDeclTupleR() {
	const s = dv.getInt32(off + 4, true);
	const e = dv.getInt32(off + 8, true);
	off += 12;
	const typeName = readTypeR();
	const identifier = readIdentR();
	const dataLocation = dv.getInt32(off, true);
	off += 4;
	return {
		type: "VariableDeclaration",
		name: identifier.name,
		identifier,
		typeName,
		storageLocation: STORAGE_LOC[dataLocation],
		isStateVar: false,
		isIndexed: false,
		expression: null,
		range: [s, e],
	};
}

function readParamsR() {
	const n = dv.getInt32(off, true);
	off += 4;
	if (n === -1) return null;
	if (n === 0) return [];
	const params = new Array(n);
	for (let i = 0; i < n; i++) params[i] = readVarDeclR();
	return params;
}

function readCallArgsOnlyR() {
	const n = dv.getInt32(off, true);
	off += 4;
	if (n === -1) return null;
	let args;
	if (n === 0) {
		args = [];
	} else {
		args = new Array(n);
		for (let i = 0; i < n; i++) args[i] = readExprR();
	}
	const identCount = dv.getInt32(off, true);
	off += 4 + identCount * 8;
	return args;
}

function readExprR() {
	const kind = dv.getInt32(off, true);
	const s = dv.getInt32(off + 4, true);
	const e = dv.getInt32(off + 8, true);
	off += 12;
	switch (kind) {
		case ASTNodeType_LiteralExpression:
			return { type: "Identifier", name: readStr(), range: [s, e] };

		case ASTNodeType_NumberLitExpression: {
			const number = readStr();
			const subdenomination = readStr();
			return { type: "NumberLiteral", number, subdenomination, range: [s, e] };
		}

		case ASTNodeType_MemberAccessExpression: {
			const expression = readExprR();
			const memberName = readStr();
			return { type: "MemberAccess", expression, memberName, range: [s, e] };
		}

		case ASTNodeType_FunctionCallExpression: {
			const expression = readExprR();
			const argCount = dv.getInt32(off, true);
			off += 4;
			let args;
			let names;
			let identifiers;
			if (argCount === -1) {
				args = null;
				names = [];
				identifiers = null;
			} else {
				if (argCount === 0) {
					args = [];
				} else {
					args = new Array(argCount);
					for (let i = 0; i < argCount; i++) args[i] = readExprR();
				}
				const idCount = dv.getInt32(off, true);
				off += 4;
				if (idCount === 0) {
					names = [];
					identifiers = [];
				} else {
					names = new Array(idCount);
					identifiers = new Array(idCount);
					for (let i = 0; i < idCount; i++) {
						const id = readIdentR();
						identifiers[i] = id;
						names[i] = id.name;
					}
				}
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

		case ASTNodeType_BinaryExpression: {
			const opId = dv.getInt32(off, true);
			off += 4;
			const left = readExprR();
			const right = readExprR();
			return {
				type: "BinaryOperation",
				operator: OP_STR[opId - 68],
				left,
				right,
				range: [s, e],
			};
		}

		case ASTNodeType_ArrayAccessExpression: {
			const base = readExprR();
			const hasIdx = dv.getInt32(off, true);
			off += 4;
			const index = hasIdx === 1 ? readExprR() : null;
			return { type: "IndexAccess", base, index, range: [s, e] };
		}

		case ASTNodeType_UnaryExpression:
		case ASTNodeType_UnaryExpressionPostfix: {
			const opId = dv.getInt32(off, true);
			off += 4;
			const subExpression = readExprR();
			return {
				type: "UnaryOperation",
				operator: OP_STR[opId - 68],
				subExpression,
				isPrefix: kind !== ASTNodeType_UnaryExpressionPostfix,
				range: [s, e],
			};
		}

		case ASTNodeType_BoolLitExpression: {
			const l = dv.getInt32(off + 4, true);
			off += 8;
			return { type: "BooleanLiteral", value: l === 4, range: [s, e] };
		}

		case ASTNodeType_StringLitExpression: {
			const count = dv.getInt32(off, true);
			off += 4;
			if (count === 1) {
				const str = readStr();
				return {
					type: "StringLiteral",
					value: str,
					parts: [str],
					isUnicode: [false],
					range: [s, e],
				};
			}
			const parts = new Array(count);
			const isUnicode = new Array(count);
			for (let i = 0; i < count; i++) {
				parts[i] = readStr();
				isUnicode[i] = false;
			}
			return { type: "StringLiteral", value: parts.join(""), parts, isUnicode, range: [s, e] };
		}

		case ASTNodeType_TupleExpression: {
			const n = dv.getInt32(off, true);
			off += 4;
			let components;
			if (n === 0) {
				components = [];
			} else {
				components = new Array(n);
				for (let i = 0; i < n; i++) {
					const has = dv.getUint16(off, true);
					off += 2;
					components[i] = has === 1 ? readExprR() : null;
				}
			}
			return { type: "TupleExpression", components, isArray: false, range: [s, e] };
		}

		case ASTNodeType_BaseType:
		case ASTNodeType_IdentifierPath:
		case ASTNodeType_ArrayType:
			return readTypeR();

		case ASTNodeType_TerneryExpression: {
			const condition = readExprR();
			const trueExpression = readExprR();
			const falseExpression = readExprR();
			return { type: "Conditional", condition, trueExpression, falseExpression, range: [s, e] };
		}

		default:
			return readExprColdR(kind, s, e);
	}
}

function readExprColdR(kind, s, e) {
	switch (kind) {
		case ASTNodeType_HexStringLitExpression: {
			const count = dv.getInt32(off, true);
			off += 4;
			if (count === 1) {
				const str = readStr();
				return { type: "HexLiteral", value: str, parts: [str], range: [s, e] };
			}
			const parts = new Array(count);
			for (let i = 0; i < count; i++) parts[i] = readStr();
			return { type: "HexLiteral", value: parts.join(""), parts, range: [s, e] };
		}
		case ASTNodeType_UnicodeStringLitExpression: {
			const count = dv.getInt32(off, true);
			off += 4;
			if (count === 1) {
				const str = readStr();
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
				parts[i] = readStr();
				isUnicode[i] = true;
			}
			return { type: "StringLiteral", value: parts.join(""), parts, isUnicode, range: [s, e] };
		}
		case ASTNodeType_NewExpression:
			return { type: "NewExpression", typeName: readTypeR(), range: [s, e] };
		case ASTNodeType_InlineArrayExpression: {
			const n = dv.getInt32(off, true);
			off += 4;
			let components;
			if (n === 0) {
				components = [];
			} else {
				components = new Array(n);
				for (let i = 0; i < n; i++) components[i] = readExprR();
			}
			return { type: "TupleExpression", components, isArray: true, range: [s, e] };
		}
		case ASTNodeType_ArraySliceExpression: {
			const base = readExprR();
			const result = { type: "IndexRangeAccess", base };
			const hasStart = dv.getInt32(off, true);
			off += 4;
			if (hasStart === 1) result.indexStart = readExprR();
			const hasEnd = dv.getInt32(off, true);
			off += 4;
			if (hasEnd === 1) result.indexEnd = readExprR();
			result.range = [s, e];
			return result;
		}
		case ASTNodeType_NamedParametersExpression: {
			const expression = readExprR();
			const listStart = dv.getInt32(off, true);
			const listEnd = dv.getInt32(off + 4, true);
			const count = dv.getInt32(off + 8, true);
			off += 12;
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
					const identifier = readIdentR();
					names[i] = identifier.name;
					identifiers[i] = identifier;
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
	const kind = dv.getInt32(off, true);
	const s = dv.getInt32(off + 4, true);
	const e = dv.getInt32(off + 8, true);
	off += 12;
	switch (kind) {
		case ASTNodeType_YulMemberAccessExpression: {
			const count = dv.getInt32(off, true);
			off += 4;
			if (count === 1) {
				return { type: "Identifier", name: readStr(), range: [s, e] };
			}
			const expression = readIdentR();
			const memberName = readIdentR();
			if (count > 2) off += (count - 2) * 8;
			return { type: "AssemblyMemberAccess", expression, memberName, range: [s, e] };
		}
		case ASTNodeType_YulFunctionCallExpression: {
			const functionName = readStr();
			const n = dv.getInt32(off, true);
			off += 4;
			let args;
			if (n === 0) {
				args = [];
			} else {
				args = new Array(n);
				for (let i = 0; i < n; i++) args[i] = readYulExprR();
			}
			return { type: "AssemblyCall", functionName, arguments: args, range: [s, e] };
		}
		case ASTNodeType_YulHexNumberLitExpression:
			return { type: "HexNumber", value: readStr(), range: [s, e] };
		case ASTNodeType_YulNumberLitExpression:
			return { type: "DecimalNumber", value: readStr(), range: [s, e] };
		case ASTNodeType_YulStringLitExpression: {
			const value = readStr();
			return { type: "StringLiteral", value, parts: [value], isUnicode: [false], range: [s, e] };
		}
		case ASTNodeType_YulBoolLitExpression: {
			const l = dv.getInt32(off + 4, true);
			off += 8;
			return { type: "BooleanLiteral", value: l === 4, range: [s, e] };
		}
		case ASTNodeType_YulHexStringLitExpression: {
			const value = readStr();
			return { type: "HexLiteral", value, parts: [value], range: [s, e] };
		}
		default:
			throw new Error(`Unknown/Unsupported Yul expression type: ${kind}`);
	}
}

function readStmtR() {
	const kind = dv.getInt32(off, true);
	const s = dv.getInt32(off + 4, true);
	const e = dv.getInt32(off + 8, true);
	off += 12;
	switch (kind) {
		case ASTNodeType_BlockStatement: {
			const n = dv.getInt32(off, true);
			off += 4;
			let statements;
			if (n === 0) {
				statements = [];
			} else {
				statements = new Array(n);
				for (let i = 0; i < n; i++) statements[i] = readStmtR();
			}
			return { type: "Block", statements, range: [s, e] };
		}
		case ASTNodeType_ExpressionStatement: {
			const has = dv.getUint16(off, true);
			off += 2;
			return {
				type: "ExpressionStatement",
				expression: has === 1 ? readExprR() : null,
				range: [s, e],
			};
		}
		case ASTNodeType_VariableDeclarationStatement: {
			const variable = readVarDeclR();
			const noInit = dv.getInt32(off, true);
			off += 4;
			return {
				type: "VariableDeclarationStatement",
				variables: [variable],
				initialValue: noInit === 0 ? readExprR() : null,
				range: [s, e],
			};
		}
		case ASTNodeType_IfStatement: {
			const condition = readExprR();
			const trueBody = readStmtR();
			const hasFalse = dv.getInt32(off, true);
			off += 4;
			const falseBody = hasFalse !== 0 ? readStmtR() : null;
			return { type: "IfStatement", condition, trueBody, falseBody, range: [s, e] };
		}
		case ASTNodeType_ReturnStatement: {
			const has = dv.getUint16(off, true);
			off += 2;
			return {
				type: "ReturnStatement",
				expression: has === 1 ? readExprR() : null,
				range: [s, e],
			};
		}
		case ASTNodeType_YulBlockStatement: {
			const n = dv.getInt32(off, true);
			off += 4;
			let operations;
			if (n === 0) {
				operations = [];
			} else {
				operations = new Array(n);
				for (let i = 0; i < n; i++) operations[i] = readStmtR();
			}
			return { type: "AssemblyBlock", operations, range: [s, e] };
		}
		case ASTNodeType_YulVariableAssignment: {
			const n = dv.getInt32(off, true);
			off += 4;
			const names = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) names[i] = readYulExprR();
			const hasVal = dv.getUint16(off, true);
			off += 2;
			return {
				type: "AssemblyAssignment",
				names,
				expression: hasVal === 1 ? readYulExprR() : null,
				range: [s, e],
			};
		}
		case ASTNodeType_YulFunctionCallExpression: {
			const functionName = readStr();
			const n = dv.getInt32(off, true);
			off += 4;
			let args;
			if (n === 0) {
				args = [];
			} else {
				args = new Array(n);
				for (let i = 0; i < n; i++) args[i] = readYulExprR();
			}
			return { type: "AssemblyCall", functionName, arguments: args, range: [s, e] };
		}
		case ASTNodeType_YulVariableDeclaration: {
			const n = dv.getInt32(off, true);
			off += 4;
			const names = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) names[i] = readIdentR();
			const hasVal = dv.getUint16(off, true);
			off += 2;
			return {
				type: "AssemblyLocalDefinition",
				names,
				expression: hasVal === 1 ? readYulExprR() : null,
				range: [s, e],
			};
		}
		case ASTNodeType_YulIfStatement: {
			const condition = readYulExprR();
			const body = readStmtR();
			return { type: "AssemblyIf", condition, body, range: [s, e] };
		}
		case ASTNodeType_AssemblyStatement: {
			const isEVMAsm = dv.getUint16(off, true) === 1;
			const flagCount = dv.getUint16(off + 2, true);
			off += 4;
			let flags;
			if (flagCount === 0) {
				flags = [];
			} else {
				flags = new Array(flagCount);
				for (let i = 0; i < flagCount; i++) flags[i] = readStr();
			}
			const body = readStmtR();
			return {
				type: "InlineAssemblyStatement",
				language: isEVMAsm ? "evmasm" : null,
				flags,
				body,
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
			const hasInit = dv.getUint16(off, true) === 1;
			off += 2;
			const initExpression = hasInit ? readStmtR() : null;
			const hasCond = dv.getUint16(off, true) === 1;
			off += 2;
			const conditionExpression = hasCond ? readExprR() : null;
			// loopExpression is always a virtual ExpressionStatement whose range is undefined
			off += 12;
			const hasLoopExpr = dv.getUint16(off, true) === 1;
			off += 2;
			const loopExpression = {
				type: "ExpressionStatement",
				expression: hasLoopExpr ? readExprR() : null,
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
			return readStmtColdR(kind, s, e);
	}
}

function readStmtColdR(kind, s, e) {
	switch (kind) {
		case ASTNodeType_VariableDeclarationTupleStatement: {
			const n = dv.getInt32(off, true);
			off += 4;
			const variables = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) {
				const has = dv.getInt32(off, true);
				off += 4;
				variables[i] = has === 1 ? readVarDeclTupleR() : null;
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
			const expression = readExprR();
			const returnParameters = readParamsR();
			const body = readStmtR();
			const catchCount = dv.getInt32(off, true);
			off += 4;
			const catchClauses = catchCount === 0 ? [] : new Array(catchCount);
			for (let i = 0; i < catchCount; i++) {
				const cs = dv.getInt32(off + 4, true);
				const ce = dv.getInt32(off + 8, true);
				off += 12;
				const identifier = readStr();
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
		case ASTNodeType_YulForStatement: {
			const pre = readStmtR();
			const condition = readYulExprR();
			const post = readStmtR();
			const body = readStmtR();
			return { type: "AssemblyFor", pre, condition, post, body, range: [s, e] };
		}
		case ASTNodeType_YulFunctionDefinition: {
			const name = readStr();
			const pCount = dv.getInt32(off, true);
			off += 4;
			const args = pCount === 0 ? [] : new Array(pCount);
			for (let i = 0; i < pCount; i++) args[i] = readIdentR();
			const rCount = dv.getInt32(off, true);
			off += 4;
			const returnArguments = rCount === 0 ? [] : new Array(rCount);
			for (let i = 0; i < rCount; i++) returnArguments[i] = readIdentR();
			const body = readStmtR();
			return {
				type: "AssemblyFunctionDefinition",
				name,
				arguments: args,
				returnArguments,
				body,
				range: [s, e],
			};
		}
		case ASTNodeType_YulSwitchStatement: {
			const expression = readYulExprR();
			const count = dv.getInt32(off, true);
			off += 4;
			const cases = new Array(count);
			for (let i = 0; i < count; i++) {
				const cs = dv.getInt32(off + 4, true);
				const ce = dv.getInt32(off + 8, true);
				off += 12;
				const block = readStmtR();
				const value = readYulExprR();
				cases[i] = { type: "AssemblyCase", block, value, default: false, range: [cs, ce] };
			}
			const hasDefault = dv.getUint16(off, true) === 1;
			off += 2;
			if (hasDefault) {
				const ds = dv.getInt32(off + 4, true);
				const de = dv.getInt32(off + 8, true);
				off += 12;
				cases.push({
					type: "AssemblyCase",
					block: readStmtR(),
					value: null,
					default: true,
					range: [ds, de],
				});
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
	const kind = dv.getInt32(off, true);
	const s = dv.getInt32(off + 4, true);
	const e = dv.getInt32(off + 8, true);
	off += 12;
	switch (kind) {
		case ASTNodeType_FunctionDefinition:
		case ASTNodeType_FallbackFunction:
		case ASTNodeType_ReceiveFunction: {
			let name = readStr();
			if (name === null) name = "";
			const isFallback = kind === ASTNodeType_FallbackFunction || name === "";
			if (kind !== ASTNodeType_FunctionDefinition) name = null;
			const isReceiveEther = kind === ASTNodeType_ReceiveFunction;

			const parameters = readParamsR();
			const visibility = dv.getUint16(off, true);
			const stateMutability = dv.getUint16(off + 2, true);
			const isVirtual = dv.getUint16(off + 4, true);
			const isOverride = dv.getUint16(off + 6, true);
			off += 8;
			let override = null;
			if (isOverride === 1) {
				const n = dv.getInt32(off, true);
				off += 4;
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeR();
			}
			const returnParameters = readParamsR();
			const modCount = dv.getInt32(off, true);
			off += 4;
			let modifiers;
			if (modCount === 0) {
				modifiers = [];
			} else {
				modifiers = new Array(modCount);
				for (let i = 0; i < modCount; i++) {
					const ms = dv.getInt32(off + 4, true);
					const me = dv.getInt32(off + 8, true);
					off += 12;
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
			const hasBody = dv.getInt32(off, true);
			off += 4;
			const body = hasBody !== 0 ? readStmtR() : null;
			return {
				type: "FunctionDefinition",
				name,
				parameters,
				returnParameters,
				body,
				visibility: VISIBILITY[visibility],
				modifiers,
				override,
				isConstructor: false,
				isReceiveEther,
				isFallback,
				isVirtual: isVirtual === 1,
				stateMutability: STATE_MUT[stateMutability],
				range: [s, e],
			};
		}

		case ASTNodeType_StateVariableDeclaration: {
			const identifier = readIdentR();
			const typeName = readTypeR();
			const visibility = dv.getUint16(off, true);
			const mutability = dv.getUint16(off + 2, true);
			const isOverride = dv.getUint16(off + 4, true);
			off += 6;
			let override = null;
			if (isOverride === 1) {
				const n = dv.getInt32(off, true);
				off += 4;
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeR();
			}
			const hasExpr = dv.getInt32(off, true);
			off += 4;
			const expression = hasExpr === 1 ? readExprR() : null;
			return {
				type: "StateVariableDeclaration",
				variables: [
					{
						type: "VariableDeclaration",
						typeName,
						name: identifier.name,
						identifier,
						expression,
						visibility: VAR_VISIBILITY[visibility],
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
			const name = readStr();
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
			const name = readStr();
			const isAnonymous = dv.getInt32(off, true) === 1;
			const paramCount = dv.getInt32(off + 4, true);
			off += 8;
			const parameters = paramCount === 0 ? [] : new Array(paramCount);
			for (let i = 0; i < paramCount; i++) parameters[i] = readVarDeclEventR();
			return { type: "EventDefinition", name, parameters, isAnonymous, range: [s, e] };
		}

		case ASTNodeType_ContractDefinition:
		case ASTNodeType_LibraryDefinition:
		case ASTNodeType_InterfaceDefinition:
		case ASTNodeType_AbstractContractDefinition: {
			const name = readStr();
			const baseCount = dv.getInt32(off, true);
			off += 4;
			const baseContracts = baseCount === 0 ? [] : new Array(baseCount);
			for (let i = 0; i < baseCount; i++) baseContracts[i] = readASTNodeR();
			const hasLayout = dv.getInt32(off, true);
			off += 4;
			const storageLayout = hasLayout !== 0 ? readExprR() : undefined;
			const subCount = dv.getInt32(off, true);
			off += 4;
			const subNodes = subCount === 0 ? [] : new Array(subCount);
			for (let i = 0; i < subCount; i++) {
				const node = readASTNodeR();
				if (node.type === "FunctionDefinition" && node.name === name) {
					node.isConstructor = true;
				}
				subNodes[i] = node;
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
			const name = readStr();
			const n = dv.getInt32(off, true);
			off += 4;
			const members = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) members[i] = readVarDeclR();
			return { type: "StructDefinition", name, members, range: [s, e] };
		}

		case ASTNodeType_Error: {
			const name = readStr();
			const n = dv.getInt32(off, true);
			off += 4;
			const parameters = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) parameters[i] = readVarDeclR();
			return { type: "CustomErrorDefinition", name, parameters, range: [s, e] };
		}

		default:
			return readASTNodeColdR(kind, s, e);
	}
}

function readASTNodeColdR(kind, s, e) {
	switch (kind) {
		case ASTNodeType_Pragma:
			return { type: "PragmaDirective", name: readStr(), value: readStr(), range: [s, e] };

		case ASTNodeType_Import: {
			const pathLiteral = readStrLitR();
			const unitAliasIdentifier = readIdentR();
			const n = dv.getInt32(off, true);
			off += 4;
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
				path: pathLiteral.value,
				pathLiteral,
				unitAlias: unitAliasIdentifier !== null ? unitAliasIdentifier.name : null,
				unitAliasIdentifier,
				symbolAliases,
				symbolAliasesIdentifiers,
				range: [s, e],
			};
		}

		case ASTNodeType_Using: {
			const count = dv.getInt32(off, true);
			off += 4;
			const idents = count === 0 ? [] : new Array(count);
			for (let i = 0; i < count; i++) idents[i] = readTypeR().namePath;
			const opCount = dv.getInt32(off, true);
			off += 4;
			const operators = opCount === 0 ? [] : new Array(opCount);
			for (let i = 0; i < opCount; i++) {
				operators[i] = OP_STR[dv.getUint16(off, true) - 68];
				off += 2;
			}
			const hasForType = dv.getUint16(off, true);
			off += 2;
			const typeName = hasForType === 1 ? readTypeR() : null;
			const isGlobal = dv.getUint16(off, true) === 1;
			const isLibrary = dv.getUint16(off + 2, true) === 1;
			off += 4;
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
			const name = readStr();
			const n = dv.getInt32(off, true);
			off += 4;
			const members = n === 0 ? [] : new Array(n);
			for (let i = 0; i < n; i++) members[i] = readEnumValR();
			return { type: "EnumDefinition", name, members, range: [s, e] };
		}

		case ASTNodeType_Typedef:
			return { type: "TypeDefinition", name: readStr(), definition: readTypeR(), range: [s, e] };

		case ASTNodeType_ModifierDefinition: {
			const name = readStr();
			const parameters = readParamsR();
			const isVirtual = dv.getUint16(off, true);
			const isOverride = dv.getUint16(off + 2, true);
			off += 4;
			let override = null;
			if (isOverride === 1) {
				const n = dv.getInt32(off, true);
				off += 4;
				override = n === 0 ? [] : new Array(n);
				for (let i = 0; i < n; i++) override[i] = readTypeR();
			}
			const hasBody = dv.getInt32(off, true);
			off += 4;
			const body = hasBody !== 0 ? readStmtR() : null;
			return {
				type: "ModifierDefinition",
				name,
				parameters,
				body,
				isVirtual: isVirtual === 1,
				override,
				range: [s, e],
			};
		}

		case ASTNodeType_ConstructorDefinition: {
			const parameters = readParamsR();
			const visibility = dv.getUint16(off, true);
			const stateMutability = dv.getUint16(off + 2, true);
			const modCount = dv.getInt32(off + 4, true);
			off += 8;
			const modifiers = modCount === 0 ? [] : new Array(modCount);
			for (let i = 0; i < modCount; i++) {
				const ms = dv.getInt32(off + 4, true);
				const me = dv.getInt32(off + 8, true);
				off += 12;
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
				visibility: VISIBILITY[visibility],
				modifiers,
				override: null,
				isConstructor: true,
				isReceiveEther: false,
				isFallback: false,
				isVirtual: false,
				stateMutability: STATE_MUT[stateMutability],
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

		case ASTNodeType_SourceUnit: {
			const inner = readSourceUnitR();
			inner.range = [s, e];
			return inner;
		}

		default:
			throw new Error(`Unknown/Unsupported ASTNode kind: ${kind}`);
	}
}

function readSourceUnitR() {
	const kind = dv.getInt32(off, true);
	const s = dv.getInt32(off + 4, true);
	const e = dv.getInt32(off + 8, true);
	off += 12;
	if (kind !== ASTNodeType_SourceUnit) {
		throw new Error("Invalid SourceUnit type");
	}
	const n = dv.getInt32(off, true);
	off += 4;
	const children = new Array(n);
	for (let i = 0; i < n; i++) children[i] = readASTNodeR();
	return { type: "SourceUnit", children, range: [s, e] };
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

	constructor(inputString, dataView, options) {
		this.inputString = inputString;
		this.dataView = dataView;
		this.offset = 0;
		this.includeByteRange = options && options.range === true;
	}

	popSourceUnit() {
		src = this.inputString;
		dv = this.dataView;
		off = this.offset;
		try {
			return this.includeByteRange ? readSourceUnitR() : readSourceUnitNR();
		} finally {
			this.offset = off;
			src = "";
			dv = null;
		}
	}
}

module.exports = Deserializer;
