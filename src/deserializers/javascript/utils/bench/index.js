/**
 * Benchmark of parse() on the fixtures in this directory.
 *
 * Usage:
 *   node index.js              measure and compare against the recorded baseline
 *   node index.js --save       measure and record the result as the new baseline
 *   node index.js --reference  also time @solidity-parser/parser (adds ~6s)
 *
 * Methodology: every case is measured in ROUND_COUNT fresh processes and the
 * fastest round is reported. Other programs on the machine disturb a round in
 * bursts and can only ever slow it down, so the best round is the one closest
 * to what the code can do; on a busy desktop it repeats within ~5% where the
 * median round swings by 10-25%. Within a round a case is warmed up and then
 * run back to back for a fixed time; throughput is source bytes over wall
 * time, so garbage collection is included. The time of each call is split
 * into the WASM engine (copying the source in, tokenizing, parsing,
 * serializing) and the JavaScript deserializer to tell which side a change
 * came from.
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const assert = require("assert");
const { execFileSync } = require("child_process");

const ROUND_COUNT = 5;

// With pretenuring on, V8 settles into one of two modes per process on the
// largest fixture and the deserializer measures either ~340 or ~510 MB/s.
// Turning it off pins the faster mode and brings the noise under 1%.
const MEASURE_V8_FLAGS = ["--no-allocation-site-pretenuring"];

// A difference from the baseline is only called out when it exceeds both this
// and the noise of the two measurements being compared. Unchanged code repeats
// within ~2.5% on an idle machine and within ~5% next to a video call.
const CHANGE_THRESHOLD_PERCENT = 5;

const MEASURE_PATH = path.join(__dirname, "measure.js");
const BASELINE_PATH = path.join(__dirname, "baseline.json");
const INLINE_BINARY_PATH = path.join(__dirname, "..", "..", "inlineBinary.js");
const MEASURE_OUTPUT_BYTES_MAX = 1024 * 1024;

const METRICS = [
	{ key: "parse", title: "parse MB/s" },
	{ key: "engine", title: "engine MB/s" },
	{ key: "deserialize", title: "deserialize MB/s" },
];

function main() {
	const flags = parseFlags(process.argv.slice(2));
	exitUnlessReleaseBuild();
	warnIfMachineIsBusy();

	assert(ROUND_COUNT >= 2);
	const rounds = [];
	for (let roundIndex = 0; roundIndex < ROUND_COUNT; roundIndex++) {
		process.stderr.write(`round ${roundIndex + 1}/${ROUND_COUNT}\n`);
		rounds.push(runMeasure("fast"));
	}
	const cases = summarizeRounds(rounds);

	const baseline = readBaseline();
	printReport(cases, baseline);

	if (flags.reference) {
		process.stderr.write("reference parser\n");
		printReferenceTable(cases, runMeasure("reference"));
	}

	if (flags.save) {
		writeBaseline(cases);
		console.log(`\nBaseline recorded in ${path.relative(process.cwd(), BASELINE_PATH)}`);
	} else if (baseline === null) {
		console.log("\nNo baseline to compare against, record one with --save");
	}
}

function parseFlags(flagArguments) {
	const flags = { save: false, reference: false };

	for (const flagArgument of flagArguments) {
		if (flagArgument === "--save") {
			flags.save = true;
		} else if (flagArgument === "--reference") {
			flags.reference = true;
		} else {
			console.error(`Unknown argument ${flagArgument}\nUsage: node index.js [--save] [--reference]`);
			process.exit(1);
		}
	}

	return flags;
}

// `make wasm` and `make test` leave an unoptimized module behind, and numbers
// measured on it would silently be several times too low.
function exitUnlessReleaseBuild() {
	if (!fs.existsSync(INLINE_BINARY_PATH)) {
		console.error("inlineBinary.js is missing, build it with `make wasm_release`");
		process.exit(1);
	}

	const { wasmBase64 } = require(INLINE_BINARY_PATH);
	const wasmModule = new WebAssembly.Module(Buffer.from(wasmBase64, "base64"));
	const debugSections = WebAssembly.Module.customSections(wasmModule, ".debug_info");
	if (debugSections.length > 0) {
		console.error("inlineBinary.js holds a debug build, rebuild it with `make wasm_release`");
		process.exit(1);
	}
}

function warnIfMachineIsBusy() {
	const loadAverageOneMinute = os.loadavg()[0];
	const loadAverageMax = os.availableParallelism() / 2;

	if (loadAverageOneMinute > loadAverageMax) {
		console.error(`Warning: load average is ${loadAverageOneMinute.toFixed(1)}, expect noisy results`);
	}
}

function runMeasure(parserName) {
	const output = execFileSync(process.execPath, [...MEASURE_V8_FLAGS, MEASURE_PATH, parserName], {
		encoding: "utf-8",
		stdio: ["ignore", "pipe", "inherit"],
		maxBuffer: MEASURE_OUTPUT_BYTES_MAX,
	});

	const results = JSON.parse(output);
	assert(Array.isArray(results));
	assert(results.length > 0);
	return results;
}

function summarizeRounds(rounds) {
	assert.strictEqual(rounds.length, ROUND_COUNT);
	const cases = [];

	for (let caseIndex = 0; caseIndex < rounds[0].length; caseIndex++) {
		const { fileName, sourceBytes, optionsLabel } = rounds[0][caseIndex];
		const samples = rounds.map((round) => round[caseIndex]);
		for (const sample of samples) {
			assert.strictEqual(sample.fileName, fileName);
			assert.strictEqual(sample.sourceBytes, sourceBytes);
			assert.strictEqual(sample.optionsLabel, optionsLabel);
		}

		const bytesOf = (sample) => sample.sourceBytes * sample.iterationCount;
		const perRound = {
			parse: samples.map((sample) => megabytesPerSecond(bytesOf(sample), sample.engineMs + sample.deserializeMs)),
			engine: samples.map((sample) => megabytesPerSecond(bytesOf(sample), sample.engineMs)),
			deserialize: samples.map((sample) => megabytesPerSecond(bytesOf(sample), sample.deserializeMs)),
		};

		const summary = { fileName, sourceBytes, optionsLabel, noisePercent: 0 };
		for (const { key } of METRICS) {
			const [best, secondBest] = perRound[key].sort((a, b) => b - a);
			summary[key] = best;
			summary.noisePercent = Math.max(summary.noisePercent, (1 - secondBest / best) * 100);
		}
		cases.push(summary);
	}

	return cases;
}

function megabytesPerSecond(bytes, durationMs) {
	assert(bytes > 0);
	assert(durationMs > 0);
	return bytes / 1e6 / (durationMs / 1e3);
}

function readBaseline() {
	if (!fs.existsSync(BASELINE_PATH)) {
		return null;
	}

	const baseline = JSON.parse(fs.readFileSync(BASELINE_PATH, "utf-8"));
	assert(Array.isArray(baseline.cases));
	for (const baselineCase of baseline.cases) {
		assert(baselineCase.noisePercent >= 0);
		for (const { key } of METRICS) {
			assert(baselineCase[key] > 0);
		}
	}
	return baseline;
}

function writeBaseline(cases) {
	const baseline = {
		recordedAt: new Date().toISOString(),
		commit: describeCommit(),
		nodeVersion: process.version,
		cases,
	};
	fs.writeFileSync(BASELINE_PATH, JSON.stringify(baseline, null, "\t") + "\n");
}

function describeCommit() {
	const git = (gitArguments) => execFileSync("git", gitArguments, {
		cwd: __dirname,
		encoding: "utf-8",
		stdio: ["ignore", "pipe", "ignore"],
	}).trim();

	try {
		const commit = git(["rev-parse", "--short", "HEAD"]);
		const isDirty = git(["status", "--porcelain", "--untracked-files=no"]) !== "";
		return isDirty ? `${commit} + uncommitted changes` : commit;
	} catch (error) {
		return "unknown commit";
	}
}

function printReport(cases, baseline) {
	const baselineCases = new Map();
	if (baseline !== null) {
		console.log(`Baseline: ${baseline.commit}, recorded ${baseline.recordedAt}, node ${baseline.nodeVersion}`);
		for (const baselineCase of baseline.cases) {
			baselineCases.set(caseKey(baselineCase), baselineCase);
		}
	}
	console.log(`Current:  ${describeCommit()}, node ${process.version}, ${os.cpus()[0].model}\n`);

	const rows = [["fixture", "options", ...METRICS.flatMap((metric) => [metric.title, ""]), "noise"]];
	const changes = [];

	for (const current of cases) {
		const row = [current.fileName, current.optionsLabel];
		const baselineCase = comparableBaselineCase(baselineCases, current);

		for (const { key } of METRICS) {
			row.push(current[key].toFixed(1));
			if (baselineCase === null) {
				row.push("");
				continue;
			}

			const changePercent = (current[key] / baselineCase[key] - 1) * 100;
			const noisePercent = Math.max(CHANGE_THRESHOLD_PERCENT, current.noisePercent, baselineCase.noisePercent);
			const isBeyondNoise = Math.abs(changePercent) > noisePercent;
			row.push(formatSigned(changePercent) + (isBeyondNoise ? " *" : "  "));
			if (isBeyondNoise) {
				changes.push(`${caseKey(current)} ${key} ${formatSigned(changePercent)}`);
			}
		}

		row.push(`${current.noisePercent.toFixed(1)}%`);
		rows.push(row);
	}

	printTable(rows, 2);
	if (baseline !== null) {
		printChanges(changes);
	}
}

function caseKey(benchmarkCase) {
	return `${benchmarkCase.fileName} ${benchmarkCase.optionsLabel}`;
}

// A fixture that was edited since the baseline is a different workload.
function comparableBaselineCase(baselineCases, current) {
	const baselineCase = baselineCases.get(caseKey(current));
	if (baselineCase === undefined) {
		return null;
	}
	if (baselineCase.sourceBytes !== current.sourceBytes) {
		return null;
	}
	return baselineCase;
}

function printChanges(changes) {
	if (changes.length === 0) {
		console.log("\nNo change beyond noise against the baseline");
		return;
	}

	console.log("\n* changed beyond noise against the baseline:");
	for (const change of changes) {
		console.log(`  ${change}`);
	}
}

function formatSigned(percent) {
	const sign = percent < 0 ? "-" : "+";
	return `${sign}${Math.abs(percent).toFixed(1)}%`;
}

function printTable(rows, leftAlignedColumnCount) {
	const widths = rows[0].map((_, columnIndex) => Math.max(...rows.map((row) => row[columnIndex].length)));

	for (const row of rows) {
		const cells = row.map((cell, columnIndex) => {
			if (columnIndex < leftAlignedColumnCount) {
				return cell.padEnd(widths[columnIndex]);
			}
			return cell.padStart(widths[columnIndex]);
		});
		console.log(cells.join("  ").trimEnd());
	}
}

// Same shape as the performance table in the README, so it can be pasted in.
function printReferenceTable(cases, referenceResults) {
	const rows = [["File size", "ASP", "FSP", "Speedup"]];

	for (const reference of referenceResults) {
		const fast = cases.find((candidate) => candidate.fileName === reference.fileName && candidate.optionsLabel === "default");
		assert(fast !== undefined);
		assert.strictEqual(fast.sourceBytes, reference.sourceBytes);

		const referenceThroughput = megabytesPerSecond(reference.sourceBytes * reference.iterationCount, reference.parseMs);
		rows.push([
			formatFileSize(reference.sourceBytes),
			formatThroughput(referenceThroughput),
			formatThroughput(fast.parse),
			`${(fast.parse / referenceThroughput).toFixed(2)}x`,
		]);
	}

	const widths = rows[0].map((_, columnIndex) => Math.max(...rows.map((row) => row[columnIndex].length)));
	rows.splice(1, 0, widths.map((width) => "-".repeat(width)));

	console.log("\nASP = @solidity-parser/parser, FSP = fast-solidity-parser, default options\n");
	for (const [rowIndex, row] of rows.entries()) {
		const separator = rowIndex === 1 ? "-|-" : " | ";
		const edge = rowIndex === 1 ? ["|-", "-|"] : ["| ", " |"];
		console.log(edge[0] + row.map((cell, columnIndex) => cell.padStart(widths[columnIndex])).join(separator) + edge[1]);
	}
}

function formatFileSize(bytes) {
	const kibibytes = bytes / 1024;
	return kibibytes < 10 ? `${kibibytes.toFixed(1)}KB` : `${kibibytes.toFixed(0)}KB`;
}

function formatThroughput(megabytesPerSecondValue) {
	if (megabytesPerSecondValue < 1) {
		return `${(megabytesPerSecondValue * 1e3).toFixed(2)} KB/s`;
	}
	return `${megabytesPerSecondValue.toFixed(2)} MB/s`;
}

main();
