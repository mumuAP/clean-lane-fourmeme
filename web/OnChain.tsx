import { useEffect, useState, useRef } from "react";
import {
  encodeFunctionData,
  parseAbi,
  encodeAbiParameters,
  parseAbiParameters,
  decodeFunctionResult,
  formatEther,
  toHex,
  parseEther,
} from "viem";
import { groth16 } from "snarkjs";
import { buy, hash } from "./protocol.mjs";
import { demoIdentity, checkList } from "./clean-set.mjs";
import FourMemeHistory from "./FourMemeHistory";
import Enrollment from "./Enrollment";
import Replay from "./Replay";
const base = import.meta.env.BASE_URL;
async function get(asset: string) {
  const res = await fetch(base + asset);
  if (!res.ok) throw Error("Snapshot unavailable");
  return res.json();
}
let m: typeof import("./public/openfour-v2.json");
let list: typeof import("./public/clean-set.json");
let legacy: typeof import("./public/testnet.json");
const scan = "https://testnet.bscscan.com/";
const rpcUrls = [
  "https://bsc-testnet-rpc.publicnode.com",
  "https://bsc-testnet.drpc.org",
];
const functions: string[] = [
  "function current() view returns(uint256,bytes32,uint32,uint32)",
  "function eta() view returns(uint256)",
  "function approvals() view returns(uint256)",
  "function pending() view returns(uint256,bytes32,uint32,uint32)",
  "function cap() view returns(uint256)",
  "function nullifierSpent(uint256) view returns(uint256)",
  "function verifyProof(uint256[2],uint256[2][2],uint256[2],uint256[7]) view returns(bool)",
  "function estimateBuy(address,address,uint256,uint256,bytes) returns(uint256,uint256,uint256,uint256,uint256,uint256)",
  "function buy(address,uint256,uint256,uint256,bytes) payable",
];
const abi = parseAbi(functions);
const code = (functionName: string, args: any[]) =>
  encodeFunctionData({ abi, functionName, args });
async function rpc(method: string, params: any[] = []) {
  for (const url of rpcUrls) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(6500),
      });
      const data = await res.json();
      if (res.ok && data.result != null) return data.result;
    } catch {}
  }
  throw Error("RPC unavailable or call rejected. No result confirmed.");
}
async function read(
  to: string,
  name: string,
  args: any[] = [],
  block = "latest",
): Promise<any> {
  const data = await rpc("eth_call", [{ to, data: code(name, args) }, block]);
  return decodeFunctionResult({ abi, functionName: name, data });
}
const short = (s: string) => s.slice(0, 8) + "…" + s.slice(-6);
const wallet = () => (window as any).ethereum;
const unit = parseEther("100");
async function state() {
  if (BigInt(await rpc("eth_chainId")) !== 97n) throw Error("Wrong network");
  const block = await rpc("eth_blockNumber");
  const member = demoIdentity(1);
  const nf = hash(BigInt(m.token), member.secretScalar);
  const [set, cap, used, eta, pending, votes] = await Promise.all([
    read(m.governor, "current", [], block),
    read(m.data, "cap", [], block),
    read(m.data, "nullifierSpent", [nf], block),
    read(m.governor, "eta", [], block),
    read(m.governor, "pending", [], block),
    read(m.governor, "approvals", [], block),
  ]);
  const clean = checkList(list, set);
  for (const leg of m.legs) {
    const r = await rpc("eth_getTransactionReceipt", [leg.tx]);
    if (
      r.status !== "0x1" ||
      r.to.toLowerCase() !== m.core.toLowerCase() ||
      Number(r.blockNumber) !== leg.block
    )
      throw Error("Receipt mismatch");
  }
  return {
    clean,
    cap: BigInt(cap),
    used: BigInt(used),
    eta,
    pending,
    votes,
    block: Number(block),
  };
}
type Snapshot = Awaited<ReturnType<typeof state>>;
type Order = {
  account: string;
  data: string;
  max: bigint;
  cost: bigint;
  fee: bigint;
  gas: bigint;
  chainId: string;
};

const JUDGE_TRADER = "0x000000000000000000000000000000000000dEaD";
const JUDGE_OTHER = "0x000000000000000000000000000000000000bEEF";
type Check = {
  label: string;
  detail: string;
  result: string;
  ok: boolean | null;
};
const pct = (fee: bigint, curve: bigint) =>
  curve === 0n ? null : Number((fee * 10000n) / curve) / 100;
