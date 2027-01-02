// Rebuild the "real Four.meme trades" summary from public BSC mainnet logs.
// Read-only: this script only calls eth_getLogs / eth_getBlockByNumber and sends no transaction.
//
//   node scripts/fourmeme-history.mjs                 download the pinned block range, then rebuild and compare
//   node scripts/fourmeme-history.mjs events.json     rebuild from a file saved by an earlier download
//   node scripts/fourmeme-history.mjs --check         check the published summary for internal consistency (offline)
//
// Add --write to replace web/public/fourmeme-history.json with the rebuilt summary.
import fs from "node:fs";
import { createHash } from "node:crypto";
import { Interface } from "ethers";

const OUT = "web/public/fourmeme-history.json";
// Pinned range: 29 Dec 2026 00:00:03 UTC to 31 Dec 2026 23:59:59 UTC.
const RANGE = { start: 142076160, end: 142651765, split: 142459872 };
const CLASSIC = "0x5c952063c7fc8610ffdb798152d69f0b9550762b";
const OPENFOUR = "0xebe7b6c1089d9f72ad07f34e36d898e44e5e27f3";
const NODES = [
  "https://bsc.api.pocket.network",
  "https://56.rpc.thirdweb.com",
];

const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const pctBig = (a, b) => (b ? Number((a * 10000n) / b) / 100 : 0);

export function summarize(data) {
  const launches = new Map();
  for (const r of data.rows)
    if (r[2] === "c")
      launches.set(r[3], { block: r[0], creator: r[4], src: r[7], ev: [] });
  let tradesBeforeRange = 0;
  for (const r of data.rows) {
    let buy = null;
    if (r[2] === "b") buy = true;
    else if (r[2] === "s") buy = false;
    else if (r[2] === "t") buy = !!r[8];
    if (buy === null) continue;
    const L = launches.get(r[3]);
    if (!L) {
      tradesBeforeRange++;
      continue;
    }
    L.ev.push({ b: r[0], a: r[4], amt: BigInt(r[5]), buy });
  }
  const split = RANGE.split;
  const period = () => ({
    launches: 0,
    classic: 0,
    openfour: 0,
    launchesWithOtherBuyer: 0,
    launchesWithCreationBlockBuyer: 0,
  });
  const training = period(),
    evaluation = period();
  const creationBlockBuys = new Map();
  for (const L of launches.values()) {
    const P = L.block < split ? training : evaluation;
    P.launches++;
    P[L.src === "openfour" ? "openfour" : "classic"]++;
    const others = L.ev.filter((e) => e.buy && e.a !== L.creator);
    if (others.length) P.launchesWithOtherBuyer++;
    const same = others.filter((e) => e.b === L.block);
    if (same.length) P.launchesWithCreationBlockBuyer++;
    if (L.block < split)
      for (const a of new Set(same.map((e) => e.a)))
        creationBlockBuys.set(a, (creationBlockBuys.get(a) || 0) + 1);
  }
  const flagged = [...creationBlockBuys]
    .filter(([, n]) => n >= 2)
    .map(([a]) => a)
    .sort();
  const flaggedSet = new Set(flagged);
  const bucketOf = (o) =>
    o === 0 ? "creation" : o <= 6 ? "blocks1to6" : o <= 133 ? "blocks7to133" : "later";
  const buckets = {};
  for (const k of ["creation", "blocks1to6", "blocks7to133", "later"])
    buckets[k] = { buys: 0, flaggedBuys: 0, tokens: 0n, flaggedTokens: 0n };
  let cbLaunches = 0,
    cbLaunchesFlagged = 0;
  for (const L of launches.values()) {
    if (L.block < split) continue;
    const same = L.ev.filter((e) => e.buy && e.b === L.block && e.a !== L.creator);
    if (same.length) {
      cbLaunches++;
      if (same.some((e) => flaggedSet.has(e.a))) cbLaunchesFlagged++;
    }
    for (const e of L.ev) {
      if (!e.buy || e.a === L.creator) continue;
      const v = buckets[bucketOf(e.b - L.block)];
      v.buys++;
      v.tokens += e.amt;
      if (flaggedSet.has(e.a)) {
        v.flaggedBuys++;
        v.flaggedTokens += e.amt;
      }
    }
  }
  const view = (v) => ({
    buys: v.buys,
    flaggedBuys: v.flaggedBuys,
    flaggedBuySharePct: pct(v.flaggedBuys, v.buys),
    flaggedTokenSharePct: pctBig(v.flaggedTokens, v.tokens),
  });
  const early = {
    buys: buckets.creation.buys + buckets.blocks1to6.buys,
    flaggedBuys: buckets.creation.flaggedBuys + buckets.blocks1to6.flaggedBuys,
    tokens: buckets.creation.tokens + buckets.blocks1to6.tokens,
    flaggedTokens: buckets.creation.flaggedTokens + buckets.blocks1to6.flaggedTokens,
  };
  const canonical = data.rows.map((r) => r.join(",")).join("\n");
  return {
    chainId: 56,
    source:
      "Public events of the Four.meme TokenManager2 and OpenFour Core contracts on BNB Smart Chain mainnet, read with eth_getLogs.",
    contracts: { fourMemeTokenManager2: CLASSIC, openFourCore: OPENFOUR },
    range: {
      fromBlock: data.start,
      toBlock: data.end,
      fromTimeUtc: new Date(data.timestamps[data.start] * 1000).toISOString(),
      toTimeUtc: new Date(data.timestamps[data.end] * 1000).toISOString(),
      evaluationFromBlock: split,
      evaluationFromUtc: "2026-12-31T00:00:00.000Z",
    },
    eventsSha256: createHash("sha256").update(canonical).digest("hex"),
    events: data.rows.length,
    tradesOnTokensCreatedBeforeRange: tradesBeforeRange,
    rule: "A wallet is flagged if, on launches created on 29-30 December 2026 UTC, it bought in the creation block of at least two launches created by someone else.",
    training: {
      ...training,
      creationBlockBuyers: creationBlockBuys.size,
      flaggedWallets: flagged.length,
    },
    evaluation: {
      ...evaluation,
      creationBlockLaunchesWithFlaggedBuyer: cbLaunchesFlagged,
      buckets: {
        creationBlock: view(buckets.creation),
        blocks1to6: view(buckets.blocks1to6),
        blocks0to6: view(early),
        blocks7to133: view(buckets.blocks7to133),
        later: view(buckets.later),
      },
    },
    flaggedWallets: flagged,
  };
}

