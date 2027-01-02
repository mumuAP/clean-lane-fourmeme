// Counterfactual replay of public Four.meme trades against Clean Lane fee modes.
// Read-only. Sends no transaction. Historical data cannot prove one identity
// controls several wallets.
//
//   node scripts/replay.mjs events.json     rebuild from a saved download
//   node scripts/replay.mjs --check         check the published summary
//   node scripts/replay.mjs                 download the pinned range, then rebuild
import fs from "node:fs";
import { createHash } from "node:crypto";

const HISTORY = "web/public/fourmeme-history.json";
const OUT = "web/public/fourmeme-replay.json";
const RANGE = { start: 142076160, end: 142651765, split: 142459872 };
const HIGH_FEE = [10000, 5000, 2500, 1500, 1000, 500, 100];
const CAPPED_FEE_SURCHARGE = [1000, 750, 500, 300, 150, 50];
const BASE_BPS = 100;
const CAPPED_FEE_DURATION = 30 * 24 * 3600;

const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : 0);
const pctBig = (a, b) => (b ? Number((a * 10000n) / b) / 100 : 0);

function launchesFrom(data) {
  const launches = new Map();
  for (const r of data.rows)
    if (r[2] === "c")
      launches.set(r[3], {
        block: r[0],
        creator: r[4],
        supply: BigInt(r[6]),
        src: r[7],
        ev: [],
      });
  for (const r of data.rows) {
    let buy = null;
    if (r[2] === "b") buy = true;
    else if (r[2] === "s") buy = false;
    else if (r[2] === "t") buy = !!r[8];
    if (buy === null) continue;
    const L = launches.get(r[3]);
    if (!L) continue;
    L.ev.push({
      b: r[0],
      i: r[1],
      a: r[4],
      amt: BigInt(r[5]),
      pay: BigInt(r[6]),
      buy,
    });
  }
  return launches;
}

function flaggedFrom(launches) {
  const creationBlockBuys = new Map();
  for (const L of launches.values()) {
    if (L.block >= RANGE.split) continue;
    const same = L.ev.filter((e) => e.buy && e.b === L.block && e.a !== L.creator);
    for (const a of new Set(same.map((e) => e.a)))
      creationBlockBuys.set(a, (creationBlockBuys.get(a) || 0) + 1);
  }
  return [...creationBlockBuys]
    .filter(([, n]) => n >= 2)
    .map(([a]) => a)
    .sort();
}

function highFeeBps(offset) {
  return HIGH_FEE[Math.min(Math.max(offset, 0), 6)];
}

function cappedFeePublicBps() {
  // The pinned sample covers three days. The deployed CappedFee window is 30
  // days split into six equal intervals, so every in-range trade on a token
  // created in the sample is inside the first interval.
  return BASE_BPS + CAPPED_FEE_SURCHARGE[0];
}

function emptyPolicy() {
  return {
    buysAttempted: 0,
    buysFilled: 0,
    tokensFilled: 0n,
    flaggedFills: 0,
    flaggedTokens: 0n,
    unflaggedBuys: 0,
    unflaggedFilled: 0,
    unflaggedHarmed: 0,
    unflaggedHarmedTokens: 0n,
    unflaggedTokens: 0n,
    feeBpsPay: 0n,
    extraBpsPay: 0n,
    payFilled: 0n,
  };
}

function addFill(policy, buy, parts) {
  policy.buysAttempted++;
  if (!buy.flagged) {
    policy.unflaggedBuys++;
    policy.unflaggedTokens += buy.amt;
  }
  let filledTokens = 0n;
  let harmed = false;
  for (const part of parts) {
    if (!buy.flagged && part.blocked) harmed = true;
    if (part.tokens <= 0n) continue;
    filledTokens += part.tokens;
    policy.tokensFilled += part.tokens;
    const pay =
      buy.amt === 0n ? 0n : (buy.pay * part.tokens) / buy.amt;
    policy.payFilled += pay;
    policy.feeBpsPay += BigInt(part.feeBps) * pay;
    policy.extraBpsPay += BigInt(Math.max(0, part.feeBps - BASE_BPS)) * pay;
    if (buy.flagged) policy.flaggedTokens += part.tokens;
    if (!buy.flagged && part.feeBps > BASE_BPS) harmed = true;
  }
  if (filledTokens > 0n) {
    policy.buysFilled++;
    if (buy.flagged) policy.flaggedFills++;
    else policy.unflaggedFilled++;
  } else if (!buy.flagged) {
    harmed = true;
  }
  if (!buy.flagged && harmed) {
    policy.unflaggedHarmed++;
    policy.unflaggedHarmedTokens += buy.amt;
  }
}

