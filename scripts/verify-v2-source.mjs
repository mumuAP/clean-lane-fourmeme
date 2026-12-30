import { exact } from "./evidence.mjs";
import { read, save, receipt } from "./openfour-journal.mjs";
import { build } from "./build-lab.mjs";
import { connect97 } from "./testnet-rpc.mjs";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import { keccak256 } from "ethers";
async function submit(name, artifact, record) {
  if (await exact(name, record)) return;
  const response = await fetch(
    "https://sourcify.dev/server/v2/verify/97/" + record.address,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...artifact.verification,
        creationTransactionHash: record.tx,
      }),
      signal: AbortSignal.timeout(45000),
    },
  );
  assert(response.ok, name + " submission HTTP " + response.status);
  const job = await response.json();
  assert(job.verificationId);
  console.log("Verification job", name, job.verificationId);
  for (let i = 0; i < 45; i++) {
    await wait(4000);
    const r = await fetch(
      "https://sourcify.dev/server/v2/verify/" + job.verificationId,
      { signal: AbortSignal.timeout(20000) },
    );
    assert(r.ok);
    const state = await r.json();
    if (state.isJobCompleted) {
      if (state.error) console.log(state.error.customCode);
      assert(!state.error, name + " verification rejected");
      return;
    }
  }
  throw Error("Sourcify verification is still pending");
}

const f = "web/public/openfour-v2.json";
const e = read(f);
const p = await connect97();
try {
  assert.equal(e.chainId, 97);
  const names = [
    "CleanSetGovernor",
    "LaneTradeV2",
    "LaneDataV2",
    "LaneValidatorV2",
  ];
  const artifacts = build(names);
  for (const name of names) {
    const c = e.contracts[name];
    assert.equal((await receipt(p, c.tx)).contractAddress, c.address);
    assert.equal(keccak256(await p.getCode(c.address)), c.codeHash);
    try {
      await submit(name, artifacts[name], c);
    } catch (err) {
      console.log(name, err.code ?? err.name);
    }
    const match = await exact(name, c);
    c.sourcify = match ? "exact_match" : "pending";
    console.log(name, c.sourcify);
    save(f, e);
  }
  assert(names.every((n) => e.contracts[n].sourcify === "exact_match"));
  e.status = "verified";
  save(f, e);
} finally {
  p.destroy();
}
