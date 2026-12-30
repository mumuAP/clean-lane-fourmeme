// Preload only in the official fork-deploy subprocess. Never log signed bodies.
import { createRequire } from "node:module";
import { submit } from "./openfour-journal.mjs";
import assert from "node:assert/strict";
const { Wallet } = createRequire(process.argv[1])("ethers");
Wallet.prototype.sendTransaction = async function (req) {
  const r = await submit(
    this,
    process.env.LANE_JOURNAL,
    null,
    req,
    BigInt(process.env.LANE_PRICE),
  );
  const tx = await this.provider.getTransaction(r.hash);
  assert(tx);
  return tx;
};
