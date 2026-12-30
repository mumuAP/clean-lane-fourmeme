import { Identity } from "@semaphore-protocol/identity";
import { keccak256, toBytes } from "viem";
import { tree } from "./protocol.mjs";

// These published demo identities are reproducible by everyone. Never use for personal credentials.
export function demoIdentity(i) {
  return new Identity("Clean Lane public test fixture r3 / " + i);
}
export function demoList(version = 2) {
  return {
    policy: version,
    commitments: Array.from({ length: version === 1 ? 12 : 16 }, (_, i) =>
      String(demoIdentity(i).commitment),
    ),
  };
}
export function rebuild(list, minimum = 8) {
  const { policy, commitments } = list;
  if (
    !Number.isSafeInteger(policy) ||
    policy < 1 ||
    policy > 4294967295 ||
    !Array.isArray(commitments) ||
    commitments.length < minimum ||
    commitments.length > 2 ** 20 ||
    new Set(commitments).size !== commitments.length
  )
    throw Error("Invalid policy, duplicate or insufficient members");
  const leaves = commitments.map((s) => {
    if (
      typeof s !== "string" ||
      !/^[1-9][0-9]{0,76}$/.test(s) ||
      BigInt(s) >=
        21888242871839275222246405745257275088548364400416034343698204186575808495617n
    )
      throw Error("Invalid commitment");
    return BigInt(s);
  });
  const clean = tree(leaves);
  const digest = keccak256(toBytes(JSON.stringify({ policy, commitments })));
  return { clean, tuple: [clean.root, digest, leaves.length, policy] };
}
export function checkList(list, expected, minimum = 8) {
  const { clean, tuple } = rebuild(list, minimum);
  if (tuple.some((n, i) => String(n) !== String(expected[i])))
    throw Error("List does not match governance");
  return clean;
}
