const Deserializer = require('./Deserializer');
const { wasmBase64 } = require('./inlineBinary');

let loaded = false;
let instance = null;
const encoder = new TextEncoder()

function decodeBase64(base64) {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(base64, 'base64');
  } else {
    const binStr = atob(base64);
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      bytes[i] = binStr.charCodeAt(i);
    }
    return bytes;
  }
}

function loadParser() {
    const buffer = decodeBase64(wasmBase64)
    const mod = new WebAssembly.Module(buffer);
    instance = new WebAssembly.Instance(mod, {
        env: makeEnv({})
    });

    loaded = true
}

function parse(input, options) {
    const serializedWords = runEngine(input, options);
    return deserialize(input, serializedWords);
}

function runEngine(input, options) {
    if(loaded === false) {
        loadParser()
    }

    instance.exports.resetBumpPointer();
    // encodeInto stops when the destination is full, so the view has to span
    // the whole allocation or any multi-byte character forces the slow path.
    const encodedBytesMax = input.length * 2;
    let cArrayPointer = instance.exports.malloc(encodedBytesMax);
    let memoryBuffer = instance.exports.memory.buffer;
    const cArray = new Uint8Array(memoryBuffer, cArrayPointer, encodedBytesMax);
    const { read, written } = encoder.encodeInto(input, cArray)
    let length = written

    if(read !== input.length) {
        instance.exports.resetBumpPointer();

        const jsArray = encoder.encode(input);
        cArrayPointer = instance.exports.malloc(jsArray.length);
        let memoryBuffer = instance.exports.memory.buffer;
        const cArray = new Uint8Array(memoryBuffer, cArrayPointer, jsArray.length);
        cArray.set(jsArray);
        length = jsArray.length
    }

    // Ranges are half of the serialized AST, so the engine only writes them
    // when they are going to be read.
    const includeRanges = options !== undefined && options !== null && options.range === true;
    const resultPointer = instance.exports.entryPointBinaryInterface(cArrayPointer, length, includeRanges ? 1 : 0);
    memoryBuffer = instance.exports.memory.buffer;
    const memory = new Uint32Array(memoryBuffer);
    const dataPointer = memory[resultPointer / 4];
    const dataLength = memory[(resultPointer / 4) + 1];
    return new Int32Array(memoryBuffer, dataPointer, dataLength / 4);
}

function deserialize(inputString, serializedWords) {
    const deserializer = new Deserializer(inputString, serializedWords);

    return deserializer.popSourceUnit();
}

function javascriptPrintStringPtr(pointer) {
    const memoryBuffer = instance.exports.memory.buffer;
    const string = structStringByPointer(memoryBuffer, pointer);
    console.log(string);
}

function javascriptThrowErrorStringPtr(pointer) {
    const memoryBuffer = instance.exports.memory.buffer;
    const string = structStringByPointer(memoryBuffer, pointer);
    throw new Error(string);
}

function javascriptPrintNumber(number) {
    console.log(number);
}

function structStringByPointer(mem_buffer, ptr) {
    const mem = new Uint32Array(mem_buffer);
    const string_pointer = mem[ptr / 4];
    const string_length = mem[(ptr / 4) + 1];
    const bytes = new Uint8Array(mem_buffer, string_pointer, string_length);
    return new TextDecoder().decode(bytes);
}

function makeEnv(env) {
    return new Proxy(env, {
        get(target, prop, receiver) {
            if(prop === "javascriptPrintStringPtr") {
                return javascriptPrintStringPtr;
            } else if(prop === "javascriptThrowErrorStringPtr") {
                return javascriptThrowErrorStringPtr;
            } else if(prop === "javascriptPrintNumber") {
                return javascriptPrintNumber;
            }
            return (...args) => {
                throw new Error(`NOT IMPLEMENTED: ${prop} ${args}`);
            }
        }
    });
}

// runEngine and deserialize are the two halves of parse, exported so that
// utils/bench can time them separately. They are not part of the public API.
// The words runEngine returns are only valid until the next runEngine call.
module.exports = {
    parse,
    runEngine,
    deserialize,
}
