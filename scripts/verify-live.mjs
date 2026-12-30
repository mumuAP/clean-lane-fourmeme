// Read-only. Does not import the wallet or request a signature.
import { verifyOpenFour } from "./verify-openfour.mjs";
import fs from "node:fs";
import { connect97 } from "./testnet-rpc.mjs";
import { evidenceFile, verifyReceipts, verifySourcify } from "./evidence.mjs";
const e = JSON.parse(fs.readFileSync(evidenceFile));
const pending =
  e.status === "pending" &&
  !Object.keys(e.contracts).length &&
  !e.transactions.length;
const provider = await connect97();
try {
  if (pending) {
    console.log(
      "PENDING — no public deployment recorded. 0/4 exact matches, 0/3 decisions. No live evidence asserted.",
    );
  } else {
    await verifyReceipts(provider, e);
    await verifySourcify(e);
    console.log(
      "PASS — chain 97, four exact matches and three independent decisions. No official Core registration.",
    );
  }
  if (fs.existsSync("web/public/openfour-v2.json"))
    await verifyOpenFour(provider);
} finally {
  provider.destroy();
}
