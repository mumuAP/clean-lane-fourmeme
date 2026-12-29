import assert from "node:assert/strict";
import fs from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import {
  AbiCoder,
  ContractFactory,
  Interface,
  JsonRpcProvider,
  Wallet,
  ZeroAddress,
  keccak256,
  parseEther,
  formatEther,
  randomBytes,
  hexlify,
} from "ethers";
import { connect97 } from "./testnet-rpc.mjs";
import { build, exe, link } from "./build-lab.mjs";
import {
  names,
  coreNames,
  verifyReceipts,
  verifySourcify,
  evidenceFile,
  exact,
} from "./evidence.mjs";

const live = process.argv.includes("--broadcast-97");
let anvil, provider;
async function sandbox() {
  // No default Anvil accounts, no real signer or remote RPC.
  const port = 22000 + Math.floor(Math.random() * 12000);
  anvil = spawn(
    exe("anvil"),
    [
      "--silent",
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--chain-id",
      "97",
      "--accounts",
      "0",
    ],
    { stdio: "ignore", windowsHide: true },
  );
  await wait(1200);
  assert(anvil.exitCode === null, "Anvil did not start");
  provider = new JsonRpcProvider("http://127.0.0.1:" + port, 97, {
    cacheTimeout: -1,
    batchMaxCount: 1,
  });
  assert(
    (await provider.send("web3_clientVersion", []))
      .toLowerCase()
      .includes("anvil"),
  );
  const ephemeral = new Wallet(hexlify(randomBytes(32)));
  await provider.send("anvil_setBalance", [
    ephemeral.address,
    "0xde0b6b3a7640000",
  ]);
  return ephemeral;
}
async function submit(name, artifact, record) {
  if (await exact(name, record)) return;
  const response = await fetch(
    "https://sourcify.dev/server/v2/verify/97/" + record.address,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...artifact.verification,
        creationTransactionHash: record.tx,
      }),
      signal: AbortSignal.timeout(45000),
    },
  );
  assert(response.ok, name + " submission HTTP " + response.status);
  const job = await response.json();
  assert(job.verificationId);
  console.log("Verification job", name, job.verificationId);
  for (let i = 0; i < 20; i++) {
    await wait(4000);
    const r = await fetch(
      "https://sourcify.dev/server/v2/verify/" + job.verificationId,
      { signal: AbortSignal.timeout(20000) },
    );
    assert(r.ok);
    const state = await r.json();
    if (state.isJobCompleted) {
      assert(!state.error, name + " verification rejected");
      return;
    }
  }
  throw Error("Sourcify verification is still pending");
}
async function run() {
  let signer;
  if (live) {
    provider = await connect97();
    const { signer97 } = await import("./testnet-wallet.mjs");
    signer = await signer97();
  } else signer = await sandbox();
  assert.equal(BigInt(await provider.send("eth_chainId", [])), 97n);
  const wallet = signer.connect(provider);
  const gasPrice = BigInt(await provider.send("eth_gasPrice", []));
  const balance = await provider.getBalance(wallet.address);
  if (live) {
    console.log(
      "Testnet operator",
      wallet.address,
      "balance",
      formatEther(balance),
      "tBNB",
    );
    if (!balance) {
      console.log("PENDING — obtain free tBNB first");
      return;
    }
  }
  const compiled = build();
  const journal = "tools/lab/testnet-journal.json";
  const e =
    live && fs.existsSync(journal)
      ? JSON.parse(fs.readFileSync(journal))
      : {
          chainId: 97,
          operator: wallet.address,
          contracts: {},
          transactions: [],
          sent: {},
        };
  assert.equal(e.operator, wallet.address);
  const save = () => {
    if (live) fs.writeFileSync(journal, JSON.stringify(e, null, 2));
  };
  let gas = 0n;
  async function send(id, request) {
    const digest = keccak256(request.data);
    const prev = e.sent[id];
    if (prev)
      assert(
        prev.digest === digest && prev.to === (request.to ?? null),
        "Journal differs. Review before resuming.",
      );
    else {
      assert.equal(BigInt(await provider.send("eth_chainId", [])), 97n);
      console.log("Estimating", id);
      const estimate = await wallet.estimateGas(request);
      const gasLimit = (estimate * 125n) / 100n;
      if (live)
        assert(
          gasLimit * gasPrice <= parseEther("0.06") &&
            gasLimit * gasPrice <= (await provider.getBalance(wallet.address)),
          "Check test gas balance or price",
        );
      const tx = await wallet.sendTransaction({
        ...request,
        chainId: 97,
        value: 0n,
        type: 0,
        gasPrice,
        gasLimit,
      });
      e.sent[id] = { tx: tx.hash, digest, to: request.to ?? null };
      save();
    }
    // Poll receipts directly, including transactions already mined by Anvil.
    let r;
    for (let attempt = 0; attempt < 60 && !r; attempt++) {
      r = await provider.getTransactionReceipt(e.sent[id].tx);
      if (!r) await wait(live ? 1500 : 250);
    }
    assert(r && r.status === 1, "Missing successful receipt");
    gas += r.gasUsed;
    console.log(
      live ? "BSC Testnet" : "Local Anvil",
      id,
      "gas",
      String(r.gasUsed),
    );
    return r;
  }
  const addr = (n) => e.contracts[n]?.address;
  for (const name of names) {
    const item = compiled[name],
      h = addr("IndependentLaneLab");
    const params =
      name === "IndependentLaneLab"
        ? [ZeroAddress]
        : name === "CleanLaneTradeModule"
          ? [h, ZeroAddress]
          : name === "CleanLaneCustomData"
            ? [
                h,
                ZeroAddress,
                addr("CleanLaneVerifier"),
                addr("CleanLaneBadgeVerifier"),
              ]
            : [];
    const factory = new ContractFactory(
      item.abi,
      link(item.bytecode ?? item.evm.bytecode, addr("PoseidonT3")),
    );
    const r = await send(name, await factory.getDeployTransaction(...params));
    const code = await provider.getCode(r.contractAddress);
    assert(code !== "0x");
    const actual = keccak256(code);
    if (e.contracts[name]) assert.equal(e.contracts[name].codeHash, actual);
    e.contracts[name] = {
      address: r.contractAddress,
      tx: r.hash,
      codeHash: actual,
    };
    save();
  }
  const lab = addr("IndependentLaneLab");
  const abi = new Interface(compiled.IndependentLaneLab.abi);
  if (!e.packed) {
    e.packed = execFileSync(
      process.execPath,
      ["scripts/gen-fixtures.mjs", lab],
      { encoding: "utf8" },
    ).trim();
    save();
  }
  const [root, leaves, , , , pa, pb, pc] = AbiCoder.defaultAbiCoder().decode(
    [
      "uint256",
      "uint256[]",
      "address",
      "address",
      "address",
      "bytes",
      "bytes",
      "bytes",
      "bytes",
    ],
    e.packed,
  );
  const call = (id, fn, args) =>
    send(id, { to: lab, data: abi.encodeFunctionData(fn, args) });
  e.configure = (
    await call("configure", "configure", [
      addr("CleanLaneTradeModule"),
      addr("CleanLaneCustomData"),
      addr("CleanLaneVerifier"),
      root,
      leaves[1],
    ])
  ).hash;
  for (const [i, proof] of [pa, pb, pc].entries()) {
    e.transactions[i] = (
      await call("scenario" + (i + 1), "demonstrate", [proof])
    ).hash;
    save();
  }
  await verifyReceipts(provider, e);
  console.log(
    "Verified three independent decisions: 100, 10000, 10000 bps. Gas",
    String(gas),
  );
  if (!live) {
    const invalid = {
      ...e,
      transactions: [e.transactions[1], e.transactions[0], e.transactions[2]],
    };
    await assert.rejects(verifyReceipts(provider, invalid));
    console.log(
      "Reordered receipts rejected. Local rehearsal only. No public evidence written.",
    );
    return;
  }
  await publishEvidence(compiled, e);
}

// Verification can be retried without loading a signer or sending transactions.
async function retryVerification() {
  const e = JSON.parse(fs.readFileSync("tools/lab/testnet-journal.json"));
  provider = await connect97();
  await verifyReceipts(provider, e);
  await publishEvidence(build(), e);
}
async function publishEvidence(compiled, e) {
  for (const name of coreNames)
    await submit(name, compiled[name], e.contracts[name]);
  await verifySourcify(e);
  const { contracts, operator, transactions, configure } = e;
  fs.writeFileSync(
    evidenceFile,
    JSON.stringify(
      {
        chainId: 97,
        status: "verified",
        contracts,
        operator,
        transactions,
        configure,
        checkedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );
}
try {
  if (process.argv.includes("--verify-only")) await retryVerification();
  else await run();
} catch (e) {
  // Do not log RPC payloads or signed transaction bodies.
  console.error(
    "Stopped:",
    e.code ?? e.name,
    e.code === "ERR_ASSERTION"
      ? e.message.slice(0, 140)
      : e.message?.split(" (")[0].slice(0, 95),
  );
  process.exitCode = 1;
} finally {
  provider?.destroy();
  anvil?.kill();
}
