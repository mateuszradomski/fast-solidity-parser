# Fast Solidity Parser

A fast library for parsing Solidity with modular architecture allowing for easy integration into any language.
Initially written to be a faster [@solidity-parser/parser](https://github.com/solidity-parser/parser).

Available backends:

- JavaScript/TypeScript (97% compatible with [@solidity-parser/parser](https://github.com/solidity-parser/parser))

# Architecture

The parser is divided into two parts: engine and deserializer.
Engine is written in C, it takes Solidity source as input and produces an AST encoded as a custom binary format.
Deserializer is written in any language that wishes to incorporate the parser.
Take for example the JavaScript integration.
The engine is compiled into WASM and later called by a wrapper that redirects the binary stream into a deserializer. 

# Testing

Install the JavaScript dev dependencies once, then rebuild the WASM parser and run the cache tests and compatibility suite from the repository root.

```sh
npm ci --prefix src/deserializers/javascript
make test
```

For fast reruns with the current WASM build, run these commands from `src/deserializers/javascript`. Run `make test` from the root after changing the C engine.

```sh
npm test
npm test -- --verbose
npm test -- --strict
npm test -- --no-cache
node utils/test.js single ../../../tests/solcTests/001_name_references.sol
node utils/test.js list paths.txt
```

The corpus report compares raw Solidity files without ranges. It skips `max_depth_reached_4.sol` because the reference parser is too slow on it. Known differences are reported by default. Use `--verbose` for every failure and `--strict` to exit nonzero on any mismatch or parser error.

Single and list runs always fail on differences. They enable ranges and rewrite raw reverts for compatibility. List runs also name unnamed payable addresses and read one path per line relative to the working directory. Single runs write `antlrAST.json` and `myAST.json` in the working directory when both parsers succeed.

The runner caches reference ASTs and syntax rejections in `.cache/reference.json`, keyed by the exact parser input, options and installed reference version. It retries unexpected exceptions and always runs the local parser for successful reference results. Use `--no-cache` to bypass reads and writes, or delete the file to rebuild it.

# Performance

Tested on M2 Pro, 16GB RAM, no battery saver, Node V16.20.1, 15 runs back-to-back, the result is the average of the runs.
In the table this library is referred to as FSF while the [@solidity-parser/parser](https://github.com/solidity-parser/parser) is denoted as ASP.

```
| File size |         ASP |         FSP | Speedup |
|-----------|-------------|-------------|---------|
|     8.4KB | 216.05 KB/s |  16.02 MB/s |  74.13x |
|      20KB | 462.45 KB/s |  33.61 MB/s |  72.68x |
|     103KB | 728.44 KB/s | 190.56 MB/s | 261.60x |
|    1249KB | 441.26 KB/s |  77.10 MB/s | 174.73x |
```

A few notes about the performance numbers presented above.
Please keep in mind that your mileage may vary when it comes to the amount of speed up you're going to perceive.
The observed throughput varies a lot from run to run because of garbage collection which is a problem at these kind of speeds.
After the first run, each next increases the throughput as the optimizer in V8 kicks in, it takes around 5 runs for it to JIT the entire deserializer. 

To measure on your own machine run `make bench`. It takes about 9 seconds, reports the warmed-up throughput of `parse` split into the WASM engine and the JavaScript deserializer, and compares it against a baseline recorded earlier with `make bench BENCH_FLAGS=--save`. `BENCH_FLAGS=--reference` also times `@solidity-parser/parser` and prints the table above, which takes about 6 seconds more. The numbers come out higher than the ones above because they exclude the first, not yet optimized runs.

# Size

The entire WASM module is inlined during the build step so there is no need for reading from disk or fetching to initialize the module.
The first call suffers a penalty, because the module initialization is performed if it hasn't been done before.
On the setup described above the penalty has been measured to be around 1.5ms.
Keep in mind that every subsequent call does not suffer this penalty.

```
|          Kind |   ASP |   FSP | Ratio |
|---------------|-------|-------|-------|
| minify + gzip |  76KB |  42KB |   55% |
| minify        | 362KB | 164KB |   45% |
| raw           | 865KB | 185KB |   21% |
```

# Original @solidity-parser/parser compatibility

The API is very similar as the one exposed be the ANTLR parser.
We support `range` but a decision has been made to drop support for `loc` in favor of performance.
You can easily emulate this using the `range` output if you really need it.

The resulting AST object is identical to the one produced by @solidity-parser/parser beside the exceptions listed below:

## Stuff that is not yet supported

- `assembly { z =: 5; }`
  Assembly stack assignments.
  This is really old, and I've not yet found even a good explanation of what this code does.

## Stuff that @solidity-parser/parser will accept but is invalid

- `import Test as Test2 from './abc.sol';`

## Stuff that @solidity-parser/parser will not accept but is valid

- `uint256 constant FOO = 1 >>> 43;`
- `function fallback() {}`

# Stuff that @solidity-parser/parser parses wrong

- `address payable`
  They decode as a variable named `payable` with type `address`.
  We decode as type `address payable` with no variable name.

- `foo == 42 ? (a = 24) : (b = 21);`
  They get kinda lost and lose some of the assignments.
  We decode this correctly.

- `StructType[]`
  They decode it as a type in expressions sometimes(?).
  We decode it as an array access.

- `revert(1234)`
  They decode it as a random function call when no error name is specified, and as a revert statement when it is.
  We decode it as a revert statement always.

- `address(0x8001)`
  This is emulated, so this **is supported**.
  Is supposed to be a function call with expression being a base type, while it
  decode it as a identifier:

  Wrong:
  ```
    "type": "FunctionCall",
    "expression": {
      "type": "Identifier",
      "name": "address"
    },
    "arguments": [
      {
        "type": "NumberLiteral",
        "number": "0x8001",
        "subdenomination": null
      }
    ],
    "names": [],
    "identifiers": []
  ```

  Correct:
  ```
    "type": "FunctionCall",
    "expression": {
      "type": "ElementaryTypeName",
      "name": "address",
      "stateMutability": null
    },
    "arguments": [
      {
        "type": "NumberLiteral",
        "number": "0x8001",
        "subdenomination": null
      }
    ],
    "names": [],
    "identifiers": []
  ```

- `for(;;)`
  This is emulated, so this **is supported**.
  The loop statement is null but the parser produces the following output

  Wrong:
  ```
    "type": "ForStatement",
    "initExpression": null,
    "conditionExpression": null,
    "loopExpression": {
      "type": "ExpressionStatement",
      "expression": null
    },
  ```

  Correct:
  ```
    "type": "ForStatement",
    "initExpression": null,
    "conditionExpression": null,
    "loopExpression": null,
  ```

- `assembly { add(_in, 32) }`
  They decode the `_in` as a function call not as an identifier.
  We decode it correctly as an identifier.

  Wrong:
  ```
    "type": "AssemblyCall",
    "functionName": "add",
    "arguments": [{
      "type": "AssemblyCall",
      "functionName": "_in",
      "arguments": [],
    },
    {
      "type": "DecimalNumber",
      "value": "32",
    }],
  ```

  Correct:
  ```
    "type": "AssemblyCall",
    "functionName": "add",
    "arguments": [{
      "type": "Identifier",
      "name": "_in",
    },
    {
      "type": "DecimalNumber",
      "value": "32",
    }],
  ```
