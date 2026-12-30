import "./sdk.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
import { Contract } from "ethers";
import { connect97 } from "./testnet-rpc.mjs";
const { demoList, checkList, rebuild } = await import("../web/clean-set.mjs");
const read = (f) => JSON.parse(fs.readFileSync(f));
const list = read(process.argv[2] ?? "web/public/clean-set.json");
const expected = rebuild(demoList()).tuple;
assert.equal(checkList(demoList(), expected).size, 16);
const fake = demoList();
fake.commitments.reverse();
assert.throws(() => checkList(fake, expected));
assert.throws(() =>
  rebuild({ policy: 1, commitments: fake.commitments.slice(0, 7) }),
);
console.log("PASS list reconstruction, tampering and size checks");
const f = "web/public/openfour-v2.json";
if (!fs.existsSync(f) || !read(f).governor) {
  checkList(list, expected);
  console.log("PENDING public governor. Local demo list only.");
} else {
  const provider = await connect97();
  try {
    const g = new Contract(
      read(f).governor,
      [
        "function current() view returns(uint256,bytes32,uint32,uint32)",
        "function minCount() view returns(uint256)",
      ],
      provider,
    );
    const clean = checkList(
      list,
      await g.current(),
      Number(await g.minCount()),
    );
    console.log(
      "PASS chain 97 root",
      String(clean.root),
      "members",
      clean.size,
    );
  } finally {
    provider.destroy();
  }
}