export function checkSummary(s) {
  const errors = [];
  const eq = (label, a, b) => {
    if (a !== b) errors.push(label + ": " + a + " != " + b);
  };
  eq("flagged list length", s.flaggedWallets.length, s.training.flaggedWallets);
  eq("flagged sorted unique", new Set(s.flaggedWallets).size, s.flaggedWallets.length);
  eq(
    "launches",
    s.training.launches + s.evaluation.launches,
    s.training.classic + s.training.openfour + s.evaluation.classic + s.evaluation.openfour,
  );
  const b = s.evaluation.buckets;
  eq("0..6 buys", b.blocks0to6.buys, b.creationBlock.buys + b.blocks1to6.buys);
  eq(
    "0..6 flagged",
    b.blocks0to6.flaggedBuys,
    b.creationBlock.flaggedBuys + b.blocks1to6.flaggedBuys,
  );
  for (const [k, v] of Object.entries(b)) {
    if (v.flaggedBuys > v.buys) errors.push(k + ": flagged buys exceed buys");
    eq(k + " share", v.flaggedBuySharePct, pct(v.flaggedBuys, v.buys));
  }
  if (s.training.flaggedWallets > s.training.creationBlockBuyers)
    errors.push("more flagged wallets than creation-block buyers");
  if (s.range.fromBlock !== RANGE.start || s.range.toBlock !== RANGE.end)
    errors.push("unexpected block range");
  return errors;
}

