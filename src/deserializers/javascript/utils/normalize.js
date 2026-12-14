function modifyReverts(code) {
	let modifiedCode = "";
	let index = 0;

	while (index < code.length) {
		if (code.substring(index).startsWith("assembly {")) {
			const assemblyBlockEnd = findMatchingBracketEnd(
				code,
				index + "assembly {".length - 1,
			);
			// Append the whole assembly block without modification
			modifiedCode += code.substring(index, assemblyBlockEnd + 1);
			index = assemblyBlockEnd + 1;
			continue;
		}

		if (code.substring(index).startsWith(" revert(")) {
			const revertArgsStart = index + " revert(".length;
			const revertArgsEnd = findMatchingBracketEnd(code, revertArgsStart - 1);
			const revertArgs = code.substring(revertArgsStart, revertArgsEnd);

			modifiedCode += `revert MyError(${revertArgs})`;
			index = revertArgsEnd + 1;
			continue;
		}

		modifiedCode += code[index];
		index++;
	}

	return modifiedCode;
}

function findMatchingBracketEnd(code, startIndex) {
	let stack = [code[startIndex]];
	let index = startIndex + 1;

	while (stack.length > 0 && index < code.length) {
		if (code[index] === "{" || code[index] === "(") {
			stack.push(code[index]);
		} else if (
			(code[index] === "}" && stack[stack.length - 1] === "{") ||
			(code[index] === ")" && stack[stack.length - 1] === "(")
		) {
			stack.pop();
		}
		index++;
	}

	return index - 1;
}

module.exports = { modifyReverts };
