import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { zKey } from "snarkjs";

const dir = "web/public/zk/",
  tau = "tools/powersOfTau28_hez_final_14.ptau";
fs.mkdirSync("tools", { recursive: true });
const hash = (file, type = "sha256") =>
  createHash(type).update(fs.readFileSync(file)).digest("hex");
if (!fs.existsSync(tau)) {
  const r = await fetch("https://circom.info/powersOfTau28_hez_final_14.ptau");
  if (!r.ok) throw Error("Hermez download HTTP " + r.status);
  fs.writeFileSync(tau, new Uint8Array(await r.arrayBuffer()));
}
if (
  hash(tau, "blake2b512") !==
  "eeefbcf7c3803b523c94112023c7ff89558f9b8e0cf5d6cdcba3ade60f168af4a181c9c21774b94fbae6c90411995f7d854d02ebd93fb66043dbb06f17a831c1"
)
  throw Error("Invalid Hermez file");
function run(...args) {
  const out = execFileSync(process.execPath, args, {
    encoding: "utf8",
  }).replace(/\x1b\[[0-9;]*m/g, "");
  console.log(out);
  return out;
}
const cli = (...args) => run("node_modules/snarkjs/build/cli.cjs", ...args);
const metadata = {};
for (const name of ["cleanLane", "cleanLaneBadge"]) {
  const base = "tools/" + name,
    r = base + ".r1cs",
    z = dir + name + "_final.zkey";
  run(
    "scripts/circom.mjs",
    "circuits/" + name + ".circom",
    "--O2",
    "--r1cs",
    "--wasm",
    "-l",
    "node_modules",
    "-l",
    "node_modules/circomlib/circuits",
    "-o",
    "tools",
  );
  const info = cli("r1cs", "info", r);
  const count = Number(/Constraints:\s*(\d+)/i.exec(info)[1]);
  fs.copyFileSync(base + "_js/" + name + ".wasm", dir + name + ".wasm");
  cli("groth16", "setup", r, tau, base + ".zkey");
  await zKey.contribute(
    base + ".zkey",
    z,
    "Clean Lane development",
    randomBytes(64).toString("hex"),
  );
  cli("zkey", "verify", r, tau, z);
  const vk =
    name === "cleanLane"
      ? "verification_key.json"
      : "badge_verification_key.json";
  cli("zkey", "export", "verificationkey", z, dir + vk);
  const contract = "C" + name.slice(1) + "Verifier",
    target = "contracts/src/" + contract + ".sol";
  cli("zkey", "export", "solidityverifier", z, target);
  fs.writeFileSync(
    target,
    fs
      .readFileSync(target, "utf8")
      .replace("contract Groth16Verifier", "contract " + contract),
  );
  metadata[name] = {
    constraints: count,
    files: [name + ".wasm", name + "_final.zkey", vk].map((file) => ({
      file,
      bytes: fs.statSync(dir + file).size,
      sha256: hash(dir + file),
    })),
  };
}
fs.writeFileSync(dir + "metadata.json", JSON.stringify(metadata, null, 2));
process.exit(0);
