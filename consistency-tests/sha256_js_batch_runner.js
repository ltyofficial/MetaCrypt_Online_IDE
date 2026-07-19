const fs = require("fs");
const path = require("path");
const vm = require("vm");

function wordsToHex(words) {
  if (!Array.isArray(words) || words.length !== 8) {
    throw new Error("Sha256 must return an array with 8 words");
  }
  return words
    .map((word) => ((Number(word) >>> 0).toString(16)).padStart(8, "0"))
    .join("");
}

function loadSha256(implPath) {
  const source = fs.readFileSync(implPath, "utf8");
  const context = {
    console,
    TextEncoder,
    Uint8Array,
    Array,
    BigInt,
    Number,
    String,
    Error,
    parseInt,
  };
  context.global = context;
  context.globalThis = context;
  vm.createContext(context);
  vm.runInContext(source, context, { filename: implPath });
  if (typeof context.Sha256 !== "function") {
    throw new Error("Sha256 function was not found in JS implementation");
  }
  return context.Sha256;
}

function main() {
  const implArg = process.argv[2];
  if (!implArg) {
    throw new Error("Usage: node sha256_js_batch_runner.js <sha256_js_file>");
  }

  const implPath = path.resolve(implArg);
  const sha256 = loadSha256(implPath);
  const stdin = fs.readFileSync(0, "utf8").trim();
  const cases = stdin ? JSON.parse(stdin) : [];
  const results = cases.map((item) => {
    try {
      const digest = wordsToHex(sha256(item.input));
      return { id: item.id, ok: true, digest };
    } catch (error) {
      return {
        id: item.id,
        ok: false,
        error: error && error.stack ? String(error.stack) : String(error),
      };
    }
  });

  process.stdout.write(JSON.stringify(results));
}

try {
  main();
} catch (error) {
  process.stderr.write((error && error.stack ? error.stack : String(error)) + "\n");
  process.exit(1);
}