function viewPolicy(policy) {
  return {
    buysAttempted: policy.buysAttempted,
    buysFilled: policy.buysFilled,
    tokensFilled: policy.tokensFilled.toString(),
    flaggedFillSharePct: pct(policy.flaggedFills, policy.buysFilled),
    flaggedTokenSharePct: pctBig(policy.flaggedTokens, policy.tokensFilled),
    paymentWeightedFeeBps: policy.payFilled
      ? Number(policy.feeBpsPay / policy.payFilled)
      : 0,
    paymentWeightedExtraBps: policy.payFilled
      ? Number(policy.extraBpsPay / policy.payFilled)
      : 0,
    unflaggedBuys: policy.unflaggedBuys,
    unflaggedFilled: policy.unflaggedFilled,
    unflaggedHarmed: policy.unflaggedHarmed,
    unflaggedHarmedSharePct: pct(policy.unflaggedHarmed, policy.unflaggedBuys),
    unflaggedHarmedTokenSharePct: pctBig(
      policy.unflaggedHarmedTokens,
      policy.unflaggedTokens,
    ),
  };
}

function memberFill(buy, spent, cap, enrolled) {
  if (!enrolled) return { memberTokens: 0n, publicTokens: buy.amt };
  const left = cap > spent ? cap - spent : 0n;
  const memberTokens = buy.amt < left ? buy.amt : left;
  return { memberTokens, publicTokens: buy.amt - memberTokens };
}

