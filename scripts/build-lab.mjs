import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { keccak256, toUtf8Bytes } from "ethers";
import assert from "node:assert/strict";
import { names } from "./evidence.mjs";

export const exe = (name) =>
  fs.existsSync("tools/" + name + ".exe")
    ? path.resolve("tools/" + name + ".exe")
    : name;
export function build() {
  fs.mkdirSync("tools/lab", { recursive: true });
  const dir = fs.mkdtempSync(path.resolve("tools/lab/compile-"));
  execFileSync(
    exe("forge"),
    [
      "build",
      "--build-info",
      "--build-info-path",
      dir + "/info",
      "--out",
      dir + "/out",
      "--cache-path",
      dir + "/cache",
      "--skip",
      "test",
      "--skip",
      "script",
      "--quiet",
    ],
    { cwd: "contracts" },
  );
  const info = JSON.parse(
    fs.readFileSync(dir + "/info/" + fs.readdirSync(dir + "/info")[0]),
  );
  // Compile the assembly-only library separately to keep it within EIP-170.
  execFileSync(exe("forge"), [
    "build",
    "--root",
    ".",
    "--use",
    "0.8.24",
    "--optimize",
    "--optimizer-runs",
    "200",
    "--evm-version",
    "shanghai",
    "--out",
    dir + "/libout",
    "--cache-path",
    dir + "/libcache",
    "--quiet",
    "node_modules/poseidon-solidity/PoseidonT3.sol",
  ]);
  const poseidon = JSON.parse(
    fs.readFileSync(dir + "/libout/PoseidonT3.sol/PoseidonT3.json"),
  );
  const compiled = {};
  for (const [file, contracts] of Object.entries(info.output.contracts)) {
    for (const [name, artifact] of Object.entries(contracts)) {
      if (!names.includes(name)) continue;
      const meta = JSON.parse(artifact.metadata);
      const sources = {};
      for (const [key, entry] of Object.entries(meta.sources)) {
        assert(
          /^(src\/|interfaces\/openfour\/|\.\.\/node_modules\/(?:@zk-kit|poseidon-solidity)\/)/.test(
            key,
          ),
          "Unexpected source path",
        );
        const content = fs
          .readFileSync(path.join("contracts", key), "utf8")
          .replaceAll("\r\n", "\n");
        assert.equal(keccak256(toUtf8Bytes(content)), entry.keccak256);
        sources[key] = { content };
      }
      const stdJsonInput = {
        language: "Solidity",
        sources,
        settings: info.input.settings,
      };
      assert(
        !/[a-z]:[\\/]/i.test(JSON.stringify(stdJsonInput.settings)),
        "Do not upload absolute paths",
      );
      compiled[name] = {
        ...artifact,
        verification: {
          stdJsonInput,
          contractIdentifier: file + ":" + name,
          compilerVersion: meta.compiler.version,
        },
      };
    }
  }
  assert(names.every((n) => compiled[n]));
  compiled.PoseidonT3 = poseidon;
  for (const [name, c] of Object.entries(compiled)) {
    const size = c.deployedBytecode?.object ?? c.evm.deployedBytecode.object;
    assert(
      size.replace(/^0x/, "").length <= 49152,
      name + " runtime exceeds EIP-170",
    );
  }
  console.log(
    "PoseidonT3 runtime bytes",
    poseidon.deployedBytecode.object.replace(/^0x/, "").length / 2,
  );
  return compiled;
}
export function link(bytecode, library) {
  let hex = bytecode.object.replace(/^0x/, "");
  for (const file of Object.values(bytecode.linkReferences))
    for (const [name, refs] of Object.entries(file)) {
      assert(name === "PoseidonT3" && library);
      for (const { start, length } of refs) {
        assert.equal(length, 20);
        hex =
          hex.slice(0, 2 * start) +
          library.slice(2) +
          hex.slice(2 * (start + length));
      }
    }
  assert(/^[0-9a-f]+$/i.test(hex));
  return "0x" + hex;
}
