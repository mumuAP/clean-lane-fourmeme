import { Identity } from "@semaphore-protocol/identity";
import { LeanIMT } from "@zk-kit/lean-imt";
import { poseidon2 } from "poseidon-lite";
import {
  generateRandomStealthMetaAddress,
  generateStealthAddress,
  checkStealthAddress,
} from "@scopelift/stealth-address-sdk";

export const hash = (a, b) => poseidon2([a, b]);
export function tree(leaves) {
  const t = new LeanIMT(hash);
  t.insertMany(leaves);
  return t;
}
export function stealth() {
  const meta = generateRandomStealthMetaAddress();
  const wallets = Array.from({ length: 3 }, () => {
    const w = generateStealthAddress({
      stealthMetaAddressURI: meta.stealthMetaAddressURI,
    });
    const recognized = checkStealthAddress({
      ...w,
      schemeId: 1,
      userStealthAddress: w.stealthAddress,
      viewingPrivateKey: meta.viewingPrivateKey,
      spendingPublicKey: meta.spendingPublicKey,
    });
    if (!recognized) throw Error("Recipient check failed");
    return { ...w, recognized };
  });
  return { wallets, uri: meta.stealthMetaAddressURI };
}
export function group() {
  const ids = Array.from({ length: 12 }, () => new Identity());
  const leaves = ids.slice(0, 9).map((x) => x.commitment);
  return {
    id: ids[0],
    flagged: ids[9],
    leaves,
    clean: tree(leaves),
    other: ids.slice(1, 5),
  };
}
function membership(t, leaf, secret) {
  const i = t.indexOf(leaf);
  if (i < 0) throw Error("Identity not in clean set");
  const { index, siblings } = t.generateProof(i);
  return {
    secret,
    depth: siblings.length,
    index,
    siblings: siblings.concat(Array(20 - siblings.length).fill(0n)),
  };
}
export function buy(id, t, token, trader, quoteAmount) {
  return {
    ...membership(t, id.commitment, id.secretScalar),
    cleanSetRoot: t.root,
    scope: token,
    trader: BigInt(trader),
    token,
    chainId: 97,
    quoteAmount,
  };
}
export function badge(id, t, token, claimer) {
  return {
    ...membership(t, hash(token, id.secretScalar), id.secretScalar),
    earlyBuyersRoot: t.root,
    token,
    badgeScope: hash(1111573575n, token),
    claimer: BigInt(claimer),
    chainId: 97,
  };
}