async function rpc(method, params) {
  let last;
  for (let a = 0; a < 16; a++) {
    try {
      const res = await fetch(NODES[a % NODES.length], {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(30000),
      });
      const text = await res.text();
      let j;
      try {
        j = JSON.parse(text);
      } catch {
        last = text.slice(0, 160);
        await new Promise((r) => setTimeout(r, 1500 * (a + 1)));
        continue;
      }
      if (j.result !== undefined && j.result !== null) return j.result;
      last = j;
    } catch (e) {
      last = String(e);
    }
    await new Promise((r) => setTimeout(r, 800 * (a + 1)));
  }
  throw Error("RPC failed: " + JSON.stringify(last));
}

export async function download() {
  const I = new Interface([
    "event TokenCreate(address creator, address token, uint256 requestId, string name, string symbol, uint256 totalSupply, uint256 launchTime, uint256 launchFee)",
    "event TokenPurchase(address token, address account, uint256 price, uint256 amount, uint256 cost, uint256 fee, uint256 offers, uint256 funds)",
    "event TokenSale(address token, address account, uint256 price, uint256 amount, uint256 cost, uint256 fee, uint256 offers, uint256 funds)",
    "event LiquidityAdded(address base, uint256 offers, address quote, uint256 funds)",
    "event TradeExecuted(address indexed token, address indexed trader, uint256 indexed presetId, bool isBuy, address quoteAsset, address vault, uint256 requestedTokenAmount, uint256 tokenAmount, uint256 curveQuoteAmount, uint256 traderQuoteAmount, uint256 lastPrice, uint256 slippageLimit, uint256 protocolFee, uint256 taxFee, uint256 devFee, uint256 antiSniperFee, uint256 totalRaised, uint256 remainingForSale)",
    "event TokenCreated(uint256 requestId, uint256 indexed presetId, address indexed creator, address indexed token, string name, string symbol, uint256 maxSupply, uint256 saleAmount, uint256 raiseAmount, uint256 initialPrice, address quoteAsset, address vault, address curveModule, address tradeModule, address migrateModule, address customData, address tokenModule, string tokenMetaUri, uint256 flags, bytes encodedTags)",
    "event MigrateExecuted(uint256 indexed presetId, address indexed caller, address indexed token, address vault, address migrateModule, bytes8 migrateTagId, uint256 totalRaised, uint256 remainingForSale, bytes32 hookDataHash, uint8 migratedDataVersion, bytes encodedMigratedData)",
  ]);
  const chunks = [];
  // Combined topic filters are limited to 500-block windows on the public endpoint.
  const STEP = 500;
  const topics = [
    I.getEvent("TokenCreate").topicHash,
    I.getEvent("TokenPurchase").topicHash,
    I.getEvent("TokenSale").topicHash,
    I.getEvent("LiquidityAdded").topicHash,
    I.getEvent("TokenCreated").topicHash,
    I.getEvent("TradeExecuted").topicHash,
    I.getEvent("MigrateExecuted").topicHash,
  ];
  for (let f = RANGE.start; f <= RANGE.end; f += STEP)
    chunks.push([f, Math.min(RANGE.end, f + STEP - 1)]);
  const partial = "fourmeme-events-" + RANGE.start + "-" + RANGE.end + ".partial.json";
  if (fs.existsSync(partial)) fs.unlinkSync(partial);
  const saved = { done: {}, rows: [] };
  const rows = saved.rows;
  let done = 0;
  const pending = chunks.slice();
  async function lane() {
    while (pending.length) {
      const [f, t] = pending.shift();
      const logs = [];
      for (let a = f; a <= t; a += STEP) {
        const b = Math.min(t, a + STEP - 1);
        logs.push(
          ...(await rpc("eth_getLogs", [
            {
              address: [CLASSIC, OPENFOUR],
              fromBlock: "0x" + a.toString(16),
              toBlock: "0x" + b.toString(16),
              topics: [topics],
            },
          ])),
        );
        await new Promise((r) => setTimeout(r, 150));
      }
      const chunkRows = [];
      for (const l of logs) {
        let d = null;
        try {
          d = I.parseLog(l);
        } catch {}
        if (!d) continue;
        const b = parseInt(l.blockNumber, 16),
          i = parseInt(l.logIndex, 16),
          a = d.args,
          lo = (x) => x.toLowerCase();
        switch (d.name) {
          case "TokenCreate":
            chunkRows.push([b, i, "c", lo(a.token), lo(a.creator), a.symbol.slice(0, 24), String(a.totalSupply), "classic"]);
            break;
          case "TokenPurchase":
            chunkRows.push([b, i, "b", lo(a.token), lo(a.account), String(a.amount), String(a.cost + a.fee), "classic"]);
            break;
          case "TokenSale":
            chunkRows.push([b, i, "s", lo(a.token), lo(a.account), String(a.amount), String(a.cost - a.fee), "classic"]);
            break;
          case "LiquidityAdded":
            chunkRows.push([b, i, "g", lo(a.base), "", "0", "0", "classic"]);
            break;
          case "TokenCreated":
            chunkRows.push([b, i, "c", lo(a.token), lo(a.creator), a.symbol.slice(0, 24), String(a.maxSupply), "openfour"]);
            break;
          case "TradeExecuted":
            chunkRows.push([b, i, "t", lo(a.token), lo(a.trader), String(a.tokenAmount), String(a.traderQuoteAmount), "openfour", a.isBuy ? 1 : 0, String(a.antiSniperFee), String(a.taxFee), String(a.protocolFee)]);
            break;
          case "MigrateExecuted":
            chunkRows.push([b, i, "g", lo(a.token), "", "0", "0", "openfour"]);
            break;
        }
      }
      rows.push(...chunkRows);
      saved.done[f] = 1;
      saved.rows = rows;
      if (++done % 20 === 0) {
        fs.writeFileSync(partial, JSON.stringify(saved));
        console.error("downloaded " + done + " / " + chunks.length + " chunks");
      }
    }
  }
  await Promise.all([lane(), lane()]);
  try {
    fs.unlinkSync(partial);
  } catch {}
  const timestamps = {};
  for (const b of [RANGE.start, RANGE.end]) {
    const blk = await rpc("eth_getBlockByNumber", ["0x" + b.toString(16), false]);
    timestamps[b] = parseInt(blk.timestamp, 16);
  }
  rows.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  return { chainId: 56, start: RANGE.start, end: RANGE.end, timestamps, rows };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const args = process.argv.slice(2);
  const published = JSON.parse(fs.readFileSync(OUT, "utf8"));
  if (args.includes("--check")) {
    const errors = checkSummary(published);
    if (errors.length) {
      console.error(errors.join("\n"));
      process.exit(1);
    }
    console.log(
      "PASS Four.meme history summary:",
      published.training.flaggedWallets,
      "flagged wallets;",
      published.evaluation.buckets.creationBlock.flaggedBuys +
        "/" +
        published.evaluation.buckets.creationBlock.buys,
      "creation-block buys on 31 Dec by flagged wallets",
    );
  } else {
    const file = args.find((a) => !a.startsWith("--"));
    let data;
    if (file) data = JSON.parse(fs.readFileSync(file, "utf8"));
    else {
      console.error("Downloading public logs for blocks " + RANGE.start + "-" + RANGE.end + " (read-only, a few minutes)");
      data = await download();
      const save = "fourmeme-events-" + RANGE.start + "-" + RANGE.end + ".json";
      fs.writeFileSync(save, JSON.stringify(data));
      console.error("Saved " + save);
    }
    if (data.start !== RANGE.start || data.end !== RANGE.end)
      throw Error("The events file covers a different block range");
    const rebuilt = summarize(data);
    const same = JSON.stringify(rebuilt) === JSON.stringify(published);
    console.log(same ? "MATCH rebuilt summary equals " + OUT : "DIFF rebuilt summary differs from " + OUT);
    console.log("events sha256", rebuilt.eventsSha256);
    if (args.includes("--write")) {
      fs.writeFileSync(OUT, JSON.stringify(rebuilt, null, 1) + "\n");
      console.log("Wrote " + OUT);
    }
    if (!same && !args.includes("--write")) process.exitCode = 1;
  }
}
