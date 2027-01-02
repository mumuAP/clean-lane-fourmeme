import { useEffect, useMemo, useState } from "react";
import {
  ENROLLMENT_CHAIN_ID,
  ENROLLMENT_POLICY,
  LIMITS,
  PUBLIC_RULES,
  candidateTuple,
  createCurator,
  enrollmentTypedData,
  freshLocalKey,
  generateIdentity,
  localDemoAccount,
  publicApplication,
  signEnrollment,
} from "./enroll.mjs";

const short = (s: string) => s.slice(0, 8) + "…" + s.slice(-6);

type IdentityView = { commitment: string };
type Decision = {
  status: string;
  reason: string;
  wallet: string;
  commitment: string;
};

export default function Enrollment() {
  const [history, setHistory] = useState<{ flaggedWallets: string[] } | null>(
    null,
  );
  const [demo, setDemo] = useState<{ commitments: string[] } | null>(null);
  const curator = useMemo(() => {
    if (!history || !demo) return null;
    return createCurator({
      flaggedWallets: history.flaggedWallets,
      baseCommitments: demo.commitments,
    });
  }, [history, demo]);
  const [identity, setIdentity] = useState<IdentityView>();
  const [secretHeld, setSecretHeld] = useState(false);
  const [wallet, setWallet] = useState("");
  const [mode, setMode] = useState<"local" | "browser">("local");
  const [decision, setDecision] = useState<Decision>();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [accepted, setAccepted] = useState(0);
  const [tuple, setTuple] = useState<string[]>();
  const [submitted, setSubmitted] = useState<Record<string, string>>();
  useEffect(() => {
    const base = import.meta.env.BASE_URL;
    Promise.all(
      ["fourmeme-history.json", "clean-set.json"].map((name) =>
        fetch(base + name).then((r) => r.json()),
      ),
    )
      .then(([h, list]) => {
        setHistory(h);
        setDemo(list);
      })
      .catch(() => setNote("Published screening list could not be loaded."));
  }, []);

  async function run(label: string, work: () => Promise<void>) {
    setBusy(label);
    setNote("");
    try {
      await work();
    } catch (e) {
      setNote(e instanceof Error ? e.message.slice(0, 160) : "Enrollment failed.");
    } finally {
      setBusy("");
    }
  }

  function makeIdentity() {
    const generated = generateIdentity();
    (window as any).__cleanLaneEnrollmentSecret = generated.secretScalar;
    setIdentity({ commitment: generated.commitment });
    setSecretHeld(true);
    setDecision(undefined);
    setSubmitted(undefined);
    setNote(
      "Private identity generated in this browser. The secret stays in memory and is not submitted.",
    );
  }

  async function connectBrowserWallet() {
    const ethereum = (window as any).ethereum;
    if (!ethereum) throw Error("No browser wallet detected. Use the local demo wallet.");
    const [account] = await ethereum.request({ method: "eth_requestAccounts" });
    if (!account) throw Error("Wallet account unavailable.");
    setWallet(account);
    setMode("browser");
  }

  function makeLocalWallet() {
    const account = localDemoAccount(freshLocalKey());
    (window as any).__cleanLaneEnrollmentAccount = account;
    setWallet(account.address);
    setMode("local");
    setNote(
      "Local demo wallet created in this browser. It can sign the enrollment message. It cannot send a transaction from this page.",
    );
  }

  async function submit() {
    if (!identity) throw Error("Generate a private identity first.");
    if (!wallet) throw Error("Create or connect a wallet first.");
    const fields = {
      wallet,
      commitment: identity.commitment,
      nonce: 1n,
      policy: ENROLLMENT_POLICY,
      chainId: ENROLLMENT_CHAIN_ID,
    };
    let application;
    if (mode === "local") {
      const account = (window as any).__cleanLaneEnrollmentAccount;
      if (!account) throw Error("Create a local demo wallet first.");
      application = await signEnrollment(account, fields);
    } else {
      const ethereum = (window as any).ethereum;
      const typed = enrollmentTypedData(fields);
      const signature = await ethereum.request({
        method: "eth_signTypedData_v4",
        params: [
          wallet,
          JSON.stringify(typed, (_k, v) =>
            typeof v === "bigint" ? v.toString() : v,
          ),
        ],
      });
      application = { ...fields, signature };
    }
    const view = publicApplication(application);
    setSubmitted({
      wallet: view.wallet,
      commitment: view.commitment,
      nonce: view.nonce,
      policy: String(view.policy),
      signature: view.signature,
    });
    if (!curator) throw Error("Screening list is still loading.");
    const result = await curator.apply(application);
    setDecision(result);
    const snap = curator.snapshot();
    setAccepted(snap.accepted.length);
    setTuple(candidateTuple(snap.candidate));
    setNote(
      result.status === "accepted"
        ? "Curator accepted the commitment for a local candidate list. Chain 97 is unchanged."
        : "Curator rejected the application: " + result.reason + ".",
    );
  }

  async function replayLast() {
    if (!submitted) throw Error("Submit an application first.");
    if (!curator) throw Error("Screening list is still loading.");
    const result = await curator.apply({
      ...submitted,
      nonce: submitted.nonce,
      policy: Number(submitted.policy),
      chainId: ENROLLMENT_CHAIN_ID,
    });
    setDecision(result);
    setNote("Replay result: " + result.reason + ".");
  }

  return (
    <div className="trace" id="enrollment">
      <b>Member enrollment · local rehearsal</b>
      <p className="fine">
        A member generates a private identity in the browser, signs with a
        wallet to prove control, and submits only the identity commitment plus
        that signature. The curator applies the public screening rule below.
        An accepted commitment can enter a candidate list. Updating the live
        list still needs the existing 2-of-3 governor approval and delay. This
        panel sends no transaction and does not change the 16 public demo
        credentials on chain 97.
      </p>
      <p className="fine">
        Public rule: {PUBLIC_RULES.text} Training days: {PUBLIC_RULES.trainingDays}.
        Flagged wallets in the published screen:{" "}
        {history ? history.flaggedWallets.length : "…"}.
      </p>
      <div className="actions">
        <button disabled={!!busy} onClick={makeIdentity}>
          Generate private identity
        </button>
        <button disabled={!!busy} onClick={makeLocalWallet}>
          Create local demo wallet
        </button>
        <button
          disabled={!!busy}
          onClick={() => run("Connecting wallet", connectBrowserWallet)}
        >
          Connect browser wallet
        </button>
        <button
          disabled={!!busy || !identity || !wallet}
          onClick={() => run("Signing enrollment", submit)}
        >
          Sign and submit commitment
        </button>
        <button
          disabled={!!busy || !submitted}
          onClick={() => run("Replaying signature", replayLast)}
        >
          Replay last signature
        </button>
      </div>
      <div className="row">
        <span>Identity commitment</span>
        <code>{identity ? identity.commitment : "—"}</code>
      </div>
      <div className="row">
        <span>Secret held in memory</span>
        <code>{secretHeld ? "yes · not submitted" : "no"}</code>
      </div>
      <div className="row">
        <span>Wallet</span>
        <code>{wallet ? short(wallet) : "—"}</code>
      </div>
      {submitted && (
        <div className="row">
          <span>Submitted fields</span>
          <code>
            wallet, commitment, nonce, policy, signature · no secret
          </code>
        </div>
      )}
      {decision && (
        <div className="row">
          <span>Curator decision</span>
          <code>
            {decision.status} · {decision.reason}
          </code>
        </div>
      )}
      {tuple && (
        <div className="row">
          <span>Local candidate list</span>
          <code>
            {accepted} accepted · count {tuple[2]} · policy {tuple[3]} · root{" "}
            {tuple[0].slice(0, 12)}…
          </code>
        </div>
      )}
      <p className="enrollStatus">{busy || note}</p>
      <p className="fine">
        Limits: {LIMITS.join(" ")} The candidate list is a local rehearsal for
        the existing governor. It is not proposed on chain 97 from this page.
      </p>
    </div>
  );
}
