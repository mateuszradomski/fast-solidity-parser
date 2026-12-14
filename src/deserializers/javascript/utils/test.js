const fs = require("node:fs");
const path = require("node:path");
const { parse } = require("../wasmParse");
const { referenceCache } = require("./reference");
const { modifyReverts } = require("./normalize");

function* solidityFiles(directory) {
	for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
		const file = path.join(directory, entry.name);
		if (entry.isDirectory()) yield* solidityFiles(file);
		// This fixture takes prohibitively long in the reference parser.
		else if (entry.isFile() && file.endsWith(".sol") && entry.name !== "max_depth_reached_4.sol") {
			yield file;
		}
	}
}

function fixtures(mode, target) {
	switch (mode) {
		case "all":
			return [...solidityFiles(target)].sort();
		case "list":
			return fs.readFileSync(target, "utf8").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
		case "single":
			return [target];
	}
}

function inputFor(mode, file) {
	const source = fs.readFileSync(file, "utf8");
	if (mode === "all") return source;

	// Preserve the targeted runs' workarounds for ANTLR's handling of raw
	// reverts and unnamed payable addresses.
	const input = modifyReverts(source);
	return mode === "list" ? input.replace(/address payable\)/g, "address payable asdf)") : input;
}

function main([mode, target, ...flags]) {
	if (!["all", "list", "single"].includes(mode) || !target ||
		flags.some(flag => !["--no-cache", "--strict", "--verbose"].includes(flag))) {
		throw new Error("Usage: node utils/test.js <all|list|single> <path> [--no-cache] [--strict] [--verbose]");
	}

	const files = fixtures(mode, target);
	if (!files.length) throw new Error(`No fixtures found in ${target}`);
	const options = mode === "all" ? {} : { range: true };
	const cacheFile = path.join(__dirname, "../.cache/reference.json");
	const cache = referenceCache(flags.includes("--no-cache") ? null : cacheFile);
	const failures = [];
	let mismatches = 0;
	let referenceErrors = 0;
	let localErrors = 0;

	for (const file of files) {
		const input = inputFor(mode, file);
		let expected, actual;
		try {
			const result = cache.expected(input, options);
			if (result.error !== undefined) throw new Error(result.error);
			expected = result.ast;
		} catch (error) {
			referenceErrors++;
			failures.push(`[reference] ${file} ${error.message}`);
			continue;
		}
		try {
			actual = JSON.stringify(parse(input, options));
		} catch (error) {
			localErrors++;
			failures.push(`[local] ${file} ${error.message}`);
			continue;
		}

		if (actual !== expected) {
			mismatches++;
			failures.push(`[mismatch] ${file}`);
		}
		if (mode === "single") {
			fs.writeFileSync("antlrAST.json", JSON.stringify(JSON.parse(expected), null, 2));
			fs.writeFileSync("myAST.json", JSON.stringify(JSON.parse(actual), null, 2));
		}
	}
	cache.save();

	const verbose = flags.includes("--verbose") || mode !== "all";
	for (const failure of verbose ? failures : failures.slice(0, 5)) console.error(failure);
	if (!verbose && failures.length > 5) console.error("Use --verbose to see all failures.");
	console.log(`${files.length - failures.length}/${files.length} passed, ${mismatches} mismatches, ${referenceErrors} reference errors, ${localErrors} local errors, ${cache.hits} cache hits`);
	if (failures.length && (mode !== "all" || flags.includes("--strict"))) process.exitCode = 1;
}

try {
	main(process.argv.slice(2));
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
}
