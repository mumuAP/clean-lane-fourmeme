import { useEffect, useState } from "react";

type Mode = {
  buysAttempted: number;
  buysFilled: number;
  flaggedFillSharePct: number;
  flaggedTokenSharePct: number;
  paymentWeightedFeeBps: number;
  paymentWeightedExtraBps: number;
  unflaggedBuys: number;
  unflaggedHarmed: number;
  unflaggedHarmedSharePct: number;
};
type Replay = {
  label: string;
  eventsSha256: string;
  flaggedWallets: number;
  window: { note: string };
  assumptions: {
    noEnrollment: { label: string; modes: Record<string, Mode> };
    screenedEnrollment: { label: string; modes: Record<string, Mode> };
  };
  earlyOffsets0to6?: {
    assumptions: {
      screenedEnrollment: Record<string, Mode>;
    };
  };
  linkage: {
    buys: number;
    distinctWallets: number;
    multiBuyWallets: number;
    uniqueAmountSharePct: number;
    uniqueLaunchAmountSharePct: number;
    sameBlockRepeatBuys: number;
    directReceipt: string;
    stealthReceipt: string;
  };
  limits: string[];
};

const base = import.meta.env.BASE_URL;
const names: [string, string][] = [
  ["none", "No protection"],
  ["highFee", "Older high-fee mode"],
  ["cappedFee", "CappedFee (deployed)"],
  ["cappedAccess", "CappedAccess (not deployed)"],
];
const fmt = (n: number) => n.toLocaleString("en-US");

export default function Replay() {
  const [r, setR] = useState<Replay | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch(base + "fourmeme-replay.json")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(setR)
      .catch(() => setFailed(true));
  }, []);
  if (failed)
    return (
      <div className="trace" id="fourmeme-replay">
        <b>Counterfactual replay</b>
        <p className="fine">The published replay summary could not be loaded.</p>
      </div>
    );
  if (!r) return null;
  const table = (
    title: string,
    block: { label: string; modes: Record<string, Mode> },
  ) => (
    <>
      <p className="fine">{block.label}</p>
      <div className="historyTable">
        <table>
          <thead>
            <tr>
              <th>{title}</th>
              <th>Filled buys</th>
              <th>Flagged fill share</th>
              <th>Avg fee</th>
              <th>Unflagged harmed</th>
            </tr>
          </thead>
          <tbody>
            {names.map(([key, label]) => {
              const m = block.modes[key];
              return (
                <tr key={key}>
                  <td>{label}</td>
                  <td>
                    {fmt(m.buysFilled)} / {fmt(m.buysAttempted)}
                  </td>
                  <td>{m.flaggedFillSharePct}%</td>
                  <td>{(m.paymentWeightedFeeBps / 100).toFixed(2)}%</td>
                  <td>
                    {m.unflaggedHarmedSharePct}% ({fmt(m.unflaggedHarmed)}/
                    {fmt(m.unflaggedBuys)})
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
  return (
    <div className="trace" id="fourmeme-replay">
      <b>Counterfactual replay · 31 December Four.meme trades</b>
      <p className="fine">
        Screening rules are built from 29–30 December data and applied to 31
        December buys. The four modes are no protection, the older high-fee
        ladder, deployed CappedFee, and undeployed CappedAccess. Results are a
        counterfactual replay. Historical data cannot prove that one identity
        controls several wallets.
      </p>
      <p className="fine">{r.window.note}</p>
      {table("No enrollment · all 31 Dec buys", r.assumptions.noEnrollment)}
      {table("Screened enrollment · all 31 Dec buys", r.assumptions.screenedEnrollment)}
      {r.earlyOffsets0to6?.assumptions &&
        table("Screened enrollment · offsets 0–6", {
          label:
            "Early fills at block offsets 0–6. Flagged wallets made 46.8% of these buys.",
          modes: r.earlyOffsets0to6.assumptions.screenedEnrollment,
        })}
      <p className="fine">
        Unflagged buyers are treated as the candidate normal set. A flag is a
        public trading pattern, not proof of a bot. Harm means an unflagged buy
        paid more than the 1% member fee or was blocked.
      </p>
      <p className="fine">
        Amount and timing: {r.linkage.uniqueLaunchAmountSharePct}%
        of these buys have a token amount unique to that launch.{" "}
        {fmt(r.linkage.multiBuyWallets)} wallets bought more than once.{" "}
        {r.linkage.stealthReceipt}
      </p>
      <p className="fine">
        {r.limits.join(" ")} Events SHA-256:{" "}
        <code>{r.eventsSha256.slice(0, 16)}…</code>
      </p>
    </div>
  );
}
