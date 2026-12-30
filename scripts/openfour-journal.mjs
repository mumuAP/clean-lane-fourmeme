import { keccak256, toUtf8Bytes, Transaction } from "ethers";
import fs from "node:fs";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
export const read = (f) => JSON.parse(fs.readFileSync(f));
export const save = (f, o) => {
  fs.writeFileSync(
    f + ".next",
    JSON.stringify(o, (_, v) => (typeof v === "bigint" ? String(v) : v), 2) +
      "\n",
  );
  fs.renameSync(f + ".next", f);
};
export async function receipt(p, hash) {
  for (let n = 0; n < 90; n++) {
    const r = await p.getTransactionReceipt(hash);
    if (r) {
      assert.equal(r.status, 1, "Reverted " + hash);
      return r;
    }
    await sleep(1000);
  }
  throw Error("Unconfirmed " + hash);
}
export async function submit(wallet, file, label, req, price) {
  const p = wallet.provider;
  assert.equal(BigInt(await p.send("eth_chainId", [])), 97n);
  const data = req.data ?? "0x",
    to = req.to ?? null,
    value = BigInt(req.value ?? 0);
  const digest = keccak256(
    toUtf8Bytes([wallet.address, to, value, data].join("/")),
  );
  const journal = fs.existsSync(file) ? read(file) : {};
  const key = label ?? digest;
  let entry = journal[key];
  if (entry) assert.equal(entry.digest, digest, "Intent changed: " + key);
  else {
    const gasLimit =
      ((await p.estimateGas({ from: wallet.address, data, to, value })) *
        135n) /
      100n;
    const nonce = Number(
      await p.send("eth_getTransactionCount", [wallet.address, "pending"]),
    );
    assert(
      gasLimit * price + value <= (await p.getBalance(wallet.address)),
      "Insufficient test funds",
    );
    assert(
      gasLimit < 16000000n &&
        value <= 10000000000000000n &&
        price <= 1000000000n,
    );
    entry = { digest, nonce, gasLimit, price, from: wallet.address, value };
  }
  const signed = await wallet.signTransaction({
    chainId: 97,
    type: 0,
    to,
    data,
    value,
    nonce: entry.nonce,
    gasLimit: BigInt(entry.gasLimit),
    gasPrice: BigInt(entry.price),
  });
  const hash = keccak256(signed);
  if (entry.hash) {
    assert.equal(entry.hash, hash);
    if (await p.getTransaction(hash)) return receipt(p, hash);
    assert.equal(
      Number(
        await p.send("eth_getTransactionCount", [wallet.address, "pending"]),
      ),
      entry.nonce,
      "Reconcile previous transaction",
    );
  } else {
    journal[key] = { ...entry, hash };
    save(file, journal);
  }
  assert.equal(Transaction.from(signed).chainId, 97n);
  await p.send("eth_sendRawTransaction", [signed]);
  return receipt(p, hash);
}
