# Clean Lane

**A 1% early-buy fee for verified clean-set members, up to 1% of supply per identity.** A Four.meme / OpenFour entry for Private Moves, Public Memes in the BNB Chain Privacy Hackathon.

[Launch demo](https://mumuap.github.io/clean-lane-fourmeme/) · [Demo video v3](https://mumuap.github.io/clean-lane-fourmeme/demo-v3.mp4) · [Earlier demo video v2](https://mumuap.github.io/clean-lane-fourmeme/demo-v2.mp4) · [Earlier demo video v1](https://mumuap.github.io/clean-lane-fourmeme/demo.mp4) · [Guided tour](https://mumuap.github.io/clean-lane-fourmeme/?demo=step) · [Threat model](docs/THREAT_MODEL.md) · [Test evidence](docs/TEST_RESULTS.md)

## BSC Testnet · chain 97

**R3 runs on a developer-owned OpenFour deployment (created with the official fork-deploy kit).** Only the official owner can authorize official modules. This deployment has no official registration or endorsement. Open **On-chain** on the [published site](https://mumuap.github.io/clean-lane-fourmeme/) to read live state, verify a proof and preview a buy without sending a transaction. Watch the [R3 demo video](https://mumuap.github.io/clean-lane-fourmeme/demo-v3.mp4).

[Addresses and receipts](docs/MECHANISM.md#chain-97-receipts) · [Preset](presets/clean-lane-v2.json) · [Self-review](docs/SECURITY_REVIEW.md) · [Legacy decision records](docs/TESTNET.md)

Two wallets spent one credential's 10,000 CLV2 quota at 1%. A simulated extra order was rejected. A separate public buy paid 11% and a sale paid 1%. The 30-day window closes on January 29, 2027 UTC. Demo credentials are public and carry **no privacy**. Anyone can exhaust a shared quota. Read the current list, remaining quota and receipts before relying on a historical fill.

## Four.meme judging guide

The [partner rubric](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) lists provisional weights. The checklist below applies to the current R3 release on the published site.

| Criterion | Weight | Where to check |
|---|---:|---|
| Privacy & threat model | 30% | [ASP governance, false bans and fallback](docs/THREAT_MODEL.md#asp-governance--anti-censorship) and [proof inputs](circuits/cleanLane.circom) |
| Ecosystem fit | 25% | [v2 modules](contracts/src/v2/LaneV2.sol) and [settlement](docs/MECHANISM.md#chain-97-receipts) |
| Innovation | 20% | [Shared quota across wallets](contracts/src/v2/LaneV2.sol) and [4STOCK use case](#4stock-quote-scenario) |
| Execution | 15% | [Reproducible checks](docs/TEST_RESULTS.md) and [independent evidence checks](scripts/verify-live.mjs) |
| UX | 10% | [On-chain tab](web/OnChain.tsx) and [desktop and mobile walkthrough](scripts/browser.mjs) |

A launch surcharge catches a regular buyer alongside a bot. Clean Lane lets buyers prove that a curator included their identity, without naming the member. Each trade reveals a token-scoped identifier. Moving to another wallet cannot reset the discount quota.

![Interactive launch fee simulator](screenshots/launch.png)

## One minute for judges

Start with **On-chain**. Rebuild the list and check a fresh browser proof by RPC without signing. A chain 97 wallet is optional for an exact buy with a maximum payment. Snapshot mode disables live actions. The following walkthrough uses the separate v1 simulation.

1. Move the block slider from zero to six and back. At zero the simulated 1 BNB curve quote costs 2 BNB unproven or 1.01 BNB with a valid proof.
2. Generate an identity and try the flagged member. Generate a Clean Lane proof. Change the trader in the public inputs to see verification fail.
3. Use B for the remaining 4,000 tokens. Try C above the cap. Compare what a copy-bot and auditor see.
4. Simulate graduation, claim the badge, then expand the testnet addresses. Use Play in the guided tour for a longer walkthrough.

## 4STOCK quote scenario

**Try 4STOCK** switches the synthetic v1 simulator to a BNC4-denominated quote for DEMO tokens. Its one-unit curve quote is illustrative. The same token-scoped quota applies across wallets. Funding and timing can still identify the buyer.

In the [Stock4 Tax V1 route](https://github.com/four-meme-community/openfour-docs/blob/079a45e/docs/mechanisms/4stock-to-bstock-SIH.md), graduation leads to a PancakeSwap Infinity SIH pool. Track Stock4SihManager.MemePoolCreated(meme, quote, poolId) and replace the active pool for that meme on a 4Stock to bStock switch. There is no second MigrateExecuted event for that switch.

The local fork checks the testnet quote token symbol and 18 decimals only. CLV2 uses the standard Bonding V1 slots with wrapped test BNB. The separate tax token, SIH wiring, live BNC4 settlement and bStock migration are outside this test.

## What is real vs simulated

Run `npm run simulate` for a [fixed-seed comparison of early fills](docs/SIMULATION.md). In this synthetic simulation, bots received 2.000% of early fills under **CappedAccess** mode, compared with 33.242% without protection and 18.544% with per-address caps. CappedAccess is not deployed: the deployed CLV2 token uses **CappedFee**, which still permits public purchases at a higher fee, and this simulation does not measure CappedFee.

| Layer | Evidence and boundary |
|---|---|
| Browser | Semaphore identity, two depth-20 Groth16 circuits, snarkjs fullProve and verify, fresh ScopeLift ERC-5564 addresses and recipient checks. Private inputs stay in memory. |
| Independent chain 97 lab | [Verified snapshot](web/public/testnet.json) · One operator relayed three proof-bound traders. The lab recorded fee decisions without transferring tokens. Recheck with `npm run verify:live`. |
| Chain 97 v2 | [Real CLV2 settlement](docs/MECHANISM.md). Proof verification and over-cap simulation use read-only calls. Only CappedFee is deployed. The demo operator controls all three governor signers. |
| Local fork | Forge runs the official testnet bytecode at the original addresses. Local-only owners authorize modules and signer. Only the v1 test raises the fee ceiling. V2 keeps 1,000 bps. The fork itself publishes no transactions. |
| Simulation | Synthetic identities, exclusion labels, token identifier, quotes, accounting, graduation and badge ledger. No wallet, persistent database, relay, token purchase or Announcer call. |

## Legacy v1 integration on a local fork

We copied the Bonding V1 preset on a direct BSC Testnet fork and replaced Trade (slot 3) and CustomData (slot 5). Core anti-sniper is disabled. On buys the module subtracts both base components (50 + 50 bps here) from the target, floored at zero. The unproven totals are **100%, 50%, 25%, 15%, 10%, 5%, 1%** across offsets 0 through 6+. A valid in-cap proof removes the FeeTier. Malformed and over-cap proofs fall back to the normal wall. Sells have no surcharge.

[PresetValidator](contracts/test/PresetValidator.t.sol) checks all six slots and the effective fee limits at creation. The original ceiling fails that check. Only the official owner can authorize new modules on the public network. The fork owner raised FeeRouter maxTaxBps from **1,000 to 10,000**. The first four rungs exceed the original ceiling. This module-level reproduction uses the target mainnet schedule from the design brief. The testnet native ladder is stretched. The separate burn-style recipient receives the surcharge outside vault.antiSniperQuoteAccrued(). A production launch needs an approved limit, approved preset, audited treasury and explicit burn or redistribution rules.

| Testnet source | Address |
|---|---|
| Registry | 0xE5014c0616e528B0ABF7CC120A58032c1FbE7060 |
| FeeRouter | 0x5BEA99298A6E731897ef2516EafC1f0289e0cc87 |
| Core | 0xd6DAC7815A3B007822E0829bcDB3f193041285Db |
| CreateDeployer | 0x8B67c37f17856B13Ff86A33Cc5386bC0A589D37B |
| Tools | 0xdECbE01E91A3c0Abf841d3E32c1587a3b62E38c6 |

[Official source manifest](https://github.com/four-meme-community/openfour-docs/blob/079a45e/developer/fork-deploy/source/bsctestnet.json) · [Architecture, proof ABI and setup](docs/ARCHITECTURE.md)

## Proofs and limits

* Buy, 6,699 constraints. Public order is nullifierHash, cleanSetRoot, scope, trader, token, chainId, quoteAmount. The final value is requested token units.
* Badge, 6,158 constraints. Public order is badgeNullifier, earlyBuyersRoot, token, badgeScope, claimer, chainId.
* Hermez power 14 with one development contribution per circuit. Production requires an independent multi-party setup and audit.
* The curator controls inclusion. One credential cannot guarantee one person. Public amounts, timing, funding and repeated nullifiers limit privacy. A one-member badge set gives no practical anonymity.

## Run locally on Windows or Linux

Use Node 24, npm and Foundry 1.7.1 with forge on PATH (or tools/forge.exe on Windows). In PowerShell use npm.cmd if scripts are disabled. Commands start at the repository root.

```sh
npm ci
npm --prefix web ci
npm test
npm run test:fork
npm --prefix web run build
npm run browser -- --no-snap
npm run verify-set
npm run verify:live
npm --prefix web run preview
```

For a local launch rehearsal see [pinned prerequisites](docs/MECHANISM.md#reproduce-without-signing). The browser smoke test starts a loopback server and uses installed Chrome or Edge. The fork harness reads public chain 97 state and enables Forge FFI for the reviewed Node fixture script. No keys or .env files are required. Unit tests regenerate the public fixture. The demo uses the checked-in WASM and proving keys.

## Deployment

The main branch workflow installs the web lockfile, checks TypeScript, builds with Vite and publishes web/dist including .nojekyll to gh-pages. Pages serves that branch at its root. The published site is built from main. Use `npm run browser -- --no-snap` to run the browser checks.

## Prior Work & Differentiation

The author also built Veil Agent Pay (Zama) and AnomaPay Agent Desk (AnomaPay) for this hackathon. Clean Lane was written separately and shares no code with them.

The author's track survey counted roughly nine sealed-bid or commit-reveal entries. Such designs hide bids until reveal, when a participant may still choose to abort. Juice combines ZK eligibility, holding tiers, fee discounts and Nym. Clean Lane focuses on the launch surcharge. A curator screens known clusters and insiders. The v1 module reproduces the seven target rates, limits discounted volume across ERC-5564 addresses and uses a separate badge domain. Address rotation makes address-only tracking harder. A bot reading the trading nullifier can still group discounted buys within a launch.

## Credits and licensing

Built with AI assistance (OpenAI Codex). Independent hackathon entry, not affiliated with Four.meme, OpenFour or BNB Chain.

| Material | License |
|---|---|
| Original app sources, modules, tests, docs | [MIT](LICENSE) |
| Circuits and generated Solidity verifiers | [GPL-3.0](LICENSE-GPL-3.0.txt) |
| OpenFour interfaces, bundled dependencies and other credits | [Notices](THIRD_PARTY_LICENSES.md) |

[Video script](docs/VIDEO_SCRIPT.md) · [Draft submission](docs/SUBMISSION_COPY.md)


