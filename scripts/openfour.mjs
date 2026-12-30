import "./sdk.mjs";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import assert from "node:assert/strict";
import path from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import {
  Wallet,
  Contract,
  ContractFactory,
  Interface,
  JsonRpcProvider,
  AbiCoder,
  ZeroAddress,
  ZeroHash,
  id,
  parseEther,
  formatEther,
  keccak256,
  getBytes,
  solidityPackedKeccak256,
} from "ethers";
import { read, save, submit, receipt } from "./openfour-journal.mjs";
import { exe, build, link } from "./build-lab.mjs";
import { connect97 } from "./testnet-rpc.mjs";
const kit = "tools/openfour/developer/fork-deploy",
  pin = "079a45e9c3358c9f357c84f336c7d915c9f0e9fc";
const live = process.argv.includes("--live97");
fs.mkdirSync("tools/lab", { recursive: true });
const dir = live
  ? "tools/lab/openfour-live"
  : fs.mkdtempSync("tools/lab/openfour-local-");
fs.mkdirSync(dir, { recursive: true });
const journal = dir + "/actions.json",
  kitLog = dir + "/kit.json",
  estimate = "tools/lab/openfour-estimate.json";
const source = read(kit + "/source/bsctestnet.json");
const url = "https://bsc-testnet-rpc.publicnode.com";
let proc,
  p,
  owner,
  price,
  stage = "start";
function step(s) {
  stage = s;
  console.log(s);
}
async function start() {
  assert.equal(
    execFileSync("git", ["-C", "tools/openfour", "rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim(),
    pin,
  );
  assert(
    !execFileSync("git", ["-C", "tools/openfour", "status", "--porcelain"], {
      encoding: "utf8",
    }).trim(),
  );
  assert(
    !fs.existsSync(kit + "/.env") &&
      !fs.existsSync("tools/openfour/developer/.env"),
  );
  let rpc = url;
  if (live) {
    p = await connect97();
    rpc = p._getConnection().url;
    owner = (await (await import("./testnet-wallet.mjs")).signer97()).connect(
      p,
    );
    assert.equal(owner.address, "0xb4710385ddc0205848712b3eA7a23Ad93E508f47");
    price = BigInt(await p.send("eth_gasPrice", []));
    const est = read(estimate);
    assert(est.pin === pin && est.success && est.gas > 0);
    const required = ((BigInt(est.gas) * price + BigInt(est.value)) * 3n) / 2n;
    const balance = await p.getBalance(owner.address);
    console.log(
      "Before",
      formatEther(balance),
      "required with 50% reserve",
      formatEther(required),
      "tBNB",
    );
    assert(balance >= required && price <= 1000000000n);
    for (const f of [kitLog, journal])
      if (fs.existsSync(f))
        for (const tx of Object.values(read(f))) {
          const prior = await p.getTransaction(tx.hash);
          if (prior) await receipt(p, tx.hash);
          else
            assert.equal(
              await p.getTransactionCount(tx.from, "pending"),
              tx.nonce,
            );
        }
  } else {
    const port = 23000 + Math.floor(Math.random() * 15000);
    rpc = "http://127.0.0.1:" + port;
    proc = spawn(
      exe("anvil"),
      [
        "--host",
        "127.0.0.1",
        "--port",
        String(port),
        "--fork-url",
        url,
        "--chain-id",
        "97",
        "--accounts",
        "0",
        "--silent",
        "--no-rate-limit",
        "--base-fee",
        "0",
      ],
      { windowsHide: true, stdio: "ignore" },
    );
    for (let i = 0; i < 120; i++) {
      try {
        const resp = await fetch(rpc, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: 1,
            method: "eth_chainId",
            params: [],
            jsonrpc: "2.0",
          }),
        });
        if ((await resp.json()).result === "0x61") break;
      } catch {}
      await wait(500);
      assert(proc.exitCode === null, "Anvil stopped");
    }
    p = new JsonRpcProvider(rpc, 97, { cacheTimeout: -1, batchMaxCount: 1 });
    assert(
      (await p.send("web3_clientVersion", [])).toLowerCase().includes("anvil"),
    );
    owner = Wallet.createRandom().connect(p);
    price = 110000000n;
    await p.send("anvil_setBalance", [owner.address, "0xde0b6b3a7640000"]);
  }
  assert.equal(BigInt(await p.send("eth_chainId", [])), 97n);
  step("Official kit on " + (live ? "chain 97" : "local fork") + " " + dir);
  if (!fs.existsSync(dir + "/fork.json")) {
    const src = dir + "/source.json";
    save(src, { ...source, presets: { bondingV1: source.presets.bondingV1 } });
    const child = spawn(
      process.execPath,
      [
        "--import",
        "./scripts/openfour-preload.mjs",
        kit + "/fork-from-chain.js",
      ],
      {
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
        env: {
          PATH: process.env.PATH,
          SystemRoot: process.env.SystemRoot,
          RPC_URL: rpc,
          DEPLOYER_PRIVATE_KEY: owner.privateKey,
          LANE_JOURNAL: path.resolve(kitLog),
          LANE_PRICE: String(price),
          SOURCE_DEPLOYMENT: path.resolve(src),
        },
      },
    );
    let cause = "unknown";
    child.stdout.on("data", (buf) => {
      const n = buf.toString().match(/tx=(0x[0-9a-f]{64})/i);
      if (n) console.log("Kit receipt", n[1]);
    });
    child.stderr.on("data", (buf) => {
      const s = buf.toString();
      cause =
        s.match(/(?:code=|Error: |Error \[)([A-Za-z_0-9 ]{1,50})/)?.[1] ??
        cause;
      const pos = s.match(
        /(?:fork-from-chain.js|openfour-journal.mjs|openfour-preload.mjs):\d+/g,
      );
      if (pos) console.log(pos.slice(0, 4));
    });
    const status = await new Promise((resolve) => child.on("exit", resolve));
    if (status !== 0) {
      console.log(
        "Kit error category",
        cause.replace(/[A-Fa-f0-9]{8,}/g, "..."),
      );
      throw Error("kit");
    }
    const fork = read(kit + "/out/fork-deployment.json");
    assert.equal(fork.deployer, owner.address);
    save(dir + "/fork.json", fork);
  }
  const fork = read(dir + "/fork.json");
  assert.equal(fork.deployer, owner.address);
  for (const k of ["core", "registry", "feeRouter", "createDeployer"])
    assert(
      fork.addresses[k].toLowerCase() !== source.addresses[k].toLowerCase(),
    );
  return fork;
}
const manifest = "web/public/openfour-v2.json";
const abi = AbiCoder.defaultAbiCoder(),
  u = parseEther;
