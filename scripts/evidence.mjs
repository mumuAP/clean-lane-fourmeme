import assert from "node:assert/strict";
import { Contract, Interface, keccak256, getAddress, parseEther } from "ethers";
export const coreNames = [
  "CleanLaneVerifier",
  "CleanLaneBadgeVerifier",
  "CleanLaneTradeModule",
  "CleanLaneCustomData",
];
export const names = ["PoseidonT3", "IndependentLaneLab", ...coreNames];
export const evidenceFile = "web/public/testnet.json";
const abi = new Interface([
  "event Decision(uint8 indexed scenario,address indexed trader,uint256 indexed nullifier,uint256 amount,uint256 spent,uint256 proofRoot,uint256 currentRoot,uint16 totalBps)",
  "function demonstrate(bytes proof)",
]);
export async function exact(name, record) {
  const url = "https://sourcify.dev/server/v2/contract/97/" + record.address;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (res.status === 404) return false;
  assert(res.ok, name + " Sourcify HTTP " + res.status);
  const m = await res.json();
  assert.equal(getAddress(m.address), record.address);
  assert.equal(Number(m.chainId), 97);
  return (
    m.match === "exact_match" &&
    m.runtimeMatch === "exact_match" &&
    m.creationMatch === "exact_match"
  );
}
export async function verifyReceipts(provider, e) {
  assert.equal(e.chainId, 97);
  assert.equal(BigInt(await provider.send("eth_chainId", [])), 97n);
  const seen = new Set();
  async function receipt(id) {
    assert.match(id, /^0x[0-9a-f]{64}$/i);
    assert(!seen.has(id), "Repeated transaction");
    seen.add(id);
    const r = await provider.getTransactionReceipt(id);
    assert(r && r.status === 1 && r.hash === id, "Missing or reverted receipt");
    assert.equal(r.from, e.operator);
    return r;
  }
  for (const name of names) {
    const rec = e.contracts[name];
    const r = await receipt(rec.tx);
    assert.equal(r.contractAddress, rec.address);
    const code = await provider.getCode(rec.address);
    assert(
      code !== "0x" && keccak256(code) === rec.codeHash,
      name + " bytecode mismatch",
    );
  }
  const lab = e.contracts.IndependentLaneLab.address;
  const state = new Contract(
    lab,
    [
      "function operator() view returns (address)",
      "function scopeToken() view returns (address)",
      "function phase() view returns (uint256)",
      "function trade() view returns (address)",
      "function data() view returns (address)",
      "function verifier() view returns (address)",
    ],
    provider,
  );
  assert.equal(await state.operator(), e.operator);
  assert.equal(await state.scopeToken(), lab);
  assert.equal(await state.phase(), 3n);
  assert.equal(await state.trade(), e.contracts.CleanLaneTradeModule.address);
  assert.equal(await state.data(), e.contracts.CleanLaneCustomData.address);
  assert.equal(await state.verifier(), e.contracts.CleanLaneVerifier.address);
  const init = await receipt(e.configure);
  assert.equal(init.to, lab);
  assert.equal(e.transactions.length, 3);
  let nf, root;
  const traders = new Set();
  for (const [i, id] of e.transactions.entries()) {
    const r = await receipt(id);
    assert.equal(r.to, lab);
    const tx = await provider.getTransaction(id);
    assert(
      tx &&
        tx.chainId === 97n &&
        tx.value === 0n &&
        tx.data.startsWith(abi.getFunction("demonstrate").selector),
    );
    const events = r.logs.filter(
      (l) =>
        l.address === lab && l.topics[0] === abi.getEvent("Decision").topicHash,
    );
    assert.equal(events.length, 1);
    const d = abi.parseLog(events[0]).args;
    assert.equal(d.scenario, BigInt(i + 1));
    assert.equal(d.amount, parseEther(["6000", "4000", "1"][i]));
    assert.equal(d.spent, parseEther("6000"));
    assert.equal(d.totalBps, i === 0 ? 100n : 10000n);
    nf ??= d.nullifier;
    root ??= d.proofRoot;
    assert(nf !== 0n && nf === d.nullifier && root === d.proofRoot);
    assert.equal(d.proofRoot !== d.currentRoot, i === 2);
    traders.add(d.trader);
  }
  assert.equal(traders.size, 3);
}
export async function verifySourcify(e) {
  for (const name of coreNames) {
    assert(
      await exact(name, e.contracts[name]),
      name + " needs creation and runtime exact_match",
    );
    console.log(name, "exact_match");
  }
}
