import "./sdk.mjs";
import { groth16 } from "snarkjs";
import { AbiCoder } from "ethers";
import assert from "node:assert/strict";
import fs from "node:fs";
const { group, hash, tree, stealth, buy, badge } =
  await import("../web/protocol.mjs");
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const fork = !!process.argv[2],
  token = BigInt(process.argv[2] || "0x1234");
const { clean, id, flagged, leaves, other } = group(),
  { wallets } = stealth(),
  coder = AbiCoder.defaultAbiCoder();
const [a, b, c] = wallets.map((w) => w.stealthAddress);
const zk = "web/public/zk/";
const pass = (s) => {
  if (!fork) console.log("PASS", s);
};
assert.equal(new Set([a, b, c]).size, 3);
pass("ScopeLift generation and recipient checks");
assert.equal(id.commitment, hash(...id.publicKey));
pass("Semaphore identity commitment");
assert(clean.verifyProof(clean.generateProof(0)));
pass("LeanIMT path");
const one = buy(id, clean, token, a, 6000n * 10n ** 18n);
if (!fork) {
  assert.throws(() => buy(flagged, clean, token, a, 1n), /not in clean set/);
  await assert.rejects(
    groth16.fullProve(
      { ...one, secret: flagged.secretScalar },
      zk + "cleanLane.wasm",
      zk + "cleanLane_final.zkey",
    ),
    /Assert Failed|Error in template/i,
  );
  pass("excluded witness rejected");
}
async function prove(input, isBadge = false) {
  const n = isBadge ? "cleanLaneBadge" : "cleanLane";
  const { proof, publicSignals: p } = await groth16.fullProve(
    input,
    zk + n + ".wasm",
    zk + n + "_final.zkey",
  );
  const vk = JSON.parse(
    fs.readFileSync(zk + (isBadge ? "badge_" : "") + "verification_key.json"),
  );
  assert(await groth16.verify(vk, p, proof));
  const expected = isBadge
    ? [
        hash(input.badgeScope, input.secret),
        input.earlyBuyersRoot,
        token,
        input.badgeScope,
        input.claimer,
        97,
      ]
    : [
        hash(token, input.secret),
        clean.root,
        token,
        input.trader,
        token,
        97,
        input.quoteAmount,
      ];
  assert.deepEqual(p, expected.map(String));
  if (!fork)
    for (let i = 0; i < p.length; i++) {
      const changed = p.slice();
      changed[i] = (BigInt(p[i]) + 1n).toString();
      assert.equal(await groth16.verify(vk, changed, proof), false);
    }
  pass(n + " proof, public order and binding");
  return coder.encode(
    ["uint256[2]", "uint256[2][2]", "uint256[2]", "uint256[" + p.length + "]"],
    JSON.parse("[" + (await groth16.exportSolidityCallData(proof, p)) + "]"),
  );
}
const p1 = await prove(one),
  p2 = await prove(buy(id, clean, token, b, 4000n * 10n ** 18n)),
  p3 = await prove(buy(id, clean, token, c, 1n * 10n ** 18n));
const nf = hash(token, id.secretScalar),
  early = tree([nf]);
const pb = await prove(badge(id, early, token, c), true);
assert.notEqual(nf, hash(hash(1111573575n, token), id.secretScalar));
pass("separate badge domain");
const packed = coder.encode(
  [
    "uint256",
    "uint256[]",
    "address",
    "address",
    "address",
    "bytes",
    "bytes",
    "bytes",
    "bytes",
  ],
  [clean.root, leaves, a, b, c, p1, p2, p3, pb],
);
if (fork) process.stdout.write(packed);
else
  fs.writeFileSync(
    "contracts/test/fixtures/proofs.json",
    JSON.stringify({ packed }),
  );
process.exit(0);
