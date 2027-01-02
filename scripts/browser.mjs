import { chromium } from "playwright-core";
import { createServer } from "node:http";
import fs from "node:fs";
import assert from "node:assert/strict";
const live = process.argv.includes("--live"),
  prefix = "/clean-lane-fourmeme/";
if (!live) fs.mkdirSync("tools/lab/r3", { recursive: true });
const server = createServer((req, res) => {
  const name =
    new URL(req.url, "http://localhost").pathname.slice(prefix.length) ||
    "index.html";
  const file = "web/dist/" + name;
  if (
    !req.url.startsWith(prefix) ||
    name.includes("..") ||
    !fs.existsSync(file) ||
    !fs.statSync(file).isFile()
  ) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader(
    "Content-Type",
    {
      html: "text/html",
      css: "text/css",
      js: "application/javascript",
      wasm: "application/wasm",
      json: "application/json",
      svg: "image/svg+xml",
    }[name.split(".").pop()] || "application/octet-stream",
  );
  fs.createReadStream(file).pipe(res);
});
if (!live)
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const url = live
  ? "https://mumuap.github.io" + prefix
  : "http://127.0.0.1:" + server.address().port + prefix;
const browser = await chromium
  .launch({ channel: "chrome", headless: true })
  .catch(() => chromium.launch({ channel: "msedge", headless: true }));
const p = await browser.newPage({ viewport: { width: 1440, height: 960 } });
p.setDefaultTimeout(60000);
const errors = [],
  assets = {};
