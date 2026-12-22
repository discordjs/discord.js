const fs = require("node:fs");

// The bridge envelope is a plain object. Encode its top-level arrays one item
// at a time with native JSON.stringify, retaining at most one large item plus
// a small staging buffer instead of a package-sized string and UTF-8 copy.
function writer(write = buffer => fs.writeSync(1, buffer)) {
  let chunks = [];
  let length = 0;
  let wait;
  function flush() {
    if (!length) return;
    const buffer = Buffer.from(chunks.join(""));
    chunks = [];
    length = 0;
    for (let offset = 0; offset < buffer.length;) {
      try {
        const written = write(buffer.subarray(offset));
        if (written <= 0) throw new Error("Compiler output write made no progress");
        offset += written;
      } catch (error) {
        if (error.code === "EINTR") continue;
        if (error.code !== "EAGAIN") throw error;
        // A caller may have made stdout nonblocking. Wait only on backpressure;
        // ordinary files and the Rust parent's draining pipe need no delay.
        wait ??= new Int32Array(new SharedArrayBuffer(4));
        Atomics.wait(wait, 0, 0, 1);
      }
    }
  }
  function text(chunk) {
    chunks.push(chunk);
    length += chunk.length;
    if (length >= 64 * 1024) flush();
  }
  return { text, flush };
}

// One-shot Rust clients can decode individual records while Node is still
// encoding the rest. Newlines in strings are escaped by JSON.stringify.
function writeRecords(value, write) {
  const { text, flush } = writer(write);
  const { nodes, exports } = value;
  text(JSON.stringify([nodes.length, exports.length, { ...value, nodes: [], exports: [] }]) + "\n");
  for (const records of [nodes, exports]) {
    for (const record of records) {
      text(JSON.stringify(record));
      text("\n");
    }
  }
  flush();
}

function writeOutput(value, write, suffix = '') {
  const { text, flush } = writer(write);
  text("{");
  let comma = false;
  for (const [key, item] of Object.entries(value)) {
    if (item === undefined) continue;
    if (comma) text(",");
    comma = true;
    text(JSON.stringify(key) + ":");
    if (Array.isArray(item)) {
      text("[");
      for (let index = 0; index < item.length; index++) {
        if (index) text(",");
        text(JSON.stringify(item[index]) ?? "null");
      }
      text("]");
    } else {
      text(JSON.stringify(item));
    }
  }
  text("}");
  text(suffix);
  flush();
}

module.exports = { writeOutput, writeRecords };
