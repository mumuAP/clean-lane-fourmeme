import { useState, useEffect } from "react";
import { groth16 } from "snarkjs";
import { group, tree, buy, stealth } from "./protocol.mjs";
import { get, short, prove } from "./proofs";

const attackNames = [
  "Sybil Wallet Switch",
  "Front-run trader Binding Tamper",
  "Expired / Forged Merkle Root",
  "Malicious ASP False-Ban Fallback",
];
type Attack = {
  title: string;
  details: string;
  blocked: boolean;
  evidence: string;
};
async function simulateAttack(i: number): Promise<Attack> {
  const { id, leaves, clean } = group();
  const [a, b, asset] = stealth().wallets.map((w) => w.stealthAddress);
  const token = BigInt(asset);
  const units = 10n ** 18n;
  const rotated = tree(leaves.slice(1));
  if (i === 3) {
    const included = clean.indexOf(id.commitment) >= 0,
      excluded = rotated.indexOf(id.commitment) < 0;
    return {
      title: "The buyer can still trade",
      details:
        "The curator removed the buyer from the clean set. The buyer can still submit an order without a proof and pay the public fee, or wait for a lower fee. Normal trading limits still apply.",
      blocked: included && excluded,
      evidence:
        "Member index " +
        clean.indexOf(id.commitment) +
        " → " +
        rotated.indexOf(id.commitment) +
        " · public route",
    };
  }
  const first = await prove(buy(id, clean, token, a, 6000n * units));
  if (i === 0) {
    const second = await prove(buy(id, clean, token, b, 5000n * units));
    const same = first.p[0] === second.p[0];
    const spent = BigInt(first.p[6]),
      requested = BigInt(second.p[6]);
    return {
      title: "One identity across two wallets",
      details:
        "Both proofs verify. The second wallet requests more than the 4,000 tokens left. Only the first fill counts toward the discount.",
      blocked:
        first.p[3] !== second.p[3] &&
        same &&
        spent + requested > 10000n * units,
      evidence:
        "Shared nullifier " + short(first.p[0]) + " · 6,000 + 5,000 > 10,000",
    };
  }
  const changed = first.p.slice();
  if (i === 1) {
    changed[3] = BigInt(b).toString();
    const ok = await groth16.verify(first.vk, changed, first.proof);
    return {
      title: "Copied proof, different trader",
      details:
        "The original proof verified. Replacing the trader with wallet B changes a public input. The verifier checks the modified statement again.",
      blocked: !ok,
      evidence: "Groth16 verification after edit · " + String(ok),
    };
  }
  changed[1] = String(rotated.root);
  const fresh = first.p[1] === changed[1];
  const forged = await groth16.verify(first.vk, changed, first.proof);
  return {
    title: "Root outside the accepted window",
    details:
      "The old proof still verifies for its original root. This run accepts only the latest root. Substituting the new root into the old proof also fails.",
    blocked: !fresh && !forged,
    evidence:
      "Current root · " +
      String(fresh) +
      " / forged proof verified · " +
      String(forged),
  };
}
export function AttackLab() {
  const [which, pick] = useState(-1),
    [report, show] = useState<Attack>(),
    [running, spin] = useState(false),
    [error, fail] = useState(false);
  async function launch(i: number) {
    pick(i);
    spin(true);
    fail(false);
    show(undefined);
    try {
      show(await simulateAttack(i));
    } catch {
      fail(true);
    } finally {
      spin(false);
    }
  }
  return (
    <section id="attacks" className="labCard">
      <div className="head">
        <small>SECURITY &nbsp; / &nbsp; BLOCK 0</small>
        <span className="dot">LOCAL</span>
      </div>
      <h2>Attack &amp; Cheating Lab</h2>
      <p>
        Each run uses fresh demo data. Groth16 checks run in this browser. The
        fee and root policies are simulated separately from your buyer session.
      </p>
      <div className="attackGrid">
        <div className="attackButtons">
          {attackNames.map((n, i) => (
            <button
              key={n}
              disabled={running}
              aria-pressed={i === which}
              onClick={() => launch(i)}
            >
              <span>0{i + 1}</span>
              {n}
            </button>
          ))}
        </div>
        <div className="trace" aria-live="polite">
          {report ? (
            <>
              <small>
                {!report.blocked
                  ? "UNEXPECTED RESULT"
                  : which === 3
                    ? "DISCOUNT UNAVAILABLE · PUBLIC ROUTE OPEN"
                    : "DISCOUNT DENIED"}
              </small>
              <h3>{report.title}</h3>
              <p>{report.details}</p>
              <code>{report.evidence}</code>
              {report.blocked && (
                <div className="head">
                  <span>Public route · simulated</span>
                  <em>100% fee</em>
                </div>
              )}
            </>
          ) : (
            <>
              <small>
                {running
                  ? "RUNNING CHECKS"
                  : error
                    ? "CHECK INCOMPLETE"
                    : "TEST BENCH"}
              </small>
              <h3>
                {running
                  ? attackNames[which]
                  : error
                    ? "Verification unavailable"
                    : "Can a second wallet reset the cap?"}
              </h3>
              <p>
                {running
                  ? "Computing the result locally…"
                  : error
                    ? "Retry after checking your connection. No result was recorded."
                    : "Run a scenario to see which check denies a discount and what the buyer would pay."}
              </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
type Evidence = {
  chainId: number;
  status: string;
  checkedAt: string;
  contracts: Record<string, { address: string; tx: string }>;
  transactions: string[];
};
const modules = [
  "CleanLaneVerifier",
  "CleanLaneBadgeVerifier",
  "CleanLaneTradeModule",
  "CleanLaneCustomData",
];
export function EvidencePanel() {
  const [data, save] = useState<Evidence>(),
    [error, fail] = useState(false);
  useEffect(() => {
    get("testnet.json")
      .then((m: Evidence) => {
        const pending =
          m.status === "pending" &&
          !m.transactions.length &&
          !Object.keys(m.contracts).length;
        const ready =
          m.status === "verified" &&
          modules.every((n) =>
            /^0x[0-9a-f]{40}$/i.test(m.contracts[n]?.address),
          ) &&
          m.transactions.length === 3 &&
          m.transactions.every((tx) => /^0x[0-9a-f]{64}$/i.test(tx));
        if (m.chainId !== 97 || (!pending && !ready)) throw Error();
        save(m);
      })
      .catch(() => fail(true));
  }, []);
  const ready = data?.status === "verified";
  return (
    <section id="evidence" className="labCard">
      <div className="head">
        <small>PUBLIC EVIDENCE &nbsp; / &nbsp; CHAIN 97</small>
        <span className="dot">
          {error
            ? "UNAVAILABLE"
            : ready
              ? "VERIFIED SNAPSHOT"
              : data
                ? "PENDING"
                : "LOADING"}
        </span>
      </div>
      <h2>Live Testnet Evidence</h2>
      <p>
        Earlier v1 records: independent contract decisions at a fixed launch
        offset, with no token settlement. The later CLV2 launch settled real
        test trades on our developer-owned OpenFour deployment; open the
        On-chain tab to read them live. No official registration is claimed.
      </p>
      {error ? (
        <em>Unable to load the evidence file. No verification claim.</em>
      ) : !data ? (
        <p>Reading the evidence file…</p>
      ) : ready ? (
        <>
          <p>
            Snapshot checked {data.checkedAt}. Run{" "}
            <code>npm run verify:live</code> to recheck the public records.
          </p>
          {modules.map((n) => (
            <div key={n} className="row evidence">
              <span>{n}</span>
              <a
                href={
                  "https://testnet.bscscan.com/address/" +
                  data.contracts[n].address
                }
              >
                <code>{data.contracts[n].address} ↗</code>
              </a>
              <a
                href={
                  "https://sourcify.dev/server/v2/contract/97/" +
                  data.contracts[n].address
                }
              >
                Sourcify · exact_match ↗
              </a>
            </div>
          ))}
          {data.transactions.map((tx, i) => (
            <a
              className="row evidence"
              key={tx}
              href={"https://testnet.bscscan.com/tx/" + tx}
            >
              {
                [
                  "Eligible · 1%",
                  "Wallet switch · 100%",
                  "Expired root · 100%",
                ][i]
              }{" "}
              <code>{short(tx)} ↗</code>
            </a>
          ))}
        </>
      ) : (
        <>
          <div className="evidenceCounts">
            <div>
              <strong>0 / 4</strong> Public modules &amp; verifiers
            </div>
            <div>
              <strong>0 / 4</strong> Sourcify exact matches
            </div>
            <div>
              <strong>0 / 3</strong> Decision receipts
            </div>
          </div>
          <p className="fine">
            Awaiting public testnet deployment and verification. No addresses or
            transaction links are available. Check with{" "}
            <code>npm run verify:live</code>.
          </p>
        </>
      )}
    </section>
  );
}
export function StockPreset({
  active,
  toggle,
  disabled,
}: {
  active: boolean;
  toggle: () => void;
  disabled: boolean;
}) {
  return (
    <section className="labCard" id="stock">
      <div className="head">
        <small>PRESET STUDY &nbsp; / &nbsp; SYNTHETIC</small>
        <span className="dot">{active ? "4STOCK" : "LANE"}</span>
      </div>
      <h2>4STOCK quote scenario</h2>
      <p>
        Buy DEMO tokens with a synthetic BNC4 quote. A fresh address separates
        the order from a treasury, but the public nullifier links discounted
        buys under one 1% quota.
      </p>
      <p className="fine">
        In a Stock4 launch, follow MemePoolCreated after graduation. Only one
        pool is active per meme. A switch to bStock replaces the quote without
        a second migration event. This simulation sends no orders.
      </p>
      <button disabled={disabled} onClick={toggle}>
        {active
          ? "Start a fresh LANE session"
          : "Try 4STOCK with a fresh identity"}{" "}
        →
      </button>
    </section>
  );
}