const tnbnb = (v: bigint) =>
  Number(formatEther(v)).toLocaleString("en-US", {
    useGrouping: false,
    maximumSignificantDigits: 4,
  });
export default function OnChain() {
  const seen = useRef(new Set<string>());
  const [reuse, warn] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [live, setLive] = useState<Snapshot>(),
    [busy, setBusy] = useState(""),
    [note, report] = useState(""),
    [account, setAccount] = useState(""),
    [order, preview] = useState<Order>(),
    [tx, setTx] = useState(""),
    [checks, setChecks] = useState<Check[]>();
  async function run(label: string, work: () => Promise<void>) {
    setBusy(label);
    report("");
    try {
      await work();
    } catch (e) {
      preview(undefined);
      report(e instanceof Error ? e.message.slice(0, 120) : "Request failed.");
    } finally {
      setBusy("");
    }
  }
  async function refresh() {
    [m, list, legacy] = (await Promise.all(
      ["openfour-v2.json", "clean-set.json", "testnet.json"].map(get),
    )) as [typeof m, typeof list, typeof legacy];
    if (
      m.chainId !== 97 ||
      m.core !== "0xbbBC8CB0C763960c40d8978828CfeDa527B190FA" ||
      m.token !== "0x5e85f46850ca192db32e5efdc7437271d2e2eade"
    )
      throw Error("Unexpected deployment");
    setLoaded(true);
    setLive(undefined);
    preview(undefined);
    setLive(await state());
  }
  useEffect(() => {
    void run("Checking chain 97", refresh);
    const reset = () => {
      setAccount("");
      preview(undefined);
    };
    const w = wallet();
    w?.on?.("chainChanged", reset);
    w?.on?.("accountsChanged", reset);
    return () => {
      w?.removeListener?.("chainChanged", reset);
      w?.removeListener?.("accountsChanged", reset);
    };
  }, []);
  async function confirmWallet(connect = false) {
    const w = wallet();
    if (!w)
      throw Error("No browser wallet detected. You can still verify a proof.");
    const [a] = await w.request({
      method: connect ? "eth_requestAccounts" : "eth_accounts",
    });
    if (!a || BigInt(await w.request({ method: "eth_chainId" })) !== 97n)
      throw Error("Select BSC Testnet (97) in your wallet.");
    if (!connect && a !== account)
      throw Error("Account changed. Connect again.");
    return a;
  }
  async function prove(trade: boolean) {
    preview(undefined);
    const addr = trade ? await confirmWallet() : account || m.legs[0].trader;
    const key = addr.toLowerCase();
    warn(
      seen.current.has(key) ||
        m.legs.some((l) => l.trader.toLowerCase() === key),
    );
    seen.current.add(key);
    const checked = await state();
    setLive(checked);
    const input = buy(
      demoIdentity(1),
      checked.clean,
      BigInt(m.token),
      addr,
      unit,
    );
    const path = import.meta.env.BASE_URL + "zk/cleanLane";
    const { proof, publicSignals } = await groth16.fullProve(
      input,
      path + ".wasm",
      path + "_final.zkey",
    );
    const args = JSON.parse(
      "[" + (await groth16.exportSolidityCallData(proof, publicSignals)) + "]",
    );
    if (
      !(await read(
        legacy.contracts.CleanLaneVerifier.address,
        "verifyProof",
        args,
      ))
    )
      throw Error("Verifier rejected the proof.");
    report(
      "Groth16 verified on chain 97 via eth_call. No transaction required.",
    );
    if (!trade) return;
    if (checked.used + unit > checked.cap)
      throw Error("Shared demo quota exhausted.");
    if (Date.now() >= m.end * 1000) throw Error("Early window closed.");
    const payload = encodeAbiParameters(
      parseAbiParameters("uint256[2],uint256[2][2],uint256[2],uint256[7]"),
      args,
    );
    const [, fee, cost, , amount] = await read(m.tools, "estimateBuy", [
      m.token,
      addr,
      unit,
      0n,
      payload,
    ]);
    if (cost <= 0n || amount !== unit) throw Error("Incomplete quote.");
    const max = (cost * 101n + 99n) / 100n;
    if (max > parseEther("0.001"))
      throw Error("Quote exceeds the test budget.");
    const data = code("buy", [m.token, unit, max, 0n, payload]);
    const request = { from: addr, to: m.core, value: toHex(max), data };
    await rpc("eth_call", [request, "latest"]);
    const gas =
      BigInt(await rpc("eth_estimateGas", [request])) *
      BigInt(await rpc("eth_gasPrice"));
    preview({ account: addr, max, cost, fee, data, gas, chainId: "0x61" });
    report("Simulation passed. Review the quote before opening your wallet.");
  }

  // Read-only judge checks: quotes come from OpenFour Tools via eth_call and
  // buys are simulated with eth_call. Nothing is signed or sent.
  async function judgeChecks() {
    setChecks(undefined);
    const checked = await state();
    setLive(checked);
    const path = import.meta.env.BASE_URL + "zk/cleanLane";
    const proveAs = async (identity: number, trader: string, amount: bigint) => {
      const input = buy(
        demoIdentity(identity),
        checked.clean,
        BigInt(m.token),
        trader,
        amount,
      );
      const { proof, publicSignals } = await groth16.fullProve(
        input,
        path + ".wasm",
        path + "_final.zkey",
      );
      const args = JSON.parse(
        "[" + (await groth16.exportSolidityCallData(proof, publicSignals)) +"]",
      );
      if (
        !(await read(
          legacy.contracts.CleanLaneVerifier.address,
          "verifyProof",
          args,
        ))
      )
        throw Error("Verifier rejected a freshly generated proof.");
      return encodeAbiParameters(
        parseAbiParameters("uint256[2],uint256[2][2],uint256[2],uint256[7]"),
        args,
      );
    };
    const quote = async (trader: string, amount: bigint, payload: string) => {
      const [curve, fee, pays, , got] = (await read(m.tools, "estimateBuy", [
        m.token,
        trader,
        amount,
        0n,
        payload,
      ])) as bigint[];
      return { curve, fee, pays, got, rate: pct(fee, curve) };
    };
    // Returns "succeeds", "reverts" or "unconfirmed" so an RPC failure is
    // never reported as a contract rejection.
    const simulateBuy = async (
      trader: string,
      amount: bigint,
      payload: string,
      value: bigint,
    ) => {
      const data = code("buy", [m.token, amount, value, 0n, payload]);
      for (const url of rpcUrls) {
        try {
          const res = await fetch(url, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: 1,
              method: "eth_call",
              params: [
                { from: trader, to: m.core, value: toHex(value), data },
                "latest",
              ],
            }),
            signal: AbortSignal.timeout(6500),
          });
          const body = await res.json();
          if (body.result != null) return "succeeds";
          if (
            body.error &&
            /revert/i.test(String(body.error.message) + String(body.error.data))
          )
            return "reverts";
        } catch {}
      }
      return "unconfirmed";
    };
    const out: Check[] = [];
    const pub = await quote(JUDGE_TRADER, unit, "0x");
    const pubOk = await simulateBuy(JUDGE_TRADER, unit, "0x", pub.pays * 2n);
    out.push({
      label: "Public buy, no proof, 100 CLV2",
      detail: `OpenFour quotes ${tnbnb(pub.pays)} tBNB including a ${tnbnb(pub.fee)} tBNB fee. Simulated Core buy ${pubOk}.`,
      result: pub.rate === null ? "Rejected" : pub.rate.toFixed(2) + "% fee",
      ok: pub.rate === null ? false : null,
    });
    const member = await proveAs(1, JUDGE_TRADER, unit);
    const mem = await quote(JUDGE_TRADER, unit, member);
    const memSim = await simulateBuy(JUDGE_TRADER, unit, member, mem.pays * 2n);
    const memOk = mem.curve > 0n && memSim === "succeeds";
    out.push({
      label: "Clean-set member, fresh proof, 100 CLV2",
      detail: `Proof generated in this browser for public demo identity #2 and bound to the trader and amount. OpenFour quotes ${tnbnb(mem.pays)} tBNB including a ${tnbnb(mem.fee)} tBNB fee. Simulated Core buy ${memSim}.`,
      result: mem.rate === null ? "Rejected" : mem.rate.toFixed(2) + "% fee",
      ok: memOk,
    });
    const moved = await quote(JUDGE_OTHER, unit, member);
    const movedSim = await simulateBuy(
      JUDGE_OTHER,
      unit,
      member,
      (mem.pays || pub.pays) * 2n,
    );
    out.push({
      label: "Same proof submitted by a different trader",
      detail: `The proof names its trader, so copying it to another address does not carry the discount. Simulated Core buy ${movedSim}.`,
      result: moved.curve === 0n ? "Rejected" : "Accepted",
      ok: moved.curve === 0n,
    });
    const spent = await proveAs(0, JUDGE_TRADER, unit);
    const ex = await quote(JUDGE_TRADER, unit, spent);
    const exSim = await simulateBuy(
      JUDGE_TRADER,
      unit,
      spent,
      (mem.pays || pub.pays) * 2n,
    );
    out.push({
      label: "Valid proof from the identity that spent its quota",
      detail: `Public demo identity #1 bought 6,000 + 4,000 CLV2 in the recorded trades. Its proof still verifies, but the shared 10,000 CLV2 quota is used up. Simulated Core buy ${exSim}.`,
      result: ex.curve === 0n ? "Rejected" : "Accepted",
      ok: ex.curve === 0n,
    });
    const junk = "0x" + "11".repeat(480);
    const bad = await quote(JUDGE_TRADER, unit, junk);
    const badSim = await simulateBuy(
      JUDGE_TRADER,
      unit,
      junk,
      (mem.pays || pub.pays) * 2n,
    );
    out.push({
      label: "Malformed proof",
      detail: `Random bytes in place of a proof do not earn the discount. Simulated Core buy ${badSim}.`,
      result: bad.curve === 0n ? "Rejected" : "Accepted",
      ok: bad.curve === 0n,
    });
    setChecks(out);
    report(
      "Five read-only checks finished on chain 97. No wallet, signature or transaction.",
    );
  }
  async function send() {
    if (!order || order.account !== (await confirmWallet()))
      throw Error("Refresh the quote.");
    const req = {
      from: account,
      to: m.core,
      value: toHex(order.max),
      data: order.data,
      chainId: order.chainId,
    };
    await rpc("eth_call", [req, "latest"]);
    await confirmWallet();
    preview(undefined);
    const h = await wallet().request({
      method: "eth_sendTransaction",
      params: [req],
    });
    setTx(h);
    report("Submitted. Check the explorer for settlement.");
  }
  if (!loaded)
    return (
      <section>
        <h2>On-chain</h2>
        <p>{busy || note}</p>
        <button
          disabled={!!busy}
          onClick={() => run("Opening snapshot", refresh)}
        >
          Retry
        </button>
      </section>
    );
  return (
    <section id="chain" className="labCard">
      <div className="head">
        <small>BSC TESTNET / 97</small>
        <span className="dot">
          {live ? "LIVE · " + live.block : busy ? "CHECKING" : "SAVED SNAPSHOT"}
        </span>
      </div>
      <h2>OpenFour settlement</h2>
      <p>
        These trades use a developer-owned OpenFour deployment (created with the
        official fork-deploy kit). No official registration or endorsement.
      </p>
      <div className="actions">
        <a href={scan + "address/" + m.core}>Core {short(m.core)} ↗</a>
        <a href={scan + "token/" + m.token}>CLV2 {short(m.token)} ↗</a>
        <button
          disabled={!!busy}
          onClick={() => run("Reading receipts", refresh)}
        >
          Refresh
        </button>
      </div>
      <div className="trace" id="judge-path">
        <b>For judges · about two minutes, no wallet</b>
        <p className="fine">
          1. The three counters show the live clean set, the remaining shared
          quota and the governance queue. 2. Press <b>Run judge checks</b> to
          compare a public buy, a member buy, a copied proof, an exhausted
          identity and a malformed proof, all by read-only calls. 3. The
          receipts below are the recorded testnet trades. 4. The panels below
          show local enrollment, real public Four.meme mainnet trades from
          29–31 December 2026, and a counterfactual replay of those trades
          against CappedFee and the other modes.
        </p>
      </div>
      <div className="evidenceCounts">
        <div>
          <strong>{live ? live.clean.size : list.commitments.length}</strong>
          {live ? "Members · root checked" : "Published list · unconfirmed"}
        </div>
        <div>
          <strong>{live ? formatEther(live.cap - live.used) : "—"}</strong>CLV2
          left · shared demo #2
        </div>
        <div>
          <strong>
            {live
              ? live.pending[0] === 0n
                ? "Empty"
                : String(live.votes) + " / 2"
              : "—"}
          </strong>
          {live?.eta
            ? "Queued until " + new Date(Number(live.eta) * 1000).toUTCString()
            : "Governance queue"}
        </div>
      </div>
      <div className="row">
        <span>Clean set root</span>
        <code>{live ? String(live.clean.root) : "Live check unavailable"}</code>
      </div>
      <p>
        <b>Public demo identity · no privacy.</b> Anyone can use this
        credential. All buyers share one allowance. Early window ends{" "}
        {new Date(m.end * 1000).toUTCString()}.<br />
        {reuse && (
          <strong>
            Address reused in this session or in the recorded trades.{" "}
          </strong>
        )}
        {account && "Your connected wallet exposes its public history. "}
        One identity links repeated buys. A distinctive amount can narrow the
        crowd. This demo uses a round 100 CLV2 order. Published credentials
        provide no anonymity, even with a matching root.
      </p>
      <div className="actions">
        <button
          disabled={!!busy || !live}
          onClick={() => run("Running read-only checks", judgeChecks)}
        >
          Run judge checks
        </button>
        <button
          disabled={!!busy || !live}
          onClick={() => run("Proving and checking", () => prove(false))}
        >
          Verify a fresh proof
        </button>
        <button
          disabled={!!busy || !live}
          onClick={() =>
            run("Checking wallet", async () => {
              preview(undefined);
              setAccount(await confirmWallet(true));
            })
          }
        >
          {account ? short(account) : "Connect test wallet"}
        </button>
        {account && (
          <button
            disabled={!!busy || !live}
            onClick={() => run("Simulating buy", () => prove(true))}
          >
            Preview 100 CLV2
          </button>
        )}
      </div>
      {order && (
        <div className="trace">
          <b>
            100 CLV2 · {formatEther(order.cost)} tBNB including{" "}
            {formatEther(order.fee)} fee
          </b>
          <p>
            Maximum payment {formatEther(order.max)} tBNB (+1%). Estimated
            network gas {formatEther(order.gas)} tBNB extra.
          </p>
          <button
            disabled={!!busy}
            onClick={() => run("Waiting for wallet", send)}
          >
            Confirm testnet buy
          </button>
        </div>
      )}
      {checks && (
        <div className="trace" id="judge-checks">
          <b>Judge checks · read-only eth_call on BSC testnet</b>
          <p className="fine">
            Each quote is what OpenFour Tools returns right now for a buyer
            address that holds no CLV2. A rejected proof makes the quote zero in
            this deployment, so the simulated buy is the second check. Nothing
            is signed or sent.
          </p>
          {checks.map((c) => (
            <div className="row" key={c.label}>
              <span>
                <b>{c.label}</b>
                <br />
                <small>{c.detail}</small>
              </span>
              <code>{c.result}</code>
            </div>
          ))}
        </div>
      )}
      <p role="status">{busy || note}</p>
      {tx && <a href={scan + "tx/" + tx}>View submitted transaction ↗</a>}
      <h3>{live ? "Confirmed receipts" : "Recorded trades · snapshot only"}</h3>
      {m.legs.map((l, i) => (
        <a href={scan + "tx/" + l.tx} className="row evidence" key={l.tx}>
          <span>
            {["Member A", "Member B", "Public buy", "Sell"][i]} ·{" "}
            {formatEther(BigInt(l.amount))} CLV2 · {l.bps / 100}% fee
          </span>
          <code>{short(l.tx)} ↗</code>
        </a>
      ))}
      <p className="fine">
        One additional token exceeded the shared quota. The call reverted in
        simulation. No failed transaction was sent.
      </p>
      <a href={scan + "tx/" + m.txs.activate}>Governance activation ↗</a>
      <Enrollment />
      <FourMemeHistory />
      <Replay />
    </section>
  );
}