export function replay(data, history) {
  const launches = launchesFrom(data);
  const flagged = flaggedFrom(launches);
  if (history) {
    const same =
      JSON.stringify(flagged) === JSON.stringify(history.flaggedWallets);
    if (!same) throw Error("Replay flagged list differs from published history");
  }
  const flaggedSet = new Set(flagged);
  const assumptions = {
    noEnrollment: {
      label:
        "No enrollment. Historical buyers have no Clean Lane credential tied to these wallets.",
      enrolled: () => false,
    },
    screenedEnrollment: {
      label:
        "Counterfactual enrollment. Each unflagged wallet is treated as one enrolled identity. Each flagged wallet is rejected. One wallet is not one person.",
      enrolled: (buy) => !buy.flagged,
    },
  };

  const modes = ["none", "highFee", "cappedFee", "cappedAccess"];
  const results = {};
  for (const [assumption, cfg] of Object.entries(assumptions)) {
    results[assumption] = { label: cfg.label, modes: {} };
    for (const mode of modes) results[assumption].modes[mode] = emptyPolicy();
  }

  const early = { buys: 0, tokens: 0n };
  const earlyResults = {};
  for (const assumption of Object.keys(assumptions)) {
    earlyResults[assumption] = {};
    for (const mode of modes) earlyResults[assumption][mode] = emptyPolicy();
  }
  const linkage = {
    buys: 0,
    wallets: new Set(),
    amounts: new Map(),
    launchAmounts: new Map(),
    multiBuyWallets: 0,
    sameBlockRepeatBuys: 0,
    uniqueAmountBuys: 0,
    uniqueLaunchAmountBuys: 0,
    walletBuys: new Map(),
  };

  for (const L of launches.values()) {
    if (L.block < RANGE.split) continue;
    const cap = L.supply / 100n;
    const spent = {};
    for (const assumption of Object.keys(assumptions)) {
      spent[assumption] = {
        highFee: new Map(),
        cappedFee: new Map(),
        cappedAccess: new Map(),
      };
    }
    const walletBuys = new Map();
    for (const e of L.ev) {
      if (!e.buy || e.a === L.creator) continue;
      const buy = {
        ...e,
        offset: e.b - L.block,
        flagged: flaggedSet.has(e.a),
        token: null,
      };
      if (buy.offset <= 6) {
        early.buys++;
        early.tokens += buy.amt;
      }
      linkage.buys++;
      linkage.wallets.add(e.a);
      linkage.amounts.set(e.amt.toString(), (linkage.amounts.get(e.amt.toString()) || 0) + 1);
      const launchKey = L.block + ":" + e.amt.toString();
      linkage.launchAmounts.set(
        launchKey,
        (linkage.launchAmounts.get(launchKey) || 0) + 1,
      );
      const prev = walletBuys.get(e.a);
      if (prev) {
        if (prev.b === e.b) linkage.sameBlockRepeatBuys++;
      }
      walletBuys.set(e.a, e);
      linkage.walletBuys.set(e.a, (linkage.walletBuys.get(e.a) || 0) + 1);

      for (const [assumption, cfg] of Object.entries(assumptions)) {
        const enrolled = cfg.enrolled(buy);
        addFill(results[assumption].modes.none, buy, [
          { tokens: buy.amt, feeBps: BASE_BPS },
        ]);

        const applyQuota = (mode, publicBps, blockPublic) => {
          const used = spent[assumption][mode].get(e.a) || 0n;
          const { memberTokens, publicTokens } = memberFill(
            buy,
            used,
            cap,
            enrolled,
          );
          const parts = [];
          if (memberTokens > 0n) {
            parts.push({ tokens: memberTokens, feeBps: BASE_BPS });
            spent[assumption][mode].set(e.a, used + memberTokens);
          }
          if (publicTokens > 0n) {
            if (blockPublic)
              parts.push({ tokens: 0n, feeBps: 0, blocked: true });
            else parts.push({ tokens: publicTokens, feeBps: publicBps });
          }
          if (!parts.length)
            parts.push({ tokens: 0n, feeBps: 0, blocked: true });
          addFill(results[assumption].modes[mode], buy, parts);
          if (buy.offset <= 6) addFill(earlyResults[assumption][mode], buy, parts);
        };

        if (buy.offset <= 6)
          addFill(earlyResults[assumption].none, buy, [
            { tokens: buy.amt, feeBps: BASE_BPS },
          ]);
        applyQuota("highFee", highFeeBps(buy.offset), false);
        applyQuota("cappedFee", cappedFeePublicBps(), false);
        applyQuota("cappedAccess", 0, true);
      }
    }
  }

  for (const n of linkage.walletBuys.values())
    if (n > 1) linkage.multiBuyWallets++;
  for (const L of launches.values()) {
    if (L.block < RANGE.split) continue;
    for (const e of L.ev) {
      if (!e.buy || e.a === L.creator) continue;
      if (linkage.amounts.get(e.amt.toString()) === 1) linkage.uniqueAmountBuys++;
      if (linkage.launchAmounts.get(L.block + ":" + e.amt.toString()) === 1)
        linkage.uniqueLaunchAmountBuys++;
    }
  }

  const canonical = data.rows.map((r) => r.join(",")).join("\n");
  const out = {
    label: "Counterfactual replay",
    chainId: 56,
    eventsSha256: createHash("sha256").update(canonical).digest("hex"),
    rule: history?.rule,
    flaggedWallets: flagged.length,
    window: {
      cappedFeeDurationSeconds: CAPPED_FEE_DURATION,
      cappedFeeFirstIntervalSeconds: CAPPED_FEE_DURATION / 6,
      sampleSeconds: 3 * 24 * 3600,
      note: "Every in-range buy of a token created in the sample falls in the first CappedFee interval, so an unproven CappedFee buy pays 11% in this replay.",
    },
    assumptions: {},
    earlyOffsets0to6: {
      buys: early.buys,
      tokens: early.tokens.toString(),
      assumptions: {},
    },
    linkage: {
      label:
        "Amount and timing linkage on 31 December buys by someone other than the creator. Fresh stealth addresses hide the paying wallet. They do not hide amount or timing.",
      buys: linkage.buys,
      distinctWallets: linkage.wallets.size,
      multiBuyWallets: linkage.multiBuyWallets,
      sameBlockRepeatBuys: linkage.sameBlockRepeatBuys,
      uniqueAmountBuys: linkage.uniqueAmountBuys,
      uniqueAmountSharePct: pct(linkage.uniqueAmountBuys, linkage.buys),
      uniqueLaunchAmountBuys: linkage.uniqueLaunchAmountBuys,
      uniqueLaunchAmountSharePct: pct(
        linkage.uniqueLaunchAmountBuys,
        linkage.buys,
      ),
      directReceipt:
        "A public observer sees the same wallet on every buy from that wallet, plus amount, time, token and fee.",
      stealthReceipt:
        "A public observer sees a fresh address, amount, time, token and fee. Repeated discounted buys still share a public nullifier. Distinctive amounts and nearby timing can still link purchases.",
    },
    limits: [
      "This is a counterfactual replay of public historical trades. It is not a live Clean Lane launch.",
      "Screening uses wallets flagged on 29-30 December. The evaluation day is 31 December.",
      "A flag is a public trading pattern, not proof of a bot or insider.",
      "Historical data cannot prove that one identity controls several wallets.",
      "Unflagged is not a proof that a buyer is ordinary.",
      "CappedAccess is implemented and not deployed. CappedFee is the deployed mode.",
      "Quota accounting treats each wallet as one identity and uses 1% of the recorded token supply.",
    ],
  };

  for (const [assumption, cfg] of Object.entries(results)) {
    out.assumptions[assumption] = { label: cfg.label, modes: {} };
    out.earlyOffsets0to6.assumptions[assumption] = {};
    for (const mode of modes) {
      out.assumptions[assumption].modes[mode] = viewPolicy(cfg.modes[mode]);
      out.earlyOffsets0to6.assumptions[assumption][mode] = viewPolicy(
        earlyResults[assumption][mode],
      );
    }
  }
  return out;
}