const coreAbi = [
  "function buy(address,uint256,uint256,uint256,bytes) payable",
  "function sell(address,uint256,uint256,uint256,bytes)",
  "function createToken(bytes,bytes) returns(address)",
  "function tokens(address) view returns(uint32,address,uint256,address,string,string,uint256,uint256,uint256,address,address,address,address,address,address,address,uint256,bool,bool,bool)",
  "event TradeExecuted(address indexed token,address indexed trader,uint256 indexed presetId,bool isBuy,address quoteAsset,address vault,uint256 requestedTokenAmount,uint256 tokenAmount,uint256 curveQuoteAmount,uint256 traderQuoteAmount,uint256 lastPrice,uint256 slippageLimit,uint256 protocolFee,uint256 taxFee,uint256 devFee,uint256 antiSniperFee,uint256 totalRaised,uint256 remainingForSale)",
];
const presetType =
  "(uint256,string,string,string,bool,bool,address,bytes32,bytes32,bytes32,bytes32,bytes32,bytes32,bytes32,address)";
const registryAbi = [
  "function owner() view returns(address)",
  "function getPreset(uint256) view returns(" + presetType + ")",
  "function upsertModule(bytes32,address,uint8,(bytes32,string,string,string,address,uint16),bool)",
  "function upsertPreset(" + presetType + ")",
];
const txs = {};
async function send(label, req, w = owner) {
  step(label);
  const r = await submit(w, journal, label, req, price);
  txs[label] = r.hash;
  return r;
}
async function invoke(label, c, fn, args, value = 0n, w = owner) {
  return send(
    label,
    { to: c.target, data: c.interface.encodeFunctionData(fn, args), value },
    w,
  );
}
async function fixed(name, fn) {
  const f = dir + "/" + name + ".json";
  if (!fs.existsSync(f)) save(f, await fn());
  return read(f);
}
async function run() {
  if (live && fs.existsSync(manifest) && read(manifest).core)
    throw Error("Already deployed. Use the read-only checks.");
  const fork = await start();
  const { core, registry, feeRouter, createDeployer, wbnb } = fork.addresses;
  const reg = new Contract(registry, registryAbi, p),
    market = new Contract(core, coreAbi, p);
  assert.equal(await reg.owner(), owner.address);
  const old = read("web/public/testnet.json").contracts;
  const compiled = build([
    "LaneTradeV2",
    "LaneDataV2",
    "LaneValidatorV2",
    "CleanSetGovernor",
  ]);
  const contracts = {};
  async function deploy(name, args) {
    const c = compiled[name];
    const factory = new ContractFactory(
      c.abi,
      link(c.evm.bytecode, old.PoseidonT3.address),
    );
    const r = await send(name, await factory.getDeployTransaction(...args));
    const address = r.contractAddress;
    contracts[name] = {
      address,
      tx: r.hash,
      codeHash: keccak256(await p.getCode(address)),
    };
    return new Contract(address, c.abi, p);
  }
  const derive = async (n) =>
    new Wallet(
      keccak256(
        await owner.signMessage(
          "Clean Lane / chain 97 / isolated demo signer / " + core + " / " + n,
        ),
      ),
      p,
    );
  const second = await derive(2),
    third = await derive(3);
  const { demoList, rebuild, demoIdentity } =
    await import("../web/clean-set.mjs");
  const { buy } = await import("../web/protocol.mjs");
  const { groth16 } = await import("snarkjs");
  const list = read("web/public/clean-set.json"),
    { tuple, clean } = rebuild(list);
  const gov = await deploy("CleanSetGovernor", [
    [owner.address, second.address, third.address],
    2,
    60,
    60,
    8,
    rebuild(demoList(1)).tuple,
  ]);
  const trade = await deploy("LaneTradeV2", [core, createDeployer]);
  const data = await deploy("LaneDataV2", [
    core,
    createDeployer,
    old.CleanLaneVerifier.address,
    old.CleanLaneBadgeVerifier.address,
  ]);
  const base = Array.from(await reg.getPreset(fork.presets.bondingV1));
  const presetId = "202701160097";
  base[0] = BigInt(presetId);
  base[1] = "Clean Lane V2";
  base[2] = "Testnet capped fees";
  base[3] = "2.0.0";
  base[14] = owner.address;
  for (const [slot, key, impl, index] of [
    [3, "module.trade.clean_lane_v2", trade, 10],
    [5, "module.data.clean_lane_v2", data, 13],
  ]) {
    base[index] = id(key);
    await invoke("register" + slot, reg, "upsertModule", [
      id(key),
      impl.target,
      slot,
      [id(key), "2.0.0", key, "Clean Lane V2", owner.address, 0],
      true,
    ]);
  }
  const v = await deploy("LaneValidatorV2", [
    registry,
    feeRouter,
    base,
    wbnb,
    gov.target,
  ]);
  base[6] = v.target;
  await invoke("preset", reg, "upsertPreset", [base]);
  await send("testGas", { to: second.address, value: u("0.002") });
  await invoke("propose", gov, "propose", [tuple]);
  await invoke("approveRoot", gov, "vote", [1], 0n, second);
  if (await gov.eta()) {
    if (!live) {
      await p.send("evm_increaseTime", [62]);
      await p.send("evm_mine", []);
    } else
      while (BigInt((await p.getBlock("latest")).timestamp) < (await gov.eta()))
        await wait(3000);
  }
  await invoke("activate", gov, "activate", [1]);
  assert.equal(await gov.root(), clean.root);
  const params = [
    "Clean Lane Demo",
    "CLV2",
    "",
    u("1000000"),
    u("800000"),
    u("0.1"),
    wbnb,
    ZeroHash,
    "0x",
    "0x",
    "0x",
    abi.encode(["uint8", "uint32"], [0, 2592000]),
    "0x",
    abi.encode(
      ["uint256", "address", "address", "uint32"],
      [u("1000000"), gov.target, owner.address, 3],
    ),
  ];
  const stamp = await fixed("timestamp", async () =>
    Number((await p.getBlock("latest")).timestamp),
  );
  const create = abi.encode(
    [
      "(uint256,uint256,uint256,uint256,uint256,bool,address,(string,string,string,uint256,uint256,uint256,address,bytes32,bytes,bytes,bytes,bytes,bytes,bytes))",
    ],
    [[stamp, presetId, stamp + 86400, 0, 0, false, ZeroAddress, params]],
  );
  const sig = await owner.signMessage(
    getBytes(
      solidityPackedKeccak256(
        ["string", "uint256", "address", "bytes32"],
        ["createOpenFourToken", 97, owner.address, keccak256(create)],
      ),
    ),
  );
  const launch = await invoke("create", market, "createToken", [create, sig]);
  const token =
    "0x" +
    launch.logs
      .find(
        (l) =>
          l.address === core &&
          l.topics.length === 4 &&
          BigInt(l.topics[1]) === BigInt(presetId),
      )
      .topics[3].slice(-40);
  const config = await market.tokens(token);
  assert.equal(config[2], BigInt(presetId));
  assert(!config[19]);
  const dm = data.attach(config[15]),
    tm = trade.attach(config[12]);
  const trader = demoIdentity(0);
  async function proof(wallet, amount) {
    const input = buy(trader, clean, BigInt(token), wallet.address, u(amount));
    const { proof, publicSignals } = await groth16.fullProve(
      input,
      "web/public/zk/cleanLane.wasm",
      "web/public/zk/cleanLane_final.zkey",
    );
    const arr = JSON.parse(
      "[" + (await groth16.exportSolidityCallData(proof, publicSignals)) + "]",
    );
    return {
      proof: abi.encode(
        ["uint256[2]", "uint256[2][2]", "uint256[2]", "uint256[7]"],
        arr,
      ),
      nf: publicSignals[0],
    };
  }
  const a = await fixed("a", () => proof(owner, "6000")),
    b = await fixed("b", () => proof(second, "4000")),
    c = await fixed("c", () => proof(second, "1"));
  assert(a.nf === b.nf && a.nf === c.nf);
  const max = u("0.001");
  const legs = [];
  async function deal(label, w, amount, pr, sell = false) {
    const r = await invoke(
      label,
      market,
      sell ? "sell" : "buy",
      [token, u(amount), sell ? 1n : max, 0, pr],
      sell ? 0n : max,
      w,
    );
    const ev = r.logs.find(
      (l) =>
        l.address === core &&
        l.topics[0] === market.interface.getEvent("TradeExecuted").topicHash,
    );
    const x = market.interface.parseLog(ev).args;
    assert(
      x.trader === w.address &&
        x.tokenAmount === u(amount) &&
        x.isBuy === !sell &&
        x.traderQuoteAmount > 0n,
    );
    const q = x.curveQuoteAmount;
    const rate =
      ((sell ? q - x.traderQuoteAmount : x.traderQuoteAmount - q) * 10000n +
        q / 2n) /
      q;
    console.log(
      "Settled",
      label,
      String(x.traderQuoteAmount),
      "wei",
      String(rate),
      "bps",
    );
    legs.push({
      label,
      tx: r.hash,
      trader: w.address,
      amount: x.tokenAmount,
      quote: x.traderQuoteAmount,
      bps: Number(rate),
      block: r.blockNumber,
    });
  }
  await deal("memberA", owner, "6000", a.proof);
  await deal("memberB", second, "4000", b.proof);
  assert.equal(await dm.nullifierSpent(a.nf), u("10000"));
  step("simulate over quota");
  const check = await tm.evaluate([
    token,
    second.address,
    u("1"),
    true,
    0,
    0,
    0,
    0,
    0,
    c.proof,
  ]);
  assert(
    !check.allowed &&
      check.revertData ===
        trade.interface.getError("InvalidProofOrQuota").selector,
  );
  let rejection = "";
  try {
    await market.buy.staticCall(token, u("1"), max, 0, c.proof, {
      value: max,
      from: second.address,
    });
  } catch (err) {
    rejection = err.data?.slice(0, 10);
    console.log("Core simulation", err.code, rejection);
    assert.equal(err.code, "CALL_EXCEPTION");
  }
  assert.equal(rejection, id("CoreErrTradeRejected()").slice(0, 10));
  await deal("public", owner, "100", "0x");
  const erc = new Contract(
    token,
    [
      "function approve(address,uint256) returns(bool)",
      "function balanceOf(address) view returns(uint256)",
    ],
    p,
  );
  await invoke("allowSale", erc, "approve", [core, u("50")]);
  await deal("sell", owner, "50", "0x", true);
  const entries = [
    ...Object.values(read(kitLog)),
    ...Object.values(read(journal)),
  ];
  let gas = 0n,
    value = 0n;
  for (const tx of entries) {
    const r = await receipt(p, tx.hash);
    gas += r.gasUsed;
    value += BigInt(tx.value);
  }
  console.log(
    "Total gas",
    String(gas),
    "gross value",
    formatEther(value),
    "reserve",
    formatEther(((gas * price + value) * 3n) / 2n),
  );
  assert.equal(legs[0].bps, 100);
  assert.equal(legs[1].bps, 100);
  assert(legs[2].bps > 100);
  if (!live) {
    save(estimate, { pin, success: true, gas, value });
    return;
  }
  const result = {
    chainId: 97,
    kit: pin,
    tools: fork.addresses.tools,
    status: "settled",
    core,
    registry,
    createDeployer,
    feeRouter,
    wbnb,
    presetId,
    token,
    trade: tm.target,
    data: dm.target,
    governor: gov.target,
    end: Number(await tm.end()),
    contracts,
    txs,
    legs,
    rejection: {
      simulation: true,
      selector: check.revertData,
      coreSelector: rejection,
    },
    nullifier: a.nf,
    kitTransactions: Object.values(read(kitLog)).map((t) => t.hash),
  };
  save(manifest, result);
  console.log("After", formatEther(await p.getBalance(owner.address)));
}
try {
  await run();
  process.exitCode = 0;
} catch (err) {
  console.error(
    "Stopped at",
    stage,
    err.code ?? err.name,
    err.data?.slice?.(0, 10) ?? "",
    err.stack?.match(/openfour[^: ]*\.mjs:\d+/g)?.slice(0, 5),
  );
  process.exitCode = 1;
} finally {
  p?.destroy();
  proc?.kill();
  process.exit(process.exitCode ?? 1);
}
