import { Identity } from "@semaphore-protocol/identity";
import { getAddress, recoverTypedDataAddress } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { rebuild } from "./clean-set.mjs";

// Local enrollment rehearsal. Nothing here is sent to chain 97.
export const ENROLLMENT_CHAIN_ID = 97;
export const ENROLLMENT_POLICY = 3;
export const FIELD =
  21888242871839275222246405745257275088548364400416034343698204186575808495617n;

export const PUBLIC_RULES = {
  policy: ENROLLMENT_POLICY,
  title: "Creation-block repeat buyer screen",
  trainingDays: "29-30 December 2026 UTC",
  evaluationDay: "31 December 2026 UTC",
  text: "A wallet is flagged if, on launches created on 29-30 December 2026 UTC, it bought in the creation block of at least two launches created by someone else. The creator's own buy does not count. A flag is a public trading pattern, not proof of a bot, bundler or insider.",
};

export const LIMITS = [
  "The curator sees the wallet address, the signature and the identity commitment. That registration metadata can link the wallet to the commitment.",
  "One wallet is not one person. A person can apply from several unflagged wallets and receive several credentials.",
  "A historical flag does not prove common control of several wallets.",
  "This local rehearsal does not change the 16 public demo credentials on chain 97.",
  "A list update still needs 2 of 3 governor approvals and the existing delay.",
];

const TYPES = {
  Enrollment: [
    { name: "wallet", type: "address" },
    { name: "commitment", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "policy", type: "uint32" },
  ],
};

export function enrollmentTypedData({
  wallet,
  commitment,
  nonce,
  policy = ENROLLMENT_POLICY,
  chainId = ENROLLMENT_CHAIN_ID,
}) {
  return {
    domain: {
      name: "Clean Lane Enrollment",
      version: "1",
      chainId,
    },
    types: TYPES,
    primaryType: "Enrollment",
    message: {
      wallet: getAddress(wallet),
      commitment: BigInt(commitment),
      nonce: BigInt(nonce),
      policy: Number(policy),
    },
  };
}

export function generateIdentity() {
  const identity = new Identity();
  return {
    identity,
    commitment: identity.commitment.toString(),
    secretScalar: identity.secretScalar,
  };
}

export function normalizeWallet(wallet) {
  if (typeof wallet !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(wallet))
    throw Error("Invalid wallet");
  return getAddress(wallet);
}

export function normalizeCommitment(commitment) {
  const value = BigInt(commitment);
  if (value <= 0n || value >= FIELD) throw Error("Invalid commitment");
  return value.toString();
}

export async function recoverEnrollmentSigner(application) {
  const typed = enrollmentTypedData(application);
  return recoverTypedDataAddress({
    ...typed,
    signature: application.signature,
  });
}

export async function signEnrollment(account, fields) {
  const typed = enrollmentTypedData(fields);
  const signature = await account.signTypedData(typed);
  return { ...fields, wallet: typed.message.wallet, signature };
}

export function localDemoAccount(privateKey) {
  return privateKeyToAccount(privateKey);
}

export function freshLocalKey() {
  return generatePrivateKey();
}

/**
 * @param {{
 *   flaggedWallets?: string[],
 *   policy?: number,
 *   chainId?: number,
 *   baseCommitments?: string[],
 * }} [opts]
 */
export function createCurator({
  flaggedWallets,
  policy = ENROLLMENT_POLICY,
  chainId = ENROLLMENT_CHAIN_ID,
  baseCommitments = [],
} = {}) {
  const flagged = new Set(
    (flaggedWallets || []).map((wallet) => wallet.toLowerCase()),
  );
  const applications = new Map();
  const usedSignatures = new Set();
  const usedNonces = new Set();
  const acceptedCommitments = new Set(
    baseCommitments.map((commitment) => String(commitment)),
  );
  const accepted = [];
  const rejected = [];

  function snapshot() {
    return {
      policy,
      chainId,
      accepted: accepted.map((row) => ({ ...row })),
      rejected: rejected.map((row) => ({ ...row })),
      candidate: candidateList(baseCommitments, accepted, policy),
    };
  }

  async function apply(application) {
    const record = {
      wallet: application.wallet,
      commitment: String(application.commitment),
      nonce: String(application.nonce),
      policy: Number(application.policy ?? policy),
      chainId: Number(application.chainId ?? chainId),
    };
    const reject = (reason) => {
      const row = { ...record, status: "rejected", reason };
      rejected.push(row);
      return row;
    };

    let wallet;
    let commitment;
    try {
      wallet = normalizeWallet(application.wallet);
      commitment = normalizeCommitment(application.commitment);
    } catch {
      return reject("invalid_application");
    }
    record.wallet = wallet;
    record.commitment = commitment;

    if (record.policy !== policy) return reject("policy_mismatch");
    if (record.chainId !== chainId) return reject("chain_mismatch");
    if (typeof application.signature !== "string")
      return reject("invalid_signature");

    const signature = application.signature.toLowerCase();
    if (usedSignatures.has(signature)) return reject("replayed_signature");

    let recovered;
    try {
      recovered = await recoverEnrollmentSigner({
        ...application,
        wallet,
        commitment,
      });
    } catch {
      return reject("invalid_signature");
    }
    if (recovered.toLowerCase() !== wallet.toLowerCase())
      return reject("invalid_signature");

    const nonceKey = wallet.toLowerCase() + ":" + record.nonce;
    if (usedNonces.has(nonceKey)) return reject("replayed_signature");
    if (applications.has(wallet.toLowerCase())) return reject("duplicate_wallet");
    if (flagged.has(wallet.toLowerCase())) {
      usedSignatures.add(signature);
      usedNonces.add(nonceKey);
      applications.set(wallet.toLowerCase(), "rejected");
      return reject("flagged_wallet");
    }
    if (acceptedCommitments.has(commitment)) {
      usedSignatures.add(signature);
      usedNonces.add(nonceKey);
      applications.set(wallet.toLowerCase(), "rejected");
      return reject("duplicate_commitment");
    }

    usedSignatures.add(signature);
    usedNonces.add(nonceKey);
    applications.set(wallet.toLowerCase(), "accepted");
    acceptedCommitments.add(commitment);
    const row = {
      ...record,
      status: "accepted",
      reason: "unscreened_wallet",
    };
    accepted.push(row);
    return row;
  }

  return { apply, snapshot, flagged };
}

export function candidateList(baseCommitments, accepted, policy = ENROLLMENT_POLICY) {
  const commitments = baseCommitments.map((commitment) => String(commitment));
  for (const row of accepted) {
    const commitment = String(row.commitment);
    if (!commitments.includes(commitment)) commitments.push(commitment);
  }
  return { policy, commitments };
}

export function candidateTuple(list) {
  return rebuild(list).tuple.map(String);
}

export function publicApplication(application) {
  return {
    wallet: application.wallet,
    commitment: String(application.commitment),
    nonce: String(application.nonce),
    policy: Number(application.policy),
    chainId: Number(application.chainId),
    signature: application.signature,
  };
}