export function checkReplay(summary, history) {
  const errors = [];
  const eq = (label, a, b) => {
    if (a !== b) errors.push(label + ": " + a + " != " + b);
  };
  eq("label", summary.label, "Counterfactual replay");
  eq("flagged", summary.flaggedWallets, history.training.flaggedWallets);
  eq("events hash", summary.eventsSha256, history.eventsSha256);
  const none = summary.assumptions.noEnrollment.modes.none;
  const access = summary.assumptions.noEnrollment.modes.cappedAccess;
  const fee = summary.assumptions.noEnrollment.modes.cappedFee;
  eq("no-protection fills every buy", none.buysFilled, none.buysAttempted);
  eq("no-enrollment CappedAccess fills", access.buysFilled, 0);
  if (fee.unflaggedHarmedSharePct !== 100)
    errors.push("no-enrollment CappedFee should harm every unflagged buyer");
  const enrolled = summary.assumptions.screenedEnrollment.modes;
  if (enrolled.cappedAccess.flaggedFillSharePct !== 0)
    errors.push("screened CappedAccess should not fill flagged wallets");
  if (summary.linkage.uniqueLaunchAmountSharePct < 0)
    errors.push("missing linkage measurement");
  return errors;
}

async function loadData(file) {
  if (file) return JSON.parse(fs.readFileSync(file, "utf8"));
  const saved = "fourmeme-events-" + RANGE.start + "-" + RANGE.end + ".json";
  if (fs.existsSync(saved)) return JSON.parse(fs.readFileSync(saved, "utf8"));
  const { download } = await import("./fourmeme-history.mjs");
  if (typeof download !== "function")
    throw Error("Save events with npm run history first");
  return download();
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  const args = process.argv.slice(2);
  const history = JSON.parse(fs.readFileSync(HISTORY, "utf8"));
  if (args.includes("--check")) {
    const published = JSON.parse(fs.readFileSync(OUT, "utf8"));
    const errors = checkReplay(published, history);
    if (errors.length) {
      console.error(errors.join("\n"));
      process.exit(1);
    }
    const enrolled = published.assumptions.screenedEnrollment.modes;
    console.log(
      "PASS counterfactual replay:",
      "CappedFee no-enrollment unflagged harmed",
      published.assumptions.noEnrollment.modes.cappedFee.unflaggedHarmedSharePct +
        "%;",
      "screened CappedFee unflagged harmed",
      enrolled.cappedFee.unflaggedHarmedSharePct + "%;",
      "screened CappedAccess flagged fill share",
      enrolled.cappedAccess.flaggedFillSharePct + "%",
    );
  } else {
    const file = args.find((a) => !a.startsWith("--"));
    const data = await loadData(file);
    if (data.start !== RANGE.start || data.end !== RANGE.end)
      throw Error("The events file covers a different block range");
    const rebuilt = replay(data, history);
    if (args.includes("--write") || !fs.existsSync(OUT)) {
      fs.writeFileSync(OUT, JSON.stringify(rebuilt, null, 1) + "\n");
      console.log("Wrote " + OUT);
    } else {
      const published = JSON.parse(fs.readFileSync(OUT, "utf8"));
      const same = JSON.stringify(rebuilt) === JSON.stringify(published);
      console.log(same ? "MATCH rebuilt replay equals " + OUT : "DIFF rebuilt replay differs from " + OUT);
      if (!same) process.exitCode = 1;
    }
    console.log(JSON.stringify(rebuilt.assumptions, null, 2));
    console.log("linkage", rebuilt.linkage);
  }
}
