import "./sdk.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";

const { demoList, rebuild } = await import("../web/clean-set.mjs");
const {
  ENROLLMENT_CHAIN_ID,
  ENROLLMENT_POLICY,
  candidateList,
  candidateTuple,
  createCurator,
  freshLocalKey,
  generateIdentity,
  localDemoAccount,
  publicApplication,
  signEnrollment,
} = await import("../web/enroll.mjs");

const history = JSON.parse(fs.readFileSync("web/public/fourmeme-history.json"));
const flagged = history.flaggedWallets[0];
const cleanAccount = localDemoAccount(freshLocalKey());
const otherAccount = localDemoAccount(freshLocalKey());
const flaggedAccount = localDemoAccount(freshLocalKey());

async function signed(account, nonce = 1n, identity = generateIdentity()) {
  return signEnrollment(account, {
    wallet: account.address,
    commitment: identity.commitment,
    nonce,
    policy: ENROLLMENT_POLICY,
    chainId: ENROLLMENT_CHAIN_ID,
  });
}

const curator = createCurator({
  flaggedWallets: [flaggedAccount.address, flagged],
  baseCommitments: demoList().commitments,
});

const first = await signed(cleanAccount, 1n);
const accepted = await curator.apply(first);
assert.equal(accepted.status, "accepted");
assert.equal(accepted.wallet.toLowerCase(), cleanAccount.address.toLowerCase());
console.log("PASS unflagged wallet enrollment accepted");

const replay = await curator.apply(first);
assert.equal(replay.status, "rejected");
assert.equal(replay.reason, "replayed_signature");
console.log("PASS replayed signature rejected");

const duplicate = await signed(cleanAccount, 2n);
const duplicateResult = await curator.apply(duplicate);
assert.equal(duplicateResult.status, "rejected");
assert.equal(duplicateResult.reason, "duplicate_wallet");
console.log("PASS duplicate wallet application rejected");

const flaggedApp = await signed(flaggedAccount, 1n);
const flaggedResult = await curator.apply(flaggedApp);
assert.equal(flaggedResult.status, "rejected");
assert.equal(flaggedResult.reason, "flagged_wallet");
console.log("PASS flagged wallet rejected");

const publishedFlag = createCurator({
  flaggedWallets: history.flaggedWallets,
  baseCommitments: demoList().commitments,
});
const publishedAccount = localDemoAccount(freshLocalKey());
const forged = await signed(publishedAccount, 1n);
forged.wallet = flagged;
const forgedResult = await publishedFlag.apply(forged);
assert.equal(forgedResult.reason, "invalid_signature");
console.log("PASS published flagged address cannot be claimed by another key");

const second = await signed(otherAccount, 1n);
const secondResult = await curator.apply(second);
assert.equal(secondResult.status, "accepted");
console.log("PASS second unflagged wallet accepted");

const stolen = { ...second, wallet: cleanAccount.address };
const stolenCurator = createCurator({
  flaggedWallets: history.flaggedWallets,
  baseCommitments: demoList().commitments,
});
const stolenResult = await stolenCurator.apply(stolen);
assert.equal(stolenResult.reason, "invalid_signature");
console.log("PASS signature bound to the signing wallet");

const snap = curator.snapshot();
assert.equal(snap.accepted.length, 2);
assert.equal(snap.candidate.commitments.length, 18);
assert.equal(snap.candidate.policy, ENROLLMENT_POLICY);
const before = rebuild(demoList()).tuple.map(String);
const after = candidateTuple(snap.candidate);
assert.notEqual(after[0], before[0]);
assert.equal(after[2], "18");
assert.equal(after[3], String(ENROLLMENT_POLICY));
console.log("PASS candidate list rebuilds a new root for 2/3 approval");

const view = publicApplication(first);
assert.equal(view.commitment, first.commitment);
assert.equal("secretScalar" in view, false);
assert.equal("identity" in view, false);
console.log("PASS submitted application contains no identity secret");

const list = candidateList(demoList().commitments, snap.accepted);
assert.equal(new Set(list.commitments).size, list.commitments.length);
console.log("PASS enrollment tests");
