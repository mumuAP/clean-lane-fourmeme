import { Contract, keccak256, Interface, parseEther, id } from "ethers";
import assert from "node:assert/strict";
import fs from "node:fs";
import { exact } from "./evidence.mjs";
export async function verifyOpenFour(p) {
  const m = JSON.parse(fs.readFileSync("web/public/openfour-v2.json"));
  if (m.status === "pending") {
    console.log("PENDING developer-owned deployment");
    return;
  }
  assert.equal(m.chainId, 97);
  assert.equal(BigInt(await p.send("eth_chainId", [])), 97n);
  const market = new Contract(
    m.core,
    [
      "function tokens(address) view returns(uint32,address,uint256,address,string,string,uint256,uint256,uint256,address,address,address,address,address,address,address,uint256,bool,bool,bool)",
    ],
    p,
  );
  const cfg = await market.tokens(m.token);
  assert.equal(cfg[2], BigInt(m.presetId));
  assert.equal(cfg[12], m.trade);
  assert.equal(cfg[15], m.data);
  assert(!cfg[19]);
  const data = new Contract(
    m.data,
    [
      "function cap() view returns(uint256)",
      "function nullifierSpent(uint256) view returns(uint256)",
      "function curator() view returns(address)",
    ],
    p,
  );
  assert.equal(await data.curator(), m.governor);
  assert.equal(await data.nullifierSpent(m.nullifier), await data.cap());
  const logs = new Interface([
    "event TradeExecuted(address indexed token,address indexed trader,uint256 indexed presetId,bool isBuy,address quoteAsset,address vault,uint256 requestedTokenAmount,uint256 tokenAmount,uint256 curveQuoteAmount,uint256 traderQuoteAmount,uint256 lastPrice,uint256 slippageLimit,uint256 protocolFee,uint256 taxFee,uint256 devFee,uint256 antiSniperFee,uint256 totalRaised,uint256 remainingForSale)",
    "event Discount(uint256 indexed nullifier,address indexed trader,uint256 amount)",
    "event Activated(uint256 indexed id,uint256 root,bytes32 contentHash,uint256 count,uint256 policy)",
  ]);
  async function confirmed(hash) {
    const r = await p.getTransactionReceipt(hash);
    assert(r && r.status === 1 && r.hash === hash);
    return r;
  }
  function event(r, addr, name) {
    const row = r.logs.find(
      (l) =>
        l.address === addr && l.topics[0] === logs.getEvent(name).topicHash,
    );
    assert(row, name + " event missing");
    return logs.parseLog(row).args;
  }
  for (const name of [
    "LaneTradeV2",
    "LaneDataV2",
    "LaneValidatorV2",
    "CleanSetGovernor",
  ]) {
    const c = m.contracts[name];
    assert.equal((await confirmed(c.tx)).contractAddress, c.address);
    assert.equal(keccak256(await p.getCode(c.address)), c.codeHash);
    assert(await exact(name, c), name + " pending exact source verification");
    console.log(name, "exact_match");
  }
  assert.equal((await confirmed(m.txs.create)).to, m.core);
  assert.equal((await confirmed(m.txs.preset)).to, m.registry);
  assert.equal(
    event(await confirmed(m.txs.activate), m.governor, "Activated").id,
    1n,
  );
  assert.equal(m.legs.length, 4);
  assert.notEqual(m.legs[0].trader, m.legs[1].trader);
  for (const [i, leg] of m.legs.entries()) {
    const r = await confirmed(leg.tx);
    const x = event(r, m.core, "TradeExecuted");
    assert.equal(x.token.toLowerCase(), m.token.toLowerCase());
    assert.equal(x.isBuy, i < 3);
    assert.equal(x.trader, leg.trader);
    assert.equal(r.from, x.trader);
    assert.equal(x.tokenAmount, parseEther(["6000", "4000", "100", "50"][i]));
    assert.equal(x.traderQuoteAmount, BigInt(leg.quote));
    const diff =
      i === 3
        ? x.curveQuoteAmount - x.traderQuoteAmount
        : x.traderQuoteAmount - x.curveQuoteAmount;
    assert.equal(
      (diff * 10000n + x.curveQuoteAmount / 2n) / x.curveQuoteAmount,
      BigInt(leg.bps),
    );
    if (i < 2) {
      const d = event(r, m.data, "Discount");
      assert.equal(d.nullifier, BigInt(m.nullifier));
      assert.equal(d.amount, x.tokenAmount);
      assert.equal(leg.bps, 100);
    }
    if (i === 2) assert(leg.bps > 100);
  }
  assert(
    m.rejection.simulation &&
      m.rejection.coreSelector === id("CoreErrTradeRejected()").slice(0, 10) &&
      m.rejection.selector === id("InvalidProofOrQuota()").slice(0, 10),
  );
  console.log(
    "PASS developer-owned OpenFour deployment (created with the official fork-deploy kit): 3 buys, sale, governance and shared quota. Over-cap rejection was simulated.",
  );
}
