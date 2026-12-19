// Use Node's native WASI filesystem for Windows path and file creation support.
import { WASI } from "node:wasi";
import { readFileSync } from "node:fs";
const wasi = new WASI({
  version: "preview1",
  args: ["circom2", ...process.argv.slice(2)],
  preopens: { ".": process.cwd() },
});
const mod = await WebAssembly.compile(
  readFileSync("node_modules/circom2/circom.wasm"),
);
process.exitCode = wasi.start(
  await WebAssembly.instantiate(mod, wasi.getImportObject()),
);
