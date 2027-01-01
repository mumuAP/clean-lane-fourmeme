import { useEffect, useState } from "react";

type Bucket = {
  buys: number;
  flaggedBuys: number;
  flaggedBuySharePct: number;
  flaggedTokenSharePct: number;
};
type History = {
  contracts: { fourMemeTokenManager2: string; openFourCore: string };
  range: { fromBlock: number; toBlock: number };
  eventsSha256: string;
  training: {
    launches: number;
    launchesWithOtherBuyer: number;
    launchesWithCreationBlockBuyer: number;
    creationBlockBuyers: number;
    flaggedWallets: number;
  };
  evaluation: {
    launches: number;
    launchesWithOtherBuyer: number;
    launchesWithCreationBlockBuyer: number;
    creationBlockLaunchesWithFlaggedBuyer: number;
    buckets: {
      creationBlock: Bucket;
      blocks1to6: Bucket;
      blocks0to6: Bucket;
      blocks7to133: Bucket;
      later: Bucket;
    };
  };
  flaggedWallets: string[];
};

const base = import.meta.env.BASE_URL;
const scan = "https://bscscan.com/";
const repo = "https://github.com/mumuAP/clean-lane-fourmeme/blob/main/";
const fmt = (n: number) => n.toLocaleString("en-US");

export default function FourMemeHistory() {
  const [h, setH] = useState<History | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    fetch(base + "fourmeme-history.json")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setH)
      .catch(() => setFailed(true));
  }, []);
  if (failed)
    return (
      <div className="trace" id="fourmeme-history">
        <b>Real Four.meme trades · read-only</b>
        <p className="fine">The published summary could not be loaded.</p>
      </div>
    );
  if (!h) return null;
  const b = h.evaluation.buckets;
  const rows: [string, Bucket][] = [
    ["Creation block (offset 0)", b.creationBlock],
    ["Offsets 1–6", b.blocks1to6],
    ["Offsets 0–6 together", b.blocks0to6],
    ["Offsets 7–133 (about one minute)", b.blocks7to133],
    ["Later", b.later],
  ];
  return (
    <div className="trace" id="fourmeme-history">
      <b>Real Four.meme trades · BNB Smart Chain mainnet, read-only</b>
      <p className="fine">
        The clean set on chain 97 is a list of 16 public demo identities. This
        panel does not change it. It shows what public Four.meme trades say
        about the first block of a launch, so a curator can see which public
        pattern a screening rule could use. Nothing here is signed or sent, and
        no wallet is needed.
      </p>
      <p className="fine">
        Data: {fmt(h.training.launches + h.evaluation.launches)} launches
        created from 29 to 31 December 2026 UTC (blocks{" "}
        {fmt(h.range.fromBlock)}–{fmt(h.range.toBlock)}), read from the public
        events of{" "}
        <a href={scan + "address/" + h.contracts.fourMemeTokenManager2}>
          Four.meme TokenManager2
        </a>{" "}
        and{" "}
        <a href={scan + "address/" + h.contracts.openFourCore}>
          OpenFour Core
        </a>
        . Rule: a wallet is <b>flagged</b> if, on launches created on 29–30
        December, it bought in the creation block of at least two launches
        created by someone else. The rule is then applied to launches created on
        31 December.
      </p>
      <div className="evidenceCounts">
        <div>
          <strong>{h.training.flaggedWallets}</strong>
          Flagged wallets · of {h.training.creationBlockBuyers} creation-block
          buyers on 29–30 Dec
        </div>
        <div>
          <strong>{b.creationBlock.flaggedBuySharePct}%</strong>
          Of 31 Dec creation-block buys by others were flagged wallets (
          {b.creationBlock.flaggedBuys}/{b.creationBlock.buys})
        </div>
        <div>
          <strong>{b.blocks1to6.flaggedBuySharePct}%</strong>
          Same share at offsets 1–6 ({b.blocks1to6.flaggedBuys}/
          {b.blocks1to6.buys})
        </div>
      </div>
      <div className="historyTable">
        <table>
          <thead>
            <tr>
              <th>31 Dec buys by someone other than the creator</th>
              <th>Buys</th>
              <th>By flagged</th>
              <th>Buy share</th>
              <th>Token share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, v]) => (
              <tr key={label}>
                <td>{label}</td>
                <td>{fmt(v.buys)}</td>
                <td>{fmt(v.flaggedBuys)}</td>
                <td>{v.flaggedBuySharePct}%</td>
                <td>{v.flaggedTokenSharePct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="fine">
        On 31 December, {h.evaluation.launchesWithCreationBlockBuyer} of{" "}
        {h.evaluation.launchesWithOtherBuyer} launches that had a buyer other
        than the creator had such a buy in the creation block;{" "}
        {h.evaluation.creationBlockLaunchesWithFlaggedBuyer} of those involved a
        flagged wallet. Flagged wallets are concentrated in the creation block,
        which is where a launch surcharge is highest. A flag is a public
        trading pattern, not proof that a wallet is a bot, a bundler or an
        insider.
      </p>
      <details>
        <summary>Show the {h.training.flaggedWallets} flagged wallets</summary>
        <p className="fine historyWallets">
          {h.flaggedWallets.map((w) => (
            <a key={w} href={scan + "address/" + w}>
              {w}
            </a>
          ))}
        </p>
      </details>
      <p className="fine">
        Limits: three days of history, trades on the bonding curve only, and
        wallets are grouped by address, so one actor using several wallets is
        counted separately. The deployed list was not built from this data.
        Rebuild it yourself with{" "}
        <a href={repo + "scripts/fourmeme-history.mjs"}>
          scripts/fourmeme-history.mjs
        </a>{" "}
        (read-only download, then compare). Events SHA-256:{" "}
        <code>{h.eventsSha256.slice(0, 16)}…</code> ·{" "}
        <a href={repo + "docs/FOURMEME_HISTORY.md"}>method and limits</a>
      </p>
    </div>
  );
}