p.on("pageerror", (e) => errors.push("page " + e.message.slice(0, 140)));
p.on("console", (msg) => {
  if (msg.type() === "error")
    errors.push("console " + msg.text().slice(0, 140));
});
p.on("requestfailed", (req) => {
  // Leaving the On-chain view cancels its in-flight read-only RPC requests.
  if (
    (/bsc-testnet/.test(req.url()) ||
      req.url().endsWith("fourmeme-history.json")) &&
    req.failure()?.errorText === "net::ERR_ABORTED"
  )
    return;
  errors.push("request " + req.url().split("/").pop().slice(0, 60));
});
p.on("response", (res) => {
  const name = res.url().split("/").pop();
  if (/\.(wasm|zkey)$/.test(name)) assets[name] = res.status();
  if (res.status() >= 400) errors.push("HTTP " + res.status() + " " + name);
});
const click = (name) => p.getByRole("button", { name }).click();
const see = (text) => p.getByText(text, { exact: false }).first().waitFor();
const snap = async (name) => {
  if (!live && !process.argv.includes("--no-snap"))
    await p.screenshot({ path: "screenshots/" + name + ".png" });
};
async function open(query = "") {
  const res = await p.goto(url + query, { waitUntil: "load", timeout: 100000 });
  console.log(query || "Home", res.status());
  assert.equal(res.status(), 200);
  await see("Anti-sniper fees");
}
try {
  // The home page now opens the live On-chain view for judges.
  {
    const res = await p.goto(url, { waitUntil: "load", timeout: 100000 });
    assert.equal(res.status(), 200);
    await see("OpenFour settlement");
    assert.equal(
      await p
        .getByRole("button", { name: "On-chain", exact: true })
        .getAttribute("aria-pressed"),
      "true",
    );
    console.log("Home opens the On-chain view");
  }
  await open("?view=sim");
  await see("6,699");
  await see("9 synthetic members");
  await snap("launch");
  await click("On-chain");
  await see("OpenFour settlement");
  await see("Confirmed receipts");
  assert.equal(await p.locator("#chain .evidence").count(), 4);
  await click("Verify a fresh proof");
  await see("Groth16 verified on chain 97");
  await see("Address reused");
  if (!live) {
    await p.setViewportSize({ width: 1440, height: 1400 });
    await p.locator("#chain").screenshot({ path: "tools/lab/r3/onchain.png" });
    await p.setViewportSize({ width: 1440, height: 960 });
  }
  await p.locator("#fourmeme-history table").waitFor();
  {
    const panel = p.locator("#fourmeme-history");
    const text = await panel.innerText();
    assert.match(text, /85\.2%/);
    assert.match(text, /does not change it/);
    await panel.locator("summary").click();
    assert.equal(await panel.locator(".historyWallets a").count(), 107);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log("Four.meme history panel and 107 flagged wallets shown");
  }
  {
    await p.locator("#enrollment").getByText("Flagged wallets in the published screen").waitFor();
    await click("Generate private identity");
    await click("Create local demo wallet");
    await click("Sign and submit commitment");
    await p.locator("#enrollment .enrollStatus").filter({ hasText: /accepted|rejected/i }).waitFor();
    const first = await p.locator("#enrollment .enrollStatus").innerText();
    assert.match(first, /accepted/i);
    await click("Replay last signature");
    await p.locator("#enrollment .enrollStatus").filter({ hasText: /replayed_signature/i }).waitFor();
    const text = await p.locator("#enrollment").innerText();
    assert.match(text, /One wallet is not one person/);
    assert.match(text, /does not change the 16 public demo/);
    console.log("Local enrollment accepted a fresh wallet and rejected a replayed signature");
  }
  await p.locator("#fourmeme-replay table").first().waitFor();
  {
    const text = await p.locator("#fourmeme-replay").innerText();
    assert.match(text, /Counterfactual replay/);
    assert.match(text, /CappedFee/);
    assert.match(text, /cannot prove that one identity controls several wallets/);
    console.log("Counterfactual replay panel shown");
  }
  console.log("Chain 97 live receipts, root and fresh proof checked");
  await click("Run judge checks");
  await p
    .locator("#chain [role=status]")
    .filter({ hasText: /read-only checks finished|unavailable|failed|rejected/i })
    .waitFor();
  {
    const rows = p.locator("#judge-checks .row");
    assert.equal(await rows.count(), 5);
    const results = await rows.locator("code").allInnerTexts();
    console.log("Judge checks:", results.join(" | "));
    assert.match(results[0], /^\d+\.\d\d% fee$/);
    assert.match(results[1], /^\d+\.\d\d% fee$/);
    assert(parseFloat(results[1]) < parseFloat(results[0]));
    assert.deepEqual(results.slice(2), ["Rejected", "Rejected", "Rejected"]);
    const text = await p.locator("#judge-checks").innerText();
    assert.equal((text.match(/Simulated Core buy succeeds/g) || []).length, 2);
    assert.equal((text.match(/Simulated Core buy reverts/g) || []).length, 3);
  }
  if (!live) {
    // Test the read-only wallet preview using an address only. Never sign or send.
    const launch = JSON.parse(fs.readFileSync("web/public/openfour-v2.json"));
    await p.evaluate((address) => {
      window.ethereum = {
        request: async ({ method }) => {
          if (method === "eth_chainId") return "0x61";
          if (["eth_accounts", "eth_requestAccounts"].includes(method))
            return [address];
          throw Error("Signing disabled in tests");
        },
      };
    }, launch.legs[0].trader);
    await click("Connect test wallet");
    await click("Preview 100 CLV2");
    await p
      .locator("#chain [role=status]")
      .filter({
        hasText:
          /Simulation passed|rejected|error|failed|unavailable|Invalid|exhausted|closed/i,
      })
      .waitFor();
    console.log(
      "Preview:",
      await p.locator("#chain [role=status]").innerText(),
    );
    if (Date.now() < launch.end * 1000) await see("Maximum payment");
    await p.setViewportSize({ width: 390, height: 844 });
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.setViewportSize({ width: 1440, height: 960 });
    await p.route("https://bsc-testnet*/**", (route) =>
      route.fulfill({ json: { error: "Offline test" } }),
    );
    await click("Refresh");
    await see("SAVED SNAPSHOT");
    assert(
      await p
        .getByRole("button", { name: "Verify a fresh proof" })
        .isDisabled(),
    );
    await p.unroute("https://bsc-testnet*/**");
  }
  await click("Simulation");
  await click("Generate stealth addresses");
  await click("Direct receipt on this wallet");
  await see("linked by address");
  await click("Fresh stealth address");
  await see("Amount and timing stay public");
  await click("Reset with new identity");
  await click("Try flagged identity");
  await see("Identity not in clean set");
  await click("Generate Clean Lane proof");
  await see("Proof verified");
  console.log(
    "Browser fullProve",
    await p.locator("#proof .row code").nth(1).innerText(),
  );
  for (const [label, key] of [
    ["trader", "trader"],
    ["amount", "quoteAmount"],
    ["token", "token"],
    ["chainId", "chainId"],
  ]) {
    await click("Tamper " + label);
    await see(key + " rejected");
  }
  const slider = p.getByRole("slider");
  for (const [i, rate] of [100, 50, 25, 15, 10, 5, 1].entries()) {
    await slider.fill(String(i));
    assert.equal(
      await p.locator(".numbers strong").first().innerText(),
      rate + "%",
    );
  }
  await slider.fill("0");
  await click("Buy 4,000");
  await see("Exceed cap");
  await click("Exceed cap");
  await see("Over cap · standard fee 100%");
  await p.locator("#proof").evaluate((e) => e.scrollIntoView());
  await snap("proof");
  for (const name of ["Clean buyer", "Public auditor", "Chain observer"])
    await click(name);
  await click("Simulate graduation");
  await click("Claim badge");
  await see("Badge verified");
  await p.locator("#badge").evaluate((e) => e.scrollIntoView());
  await snap("badge");
  await click("Try 4STOCK");
  await see("6,000 DEMO");
  await see("1 BNC4 curve quote");
  await click("Generate Clean Lane proof");
  await see("Proof verified");
  const buttons = p.locator("#attacks button");
  for (let i = 0; i < 4; i++) {
    await buttons.nth(i).click();
    await p
      .locator("#attacks .trace h3")
      .filter({
        hasText: [
          "One identity",
          "Copied proof",
          "Root outside",
          "The buyer can still trade",
        ][i],
      })
      .waitFor();
    await see(
      i === 3 ? "DISCOUNT UNAVAILABLE · PUBLIC ROUTE OPEN" : "DISCOUNT DENIED",
    );
    assert.equal(await p.locator("#attacks em").innerText(), "100% fee");
    console.log("Attack", i + 1, "checked");
  }
  const evidence = JSON.parse(fs.readFileSync("web/public/testnet.json"));
  if (evidence.status === "pending") {
    await see("Awaiting public testnet");
    assert.equal(await p.locator("#evidence a").count(), 0);
  } else {
    await see("VERIFIED SNAPSHOT");
    const panel = p.locator("#evidence");
    const links = await panel
      .locator("a")
      .evaluateAll((els) => els.map((a) => a.href));
    const expected = [];
    for (const name of [
      "CleanLaneVerifier",
      "CleanLaneBadgeVerifier",
      "CleanLaneTradeModule",
      "CleanLaneCustomData",
    ]) {
      const { address } = evidence.contracts[name];
      await panel.getByText(address, { exact: false }).waitFor();
      expected.push("https://testnet.bscscan.com/address/" + address);
      expected.push("https://sourcify.dev/server/v2/contract/97/" + address);
    }
    for (const tx of evidence.transactions)
      expected.push("https://testnet.bscscan.com/tx/" + tx);
    assert.equal(expected.length, 11);
    assert.deepEqual(links.sort(), expected.sort());
    console.log(
      "Verified all 4 address links, 4 Sourcify links and 3 decision links",
    );
    if (!live) await panel.screenshot({ path: "tools/lab/live-evidence.png" });
  }
  await p.locator("#attacks").evaluate((e) => e.scrollIntoView());
  if (!live) await p.screenshot({ path: "tools/lab/panels.png" });
  await open("?demo=step");
  await click("Play");
  await click("Pause");
  for (let i = 2; i <= 6; i++) {
    await click("Next");
    await see(i + " / 6");
    if (i === 3) await see("Proof verified");
    if (i === 5) await see("Exceed cap");
    if (i === 6) await see("Badge verified");
  }
  await p.getByRole("button", { name: "Reset", exact: true }).click();
  await see("1 / 6");
  await p.setViewportSize({ width: 390, height: 844 });
  await open("?view=sim");
  await click("Generate identity");
  await p.evaluate(() => window.scrollTo(0, 0));
  await snap("mobile");
  await click("Sybil Wallet Switch");
  await see("DISCOUNT DENIED");
  await p.locator("#attacks").evaluate((e) => e.scrollIntoView());
  if (!live) await p.screenshot({ path: "tools/lab/mobile.png" });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  if (process.argv.includes("--auto")) {
    await p.setViewportSize({ width: 1440, height: 960 });
    await open("?demo=auto");
    const start = Date.now();
    for (let i = 1; i <= 6; i++) {
      await p.getByText(i + " / 6", { exact: true }).waitFor();
      console.log("Step", i, Math.round((Date.now() - start) / 1000), "s");
    }
    await see("Badge verified");
    await p.getByRole("button", { name: "Play", exact: true }).waitFor();
    console.log("Playback", Math.round((Date.now() - start) / 1000), "s");
  }
  assert.equal(Object.keys(assets).length, 4);
  assert(Object.values(assets).every((x) => x === 200));
  assert.equal(errors.length, 0);
  console.log("All interactions passed");
} finally {
  console.log(assets, errors);
  await browser.close();
  server.close();
}
