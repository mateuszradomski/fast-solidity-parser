/**
 * Measures every benchmark case once and prints the results as JSON.
 *
 * index.js runs this file in a fresh process per round, because V8's tiering
 * and pretenuring decisions differ from process to process and that is the
 * largest source of noise. Not meant to be run by hand.
 *
 * Usage: node measure.js fast|reference
 */

const fs = require("fs");
const path = require("path");
const assert = require("assert");

const FIXTURE_FILE_NAMES = ["8kb.sol", "20kb.sol", "103kb.sol", "1249kb.sol"];

const OPTION_SETS = [
	{ label: "default", options: {} },
	{ label: "range", options: { range: true } },
];

// Time, not iteration count, bounds every case so that the total runtime is
// the same no matter how fast the parser is.
const FAST_WARMUP_MS = 80;
const FAST_SAMPLE_MS = 120;

// The reference parser needs ~3s for one pass over the largest fixture, so it
// is only warmed up on the smallest one; after that the fixtures run smallest
// first and warm each other.
const REFERENCE_WARMUP_MS = 500;
const REFERENCE_SAMPLE_MS = 500;

// Strict mode rejects 1249kb.sol, which names an event parameter `supports`.
const REFERENCE_OPTIONS = { tolerant: true };

function main() {
	const parserName = process.argv[2];
	const fixtures = FIXTURE_FILE_NAMES.map(readFixture);

	let results;
	if (parserName === "fast") {
		results = measureFastCases(fixtures);
	} else {
		assert.strictEqual(parserName, "reference");
		results = measureReferenceCases(fixtures);
	}

	process.stdout.write(JSON.stringify(results));
}

function readFixture(fileName) {
	const source = fs.readFileSync(path.join(__dirname, fileName), "utf-8");
	const sourceBytes = Buffer.byteLength(source, "utf-8");
	assert(sourceBytes > 0);

	return { fileName, source, sourceBytes };
}

function measureFastCases(fixtures) {
	const { runEngine, deserialize } = require("../../wasmParse");
	const results = [];

	for (const fixture of fixtures) {
		for (const { label, options } of OPTION_SETS) {
			const ast = deserialize(fixture.source, runEngine(fixture.source, options));
			assert.strictEqual(ast.type, "SourceUnit");
			assert(ast.children.length > 0);
			assert.strictEqual(ast.range !== undefined, options.range === true);

			sampleFast(runEngine, deserialize, fixture.source, options, FAST_WARMUP_MS);
			const sample = sampleFast(runEngine, deserialize, fixture.source, options, FAST_SAMPLE_MS);

			results.push({
				fileName: fixture.fileName,
				sourceBytes: fixture.sourceBytes,
				optionsLabel: label,
				...sample,
			});
		}
	}

	return results;
}

// Both halves are timed inside one loop so that they add up to exactly the
// time a real parse() call takes, garbage collection included.
function sampleFast(runEngine, deserialize, source, options, durationMs) {
	let engineMs = 0;
	let deserializeMs = 0;
	let iterationCount = 0;

	const startMs = performance.now();
	let nowMs = startMs;
	while (nowMs - startMs < durationMs) {
		const engineStartMs = nowMs;
		const serializedWords = runEngine(source, options);
		const deserializeStartMs = performance.now();
		deserialize(source, serializedWords);
		nowMs = performance.now();

		engineMs += deserializeStartMs - engineStartMs;
		deserializeMs += nowMs - deserializeStartMs;
		iterationCount += 1;
	}

	assert(iterationCount > 0);
	assert(engineMs > 0);
	assert(deserializeMs > 0);
	return { engineMs, deserializeMs, iterationCount };
}

function measureReferenceCases(fixtures) {
	const referenceParser = require("@solidity-parser/parser");
	const results = [];

	sampleReference(referenceParser, fixtures[0].source, REFERENCE_WARMUP_MS);
	for (const fixture of fixtures) {
		const sample = sampleReference(referenceParser, fixture.source, REFERENCE_SAMPLE_MS);
		results.push({
			fileName: fixture.fileName,
			sourceBytes: fixture.sourceBytes,
			...sample,
		});
	}

	return results;
}

function sampleReference(referenceParser, source, durationMs) {
	let iterationCount = 0;

	const startMs = performance.now();
	let nowMs = startMs;
	while (nowMs - startMs < durationMs) {
		const ast = referenceParser.parse(source, REFERENCE_OPTIONS);
		nowMs = performance.now();

		assert.strictEqual(ast.type, "SourceUnit");
		iterationCount += 1;
	}

	assert(iterationCount > 0);
	return { parseMs: nowMs - startMs, iterationCount };
}

main();
