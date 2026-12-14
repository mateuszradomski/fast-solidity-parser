const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const parser = require("@solidity-parser/parser");
const { referenceCache } = require("./reference");

function cachePath(t) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "solidity-reference-"));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	return path.join(dir, "cache.json");
}

test("reuses results across runs only for matching source and options", t => {
	const file = cachePath(t);
	let calls = 0;
	const parse = () => ({ call: ++calls });
	const cold = referenceCache(file, parse);
	const expected = cold.expected("contract A {}", {});
	cold.save();

	const warm = referenceCache(file, parse);
	assert.deepEqual(warm.expected("contract A {}", {}), expected);
	assert.equal(calls, 1);
	warm.expected("contract B {}", {});
	warm.expected("contract A {}", { range: true });
	assert.equal(calls, 3);
	assert.equal(warm.hits, 1);
});

test("persists syntax errors and retries unexpected exceptions", t => {
	const file = cachePath(t);
	const cache = referenceCache(file);
	const rejected = cache.expected("contract", {});
	assert.ok(rejected.error);
	cache.save();

	const warm = referenceCache(file, () => { throw new Error("unexpected"); });
	assert.deepEqual(warm.expected("contract", {}), rejected);
	assert.throws(() => warm.expected("other", {}), /unexpected/);
	assert.throws(() => warm.expected("other", {}), /unexpected/);
	assert.equal(warm.hits, 1);
});

test("rebuilds truncated cache files and supports bypassing the cache", t => {
	const file = cachePath(t);
	fs.writeFileSync(file, "{");
	const cache = referenceCache(file);
	const source = "contract C {}";
	assert.equal(cache.expected(source, {}).ast, JSON.stringify(parser.parse(source)));
	cache.save();
	assert.doesNotThrow(() => JSON.parse(fs.readFileSync(file, "utf8")));

	let calls = 0;
	const uncached = referenceCache(null, () => ++calls);
	uncached.expected(source, {});
	uncached.expected(source, {});
	assert.equal(calls, 2);
});
