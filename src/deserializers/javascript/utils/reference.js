const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const parser = require("@solidity-parser/parser");
const { version } = require("@solidity-parser/parser/package.json");

function loadCache(file) {
	try {
		const entries = JSON.parse(fs.readFileSync(file, "utf8"));
		if (entries && typeof entries === "object" && !Array.isArray(entries)) {
			return entries;
		}
	} catch (error) {
		if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
	}
	return {};
}

function referenceCache(file, parse = parser.parse) {
	const entries = file ? loadCache(file) : {};
	let dirty = false;
	let hits = 0;

	return {
		get hits() {
			return hits;
		},
		expected(source, options) {
			const key = createHash("sha256")
				.update(JSON.stringify([version, options, source]))
				.digest("hex");
			const cached = entries[key];
			if (file && (typeof cached?.ast === "string" || typeof cached?.error === "string")) {
				hits++;
				return cached;
			}

			let result;
			try {
				result = { ast: JSON.stringify(parse(source, options)) };
			} catch (error) {
				// Syntax rejections are deterministic. Retry unexpected exceptions.
				if (!(error instanceof parser.ParserError)) throw error;
				result = { error: error.message };
			}
			if (file) {
				entries[key] = result;
				dirty = true;
			}
			return result;
		},
		save() {
			if (!dirty) return;
			fs.mkdirSync(path.dirname(file), { recursive: true });
			const temp = file + "." + process.pid;
			fs.writeFileSync(temp, JSON.stringify(entries));
			fs.renameSync(temp, file);
			dirty = false;
		},
	};
}

module.exports = { referenceCache };
