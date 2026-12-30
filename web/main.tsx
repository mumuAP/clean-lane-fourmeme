import { useState, useEffect, useRef, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { groth16 } from "snarkjs";
import { group, tree, buy, badge, stealth, hash } from "./protocol.mjs";
import "./style.css";

const Chain = lazy(() => import("./OnChain"));
const base = import.meta.env.BASE_URL;
const repo = "https://github.com/mumuAP/clean-lane-fourmeme";
const doc = "https://github.com/four-meme-community/openfour-docs";
const demo = new URLSearchParams(location.search).get("demo");
const ladder = [100, 50, 25, 15, 10, 5, 1];
const signals = [
  "nullifierHash",
  "cleanSetRoot",
  "scope",
  "trader",
  "token",
  "chainId",
  "quoteAmount",
];
const captions = [
  "The launch wall charges a bot and an unproven human the same fee.",
  "A curator excludes known clusters. Only the other nine commitments enter the tree.",
  "Prove membership locally. Inspect the seven public signals and measured time.",
  "Follow the fee staircase. Both unproven traders pay the wall while a valid proof pays 1%.",
  "Two fresh addresses use one allowance. A copy-bot can match their public nullifier.",
  "Compare perspectives, inspect the supporter proof and check the local fork evidence.",
];
const addresses = [
  ["Registry", "0xE5014c0616e528B0ABF7CC120A58032c1FbE7060"],
  ["FeeRouter", "0x5BEA99298A6E731897ef2516EafC1f0289e0cc87"],
  ["Core", "0xd6DAC7815A3B007822E0829bcDB3f193041285Db"],
  ["CreateDeployer", "0x8B67c37f17856B13Ff86A33Cc5386bC0A589D37B"],
  ["Tools", "0xdECbE01E91A3c0Abf841d3E32c1587a3b62E38c6"],
];
const roles = ["Chain observer / copy-bot", "Clean buyer", "Public auditor"];
const notes = [
  "Sees the trader, amount, timing, root, fee and nullifier. Repeated nullifiers link stealth buys for this token. The proof hides which member bought. Gas funding can expose the owner.",
  "Knows the identity, path and one-time recipients. Other members’ secrets stay hidden. The demo never exports private keys. A real trader needs gas.",
  "Can replay verification and check root history, cap and fee arithmetic. Cannot infer the secret from a proof or establish whether the curator screened people fairly.",
];
type Session = ReturnType<typeof group> &
  ReturnType<typeof stealth> & { token: bigint };
type Result = { p: string[]; proof: object; vk: object; ms: number };
const short = (value: unknown) =>
  String(value).length > 22
    ? String(value).slice(0, 10) + "…" + String(value).slice(-8)
    : String(value);
function Field({ name, value }: { name: string; value: unknown }) {
  return (
    <div className="row">
      <span>{name}</span>
      <code title={String(value)}>{short(value)}</code>
    </div>
  );
}
const get = async (path: string) => {
  const r = await fetch(base + path);
  if (!r.ok) throw Error("Asset unavailable");
  return r.json();
};
async function prove(input: object, isBadge = false): Promise<Result> {
  const n = isBadge ? "cleanLaneBadge" : "cleanLane",
    path = base + "zk/" + n;
  const vk = await get(
    "zk/" + (isBadge ? "badge_" : "") + "verification_key.json",
  );
  const start = performance.now();
  const { proof, publicSignals: p } = await groth16.fullProve(
    input,
    path + ".wasm",
    path + "_final.zkey",
  );
  const ms = Math.round(performance.now() - start);
  if (!(await groth16.verify(vk, p, proof))) throw Error("Proof rejected");
  return { p, proof, vk, ms };
}
function Chart({ block, set }: { block: number; set: (b: number) => void }) {
  const line =
    "M40 24 H135 V103 H230 V143 H325 V159 H420 V167 H515 V175 H610 V181";
  return (
    <div className="chart" id="fees">
      <svg
        viewBox="0 0 650 202"
        role="img"
        aria-label="Launch fee falls from 100 percent to 1 percent over six blocks"
      >
        <defs>
          <linearGradient id="wash" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#ff9561" stopOpacity=".30" />
            <stop offset="1" stopColor="#ff9561" stopOpacity=".025" />
          </linearGradient>
        </defs>
        {[24, 64, 103, 143, 181].map((y) => (
          <path
            key={y}
            d={"M40 " + y + " H610"}
            stroke="#2a3539"
            strokeDasharray="4 5"
          />
        ))}
        <path d={line + " L40 181Z"} fill="url(#wash)" />
        <path d={line} stroke="#ff986a" strokeWidth="3" fill="none" />
        <path d="M40 181 H610" stroke="#62f0c6" strokeWidth="3" />
        {ladder.map((v, i) => {
          const x = 40 + 95 * i,
            y = [24, 103, 143, 159, 167, 175, 181][i];
          return (
            <g key={i}>
              <path
                d={"M" + x + " 20 V190"}
                stroke={i === block ? "#d9eeed" : "#394040"}
                strokeDasharray="3 5"
              />
              <circle
                cx={x}
                cy={y}
                r={i === block ? 7 : 4}
                fill="#ff986a"
                stroke="#131b1f"
                strokeWidth="2"
              />
              <text
                x={x + 8}
                y={y - 11}
                fill={i === block ? "white" : "#ffc2a6"}
                fontSize="15"
                fontWeight="600"
              >
                {v}%
              </text>
            </g>
          );
        })}
      </svg>
      <input
        aria-label="Block offset"
        type="range"
        min="0"
        max="6"
        value={block}
        onChange={(e) => set(+e.target.value)}
      />
      <div className="ticks">
        {ladder.map((_, i) => (
          <button
            key={i}
            className={i === block ? "selected" : ""}
            onClick={() => set(i)}
          >
            {i === 6 ? "6+" : i}
          </button>
        ))}
      </div>
    </div>
  );
}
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
function AttackLab() {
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
function EvidencePanel() {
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
        Independent contract decisions use a fixed launch offset and no token
        settlement. Only the local fork exercises the official OpenFour Core. No
        official registration is claimed.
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
function StockPreset({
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
      <h2>Stock Meme (4STOCK) Compliant Early Access</h2>
      <p>
        A fund or large holder wants to subscribe without pointing copy-traders
        to its treasury and exposing its other holdings. A one-time buyer
        address separates the order from that wallet. A proof shows membership
        in a screened set without naming the member.
      </p>
      <p className="fine">
        This example uses the same 1% cap. A public nullifier still links
        discounted buys. Screening alone establishes neither legal compliance
        nor ownership of a security. No live 4STOCK subscription.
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

function App() {
  const [onChain, view] = useState(false);
  const [stock, setStock] = useState(false);
  const [s, setS] = useState<Session>(),
    [result, setResult] = useState<Result>(),
    [badgeResult, setBadge] = useState<Result>();
  const [block, setBlock] = useState(0),
    [count, setCount] = useState(0),
    [role, setRole] = useState(0);
  const [busy, setBusy] = useState(""),
    [notice, setNotice] = useState(""),
    [test, setTest] = useState("");
  const [step, stepTo] = useState(demo ? 1 : 0),
    [playing, play] = useState(demo === "auto");
  const [constraints, setConstraints] = useState(0),
    [fork, setFork] = useState("Loading local test evidence…");
  const [graduated, graduate] = useState(false),
    [rejected, setRejected] = useState<number>();
  const lock = useRef(false);
  const fee = ladder[block],
    used = [0, 6000, 10000][count];
  useEffect(() => {
    get("zk/metadata.json").then((x) =>
      setConstraints(x.cleanLane.constraints),
    );
    get("fork.json").then((x) => setFork(x.result));
  }, []);
  function generate() {
    const wallets = stealth();
    const session = {
      ...group(),
      ...wallets,
      token: BigInt(stealth().wallets[0].stealthAddress),
    };
    setS(session);
    setResult(undefined);
    setBadge(undefined);
    setCount(0);
    setRejected(undefined);
    setNotice("");
    setTest("");
    graduate(false);
    return session;
  }
  async function run(label: string, fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(label);
    setNotice("");
    try {
      await fn();
    } catch {
      setNotice(
        "Could not verify this action. Check the assets or reset the session.",
      );
      play(false);
    } finally {
      setBusy("");
      lock.current = false;
    }
  }
  async function purchase(session: Session, i: number) {
    const amount = [6000, 4000, 1][i],
      addr = session.wallets[i].stealthAddress;
    const rebuilt = tree(session.leaves);
    if (
      rebuilt.size < 8 ||
      new Set(session.leaves).size !== session.leaves.length ||
      rebuilt.root !== session.clean.root
    )
      throw Error("Unsafe clean set");
    const r = await prove(
      buy(
        session.id,
        rebuilt,
        session.token,
        addr,
        BigInt(amount) * 10n ** 18n,
      ),
    );
    if (
      r.p[0] !== String(hash(session.token, session.id.secretScalar)) ||
      r.p[3] !== String(BigInt(addr))
    )
      throw Error();
    if (i === 0) {
      setResult(r);
      setTest("");
    }
    if ([0, 6000, 10000][i] + amount > 10000) {
      setRejected(fee);
      return;
    }
    setCount(i + 1);
  }
  async function claim(session: Session) {
    const ns = [session.id, ...session.other].map((id) =>
      hash(session.token, id.secretScalar),
    );
    const r = await prove(
      badge(
        session.id,
        tree(ns),
        session.token,
        stealth().wallets[0].stealthAddress,
      ),
      true,
    );
    if (r.p[0] === String(ns[0])) throw Error();
    setBadge(r);
  }
  function flagged() {
    const a = s ?? generate();
    try {
      buy(a.flagged, a.clean, a.token, a.wallets[0].stealthAddress, 1n);
    } catch (e) {
      if (e instanceof Error) setNotice(e.message + " · no membership path.");
    }
  }
  async function tamper(index: number) {
    if (!result) return;
    const changed = result.p.slice();
    changed[index] = String(BigInt(changed[index]) + 1n);
    const ok = await groth16.verify(result.vk, changed, result.proof);
    setTest(
      signals[index] +
        (ok ? " accepted" : " rejected · original proof unchanged"),
    );
  }
  function next() {
    if (step >= 6 || busy) return;
    const n = step + 1;
    stepTo(n);
    const id = ["", "launch", "identity", "proof", "fees", "cap", "inspector"][
      n
    ];
    if (n === 2 && !s) generate();
    if (n === 3 && !result)
      void run("Proving membership", async () => purchase(s ?? generate(), 0));
    if (n === 4) setBlock(0);
    if (n === 5) {
      setBlock(0);
      if (s && count === 1)
        void run("Checking second wallet", async () => purchase(s, 1));
    }
    if (n === 6) {
      graduate(true);
      if (s && count && !badgeResult)
        void run("Proving badge", async () => claim(s));
    }
    setTimeout(
      () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }),
      100,
    );
  }
  // Include proving time in the narration. Never move on before verification.
  const elapsed = useRef(0);
  useEffect(() => {
    elapsed.current = 0;
  }, [step]);
  useEffect(() => {
    if (!playing) return;
    const started = performance.now();
    const saveTime = () => {
      elapsed.current += performance.now() - started;
    };
    if (busy) return saveTime;
    const duration = [0, 20000, 22000, 28000, 28000, 23000, 29000][step];
    const remaining = Math.max(
      step === 6 ? 10000 : 5000,
      duration - elapsed.current,
    );
    const timer = setTimeout(() => {
      if (step < 6) next();
      else play(false);
    }, remaining);
    const interval = setInterval(
      () => {
        if (step === 4) setBlock((i) => Math.min(i + 1, 6));
        if (step === 6) setRole((i) => (i + 1) % 3);
      },
      step === 4 ? 3500 : 6000,
    );
    const scroll =
      step === 6
        ? setTimeout(
            () =>
              document
                .getElementById("integration")
                ?.scrollIntoView({ behavior: "smooth" }),
            Math.max(5000, remaining - 10000),
          )
        : 0;
    return () => {
      saveTime();
      clearTimeout(timer);
      clearInterval(interval);
      clearTimeout(scroll);
    };
  }, [playing, step, busy, count]);
  return (
    <>
      <div className="top">
        <header>
          <a href={base} className="brand">
            <img src={base + "lane.svg"} />
            Clean Lane
          </a>
          <nav onClick={() => view(false)}>
            <a href="#launch">Launch</a>
            <a href="#proof">Proof lab</a>
            <a href="#inspector">Privacy</a>
            <a href="#integration">OpenFour</a>
          </nav>
          <a className="tour" href="?demo=step">
            ▷ &nbsp; Guided tour
          </a>
        </header>
        <div className="strip">
          {onChain ? (
            "BSC Testnet only · Public demo credentials · No real funds"
          ) : (
            <>
              Real in-browser Groth16 (snarkjs) · ERC-5564 via ScopeLift ·
              OpenFour tested on a local BSC Testnet fork &nbsp; / &nbsp; Local
              simulation · No wallet or funds
            </>
          )}
        </div>
        {step > 0 && (
          <div className="guide">
            <b>{step} / 6</b>
            <span>{captions[step - 1]}</span>
            <div>
              <button onClick={() => play(!playing)}>
                {playing ? "Pause" : "Play"}
              </button>
              <button disabled={!!busy || step === 6} onClick={next}>
                Next
              </button>
              <button onClick={() => location.assign("?demo=step")}>
                Reset
              </button>
            </div>
          </div>
        )}
        {busy && (
          <div className="working" role="status">
            {busy}…
          </div>
        )}
      </div>
      <div className="switcher" role="group" aria-label="Experience">
        <button aria-pressed={!onChain} onClick={() => view(false)}>
          Simulation
        </button>
        <button
          aria-pressed={onChain}
          onClick={() => {
            play(false);
            view(true);
          }}
        >
          On-chain
        </button>
      </div>
      {onChain && (
        <main>
          <Suspense fallback={<p>Opening chain 97…</p>}>
            <Chain />
          </Suspense>
        </main>
      )}
      <main hidden={onChain}>
        <div className="lead">
          <div>
            <small>FOUR.MEME &nbsp; / &nbsp; OPENFOUR</small>
            <h1>
              Early buys, fair fees<span>.</span>
            </h1>
            <p>
              Prove you belong to a clean set. Pay the 1% base fee without
              revealing which member you are.
            </p>
          </div>
          <a className="source" href={repo}>
            View source ↗
          </a>
        </div>
        <div className="labJump">
          <a href="#stock">4STOCK preset ↓</a>
          <a href="#attacks">Attack lab ↓</a>
          <a href="#evidence">Testnet evidence ↓</a>
        </div>
        <div className="grid">
          <section id="launch">
            <div className="head">
              <h2>Anti-sniper fees</h2>
              <small className="pill">
                BLOCK {block}
                {block === 6 ? "+" : ""}
              </small>
            </div>
            <p>Move through the first six blocks to compare buyer fees.</p>
            <div className="numbers">
              <div>
                <small>● &nbsp; UNPROVEN</small>
                <strong>{fee}%</strong>
              </div>
              <div>
                <small>● &nbsp; CLEAN LANE</small>
                <strong>1%</strong>
              </div>
              <div>
                <small>FEE GAP</small>
                <strong>
                  {fee - 1}
                  <i> pp</i>
                </strong>
              </div>
            </div>
            <Chart block={block} set={setBlock} />
            <div className="hint">
              Block offset from launch &nbsp; · &nbsp; Illustrative rates
            </div>
          </section>
          <section id="identity">
            <div className="head">
              <h2>Clean association set</h2>
              <span className="dot">{s ? "READY" : "DEMO"}</span>
            </div>
            <p>
              Create a local identity and three one-time buyer addresses. Your
              secret stays in memory.
            </p>
            <div className="members">
              {Array.from({ length: 12 }, (_, i) => (
                <span
                  key={i}
                  className={i >= 9 ? "out" : i === 0 ? "me" : ""}
                  title={s && i < 9 ? String(s.leaves[i]) : undefined}
                >
                  {i === 0 ? "You" : i >= 9 ? "×" : "0" + (i + 1)}
                </span>
              ))}
            </div>
            <div className="head">
              <b>9 eligible</b>
              <em>3 excluded</em>
            </div>
            <p className="fine">
              Excluded in this demo — Smithii-style 20-wallet bundler, sybil
              cluster and developer insider.
            </p>
            <Field name="Commitment" value={s?.id.commitment ?? "—"} />
            <Field name="Clean root" value={s?.clean.root ?? "—"} />
            <button disabled={!!busy} className="cta" onClick={generate}>
              {s ? "Reset with new identity" : "Generate identity"} &nbsp; →
            </button>
            <button className="link" disabled={!!busy} onClick={flagged}>
              Try flagged identity
            </button>
            {notice && <div className="error">{notice}</div>}
          </section>
        </div>
        <StockPreset
          active={stock}
          disabled={!!busy}
          toggle={() => {
            play(false);
            setStock(!stock);
            generate();
            document.getElementById("proof")?.scrollIntoView();
          }}
        />
        <section className="breakdown">
          <div className="head">
            <h2>OpenFour fee breakdown</h2>
            <small>SIMULATION &nbsp; / &nbsp; BNB</small>
          </div>
          <p>
            All three buyers request a 1 BNB curve quote at block {block}. The
            clean column assumes a valid, in-cap proof.
          </p>
          <div className="cols">
            {[
              "Unproven sniper bot",
              "Flagged bundler",
              "Verified clean buyer",
            ].map((name, i) => {
              const rate = i === 2 ? 1 : fee;
              return (
                <article key={name}>
                  <div className="head">
                    <h3>{name}</h3>
                    <em>{rate}%</em>
                  </div>
                  <Field name="Curve quote" value="1.000" />
                  <Field name="Protocol · 0.5%" value="0.005" />
                  <Field name="Developer · 0.5%" value="0.005" />
                  <Field
                    name={"Surcharge · " + (rate - 1) * 100 + " bps"}
                    value={((rate - 1) / 100).toFixed(3)}
                  />
                  <Field
                    name="Buyer pays"
                    value={(1 + rate / 100).toFixed(3)}
                  />
                </article>
              );
            })}
          </div>
          <p className="fine">
            The full ladder requires a fork-only FeeRouter change from 1,000 to
            10,000 maxTaxBps. Native anti-sniper is off. Module fees go to a
            separate recipient.
          </p>
        </section>
        <div className="grid halves">
          <section id="proof">
            <small>01 &nbsp; / &nbsp; GROTH16</small>
            <h2>Proof lab</h2>
            <p className="fine">
              <b>Privacy check · {s ? s.leaves.length : 9} synthetic members</b>
              <br />
              Reusing a wallet exposes its history. A repeated identity links
              discounted buys even across wallets. An unusual exact amount can
              identify an order by timing.
            </p>
            <p>
              Prove membership for 6,000 {stock ? "4STOCK" : "LANE"} from wallet
              A and apply it to the local early-buy ledger at block 0.
            </p>
            <Field
              name="Constraints"
              value={constraints.toLocaleString("en-US")}
            />
            <Field
              name="Proving time"
              value={result ? result.ms + " ms" : "—"}
            />
            <button
              className="cta"
              disabled={!!busy || !!result}
              onClick={() =>
                run("Proving membership", () => purchase(s ?? generate(), 0))
              }
            >
              {result ? "✓ Proof verified" : "Generate Clean Lane proof"}
            </button>
            {result && (
              <>
                <h3>Public signals</h3>
                <div className="signals">
                  {signals.map((k, i) => (
                    <Field key={k} name={k} value={result.p[i]} />
                  ))}
                </div>
                <details>
                  <summary>Full public values</summary>
                  {signals.map((k, i) => (
                    <code key={k}>
                      {k} = {result.p[i]}
                    </code>
                  ))}
                </details>
                <div className="actions">
                  {[3, 6, 4, 5].map((i) => (
                    <button
                      disabled={!!busy}
                      key={i}
                      onClick={() => run("Checking binding", () => tamper(i))}
                    >
                      Tamper {i === 6 ? "amount" : signals[i]}
                    </button>
                  ))}
                </div>
                <em id="test">{test}</em>
              </>
            )}
          </section>
          <section id="cap">
            <small>02 &nbsp; / &nbsp; ERC-5564</small>
            <h2>One identity, one cap</h2>
            <p>
              Each early buy needs a new proof for its trader. All three use the
              same token-scoped nullifier.
            </p>
            <div className="head">
              <strong>
                {used.toLocaleString("en-US")} <i>/ 10,000</i>
              </strong>
              <b>1% of supply</b>
            </div>
            <progress value={used} max="10000" />
            {!s ? (
              <button onClick={generate} className="cta">
                Generate stealth addresses
              </button>
            ) : (
              <>
                {s.wallets.map((w, i) => (
                  <details key={i}>
                    <summary>
                      Stealth #{i + 1} · {short(w.stealthAddress)} &nbsp;{" "}
                      {i < count ? "✓" : ""}
                    </summary>
                    <code>{w.stealthAddress}</code>Ephemeral key
                    <code>{w.ephemeralPublicKey}</code>View tag {w.viewTag} ·
                    recipient verified
                  </details>
                ))}
                <details>
                  <summary>Public stealth meta-address</summary>
                  <code>{s.uri}</code>
                </details>
                <Field name="Trading nullifier" value={result?.p[0] ?? "—"} />
                {count > 0 && !graduated && (
                  <button
                    disabled={
                      !!busy ||
                      rejected !== undefined ||
                      (count === 2 && block === 6)
                    }
                    className="cta"
                    onClick={() =>
                      run("Verifying fresh trader", () => purchase(s, count))
                    }
                  >
                    {count === 1
                      ? "Buy 4,000 via B · block 0"
                      : block === 6
                        ? "Return to blocks 0–5 to test the cap"
                        : "Exceed cap via C · block " + block}
                  </button>
                )}
                {rejected !== undefined && (
                  <em>
                    Over cap · standard fee {rejected}% · allowance unchanged
                  </em>
                )}
              </>
            )}
            <p className="fine">
              A public nullifier links these trades. Rotating wallets alone
              cannot stop copy-trading.
            </p>
          </section>
        </div>
        <div className="grid halves">
          <section id="inspector">
            <small>03 &nbsp; / &nbsp; VISIBILITY</small>
            <h2>Privacy inspector</h2>
            <p>Switch perspectives to see what a proof protects.</p>
            <div className="actions">
              {roles.map((r, i) => (
                <button
                  key={i}
                  aria-pressed={role === i}
                  onClick={() => setRole(i)}
                >
                  {r}
                </button>
              ))}
            </div>
            <p className="note">{notes[role]}</p>
            <Field
              name="Public trader A"
              value={s?.wallets[0].stealthAddress ?? "—"}
            />
            <Field name="Public nullifier" value={result?.p[0] ?? "—"} />
            <p className="fine">
              The demo labels your commitment for teaching. A real buyer proves
              privately and sends only the proof and public inputs.
            </p>
          </section>
          <section id="badge">
            <small>04 &nbsp; / &nbsp; AFTER GRADUATION</small>
            <h2>Early Clean Supporter</h2>
            <p>
              Claim with a fresh address by proving that your trading nullifier
              belongs to the early-buyer tree.
            </p>
            <Field
              name="Early buyer set"
              value={count ? "1 buyer + 4 synthetic peers" : "No buy yet"}
            />
            <Field name="Trade nullifier" value={result?.p[0] ?? "—"} />
            <Field name="Badge nullifier" value={badgeResult?.p[0] ?? "—"} />
            <button
              className="cta"
              disabled={!count || !!busy || !!badgeResult}
              onClick={() =>
                graduated
                  ? run("Proving badge", () => claim(s!))
                  : graduate(true)
              }
            >
              {badgeResult
                ? "✓ Badge verified · " + badgeResult.ms + " ms"
                : graduated
                  ? "Claim badge"
                  : "Simulate graduation"}
            </button>
            <p className="fine">
              The proof omits the trading nullifier. A tiny set or reused
              funding can still identify a claimant. Graduation closes this
              session’s early buys.
            </p>
          </section>
        </div>
        <AttackLab />
        <EvidencePanel />
        <section id="integration">
          <small>05 &nbsp; / &nbsp; BSC TESTNET · 97</small>
          <h2>OpenFour integration</h2>
          <p>
            The Trade module quotes a fee before execution. CustomData records
            the fill afterwards.
          </p>
          <svg
            viewBox="0 0 700 132"
            className="flow"
            role="img"
            aria-label="OpenFour Core calls Trade then CustomData. Both verify the proof."
          >
            <path
              stroke="#62f0c6"
              strokeWidth="2"
              fill="none"
              d="M147 66 H185 V33 H230 M185 66 V99 H230 M459 33 H508 V99 H459 M508 66 H550"
            />
            {[
              "Core",
              "Trade · evaluate →",
              "Data · afterHook →",
              "Verifier",
            ].map((v, i) => {
              const x = [12, 230, 230, 550][i],
                y = [66, 33, 99, 66][i],
                w = i === 1 || i === 2 ? 229 : 138;
              return (
                <g key={v}>
                  <rect
                    x={x}
                    y={y - 23}
                    width={w}
                    height="46"
                    rx="8"
                    stroke="#40595b"
                    fill="#152326"
                  />
                  <text
                    textAnchor="middle"
                    x={x + w / 2}
                    y={y + 6}
                    fill="#cef3ee"
                    fontSize="18"
                  >
                    {v}
                  </text>
                </g>
              );
            })}
          </svg>
          <p className="note">{fork}</p>
          <details>
            <summary>Testnet source addresses</summary>
            {addresses.map(([k, v]) => (
              <code key={k}>
                {k} · {v}
              </code>
            ))}
          </details>
          <h3>Real vs simulated</h3>
          <table>
            <tbody>
              <tr>
                <th>Real in browser</th>
                <td>
                  Groth16 proving and verification with snarkjs, LeanIMT
                  membership and ScopeLift ERC-5564 addresses.
                </td>
              </tr>
              <tr>
                <th>Local fork</th>
                <td>
                  Solidity test harness against BSC Testnet bytecode. See the
                  run result above. No official Hub deployment.
                </td>
              </tr>
              <tr>
                <th>Simulated</th>
                <td>
                  Screening, token, prices, buys, balances, graduation and badge
                  ledger. No mainnet funds or wallet connection.
                </td>
              </tr>
            </tbody>
          </table>
        </section>
        <footer>
          <div>
            <a href={repo}>GitHub ↗</a>
            <a href={doc}>OpenFour docs ↗</a>
            <a href="https://semaphore.pse.dev/">Semaphore ↗</a>
            <a href="https://privacypools.com/">0xbow Privacy Pools ↗</a>
            <a href="https://eips.ethereum.org/EIPS/eip-5564">ERC-5564 ↗</a>
          </div>
          Independent hackathon entry, not affiliated with Four.meme, OpenFour
          or BNB Chain. Built with AI assistance (OpenAI Codex).
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
