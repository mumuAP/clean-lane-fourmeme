# Clean Lane

**A 1% early-buy fee for verified clean-set members, up to 1% of supply per identity.** A Four.meme / OpenFour entry for Private Moves, Public Memes in the BNB Chain Privacy Hackathon.

[For judges](#for-judges) · [How Clean Lane differs](#how-clean-lane-differs) · [Launch demo](https://mumuap.github.io/clean-lane-fourmeme/) · [Demo video v3](https://mumuap.github.io/clean-lane-fourmeme/demo-v3.mp4) · [Earlier demo video v2](https://mumuap.github.io/clean-lane-fourmeme/demo-v2.mp4) · [Earlier demo video v1](https://mumuap.github.io/clean-lane-fourmeme/demo.mp4) · [Guided tour](https://mumuap.github.io/clean-lane-fourmeme/?demo=step) · [Threat model](docs/THREAT_MODEL.md) · [Test evidence](docs/TEST_RESULTS.md) · [Real Four.meme trades](docs/FOURMEME_HISTORY.md)

## BSC Testnet · chain 97

**R3 runs on a developer-owned OpenFour deployment (created with the official fork-deploy kit).** Only the official owner can authorize official modules. This deployment has no official registration or endorsement. Open **On-chain** on the [published site](https://mumuap.github.io/clean-lane-fourmeme/) to read live state, verify a proof and preview a buy without sending a transaction. Watch the [R3 demo video](https://mumuap.github.io/clean-lane-fourmeme/demo-v3.mp4).

[Addresses and receipts](docs/MECHANISM.md#chain-97-receipts) · [Preset](presets/clean-lane-v2.json) · [Self-review](docs/SECURITY_REVIEW.md) · [Legacy decision records](docs/TESTNET.md)

Two wallets spent one credential's 10,000 CLV2 quota at 1%. A simulated extra order was rejected. A separate public buy paid 11% and a sale paid 1%. The 30-day window closes on January 29, 2027 UTC. Demo credentials are public and carry **no privacy**. Anyone can exhaust a shared quota. Read the current list, remaining quota and receipts before relying on a historical fill.

## For judges

**Quick path without a wallet (about two minutes):** open the [live site](https://mumuap.github.io/clean-lane-fourmeme/). It now opens the **On-chain** page directly (the simulation is still available under **Simulation** or at [`?view=sim`](https://mumuap.github.io/clean-lane-fourmeme/?view=sim)).

1. Read the three live counters: clean-set members with the root checked against governance, the remaining shared quota, and the governance queue.
2. Press **Run judge checks**. The page generates proofs in your browser and asks BSC testnet, through read-only `eth_call`s, what OpenFour would charge right now:
   - a public buy of 100 CLV2 without a proof pays the current surcharge (about 11% while the window is open);
   - a fresh proof from public demo identity #2 pays the 1% base fee;
   - the same proof submitted by a different trader is rejected;
   - a valid proof from public demo identity #1, which already spent its 10,000 CLV2 quota, is rejected;
   - a malformed proof is rejected.

   Each row also reports a simulated Core buy. Nothing is signed or sent.
3. Open the four recorded trade receipts below the checks.
4. At the bottom of the same page, the **Real Four.meme trades** panel shows public Four.meme mainnet trades from 29–31 December 2026. Of the 236 buys made in a launch's creation block on 31 December by someone other than the creator, 201 (85.2%) came from 107 wallets that had already bought in the creation block of at least two launches on 29–30 December. At offsets 1–6 the share was 5.1%. See [method and limits](docs/FOURMEME_HISTORY.md).

Or watch the [2:33 demo video](https://mumuap.github.io/clean-lane-fourmeme/demo-v3.mp4), which shows the earlier On-chain page without the judge checks.

The sections below follow the [Four.meme partner rubric](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon), whose weights are provisional, in descending order of weight.

### 1. Privacy and threat model — 30%

- **What stays private:** a Groth16 proof generated in the browser shows membership in the clean set without revealing which member commitment was used. The proof is bound to the token, trader, chain and requested amount. Each discounted identity has a public token-scoped nullifier. See the [membership circuit](circuits/cleanLane.circom) and [privacy and observer table](docs/THREAT_MODEL.md#what-stays-private--who-sees-what--how-anyone-verifies).
- **Public data and limits:** trader addresses, amounts, fees and timing are public. Repeated nullifiers link discounted buys within a launch. The 16 demo credentials are public and provide no anonymity. The curator decides who is included, and one credential does not guarantee one person.
- **Enrollment rehearsal:** a member can generate a private identity in the browser, sign with a wallet, and submit only the commitment. The curator screens the wallet with the published 29–30 December rule. The curator still sees registration metadata. One wallet is not one person. This local flow does not change the deployed list. See [enrollment](docs/ENROLLMENT.md).
- **Governance:** list changes need 2 of 3 approvals and a delay; a pending change can be cancelled. On-chain evidence: [proposal](https://testnet.bscscan.com/tx/0xaf28eefc6daedd4cc440ca0099f4a5f9a9877a94f3a45848f25f28b0b69169a8), [second approval](https://testnet.bscscan.com/tx/0xc7d9cf321d62bb43ba9dd12519987b2d346f86f78de0f9e9d41180bf1446b033), [activation after delay](https://testnet.bscscan.com/tx/0xd707134f4c021b76667e22299b8b41592345bd90123e2586f4c0ba0f55c5ee8c). `npm run verify-set` rebuilds the [published list](web/public/clean-set.json) and checks it against the chain. See [governance, false bans and fallback](docs/THREAT_MODEL.md#asp-governance--anti-censorship). One test operator controls all three signers in this demo.

### 2. Ecosystem fit for Four.meme and BNB Chain — 25%

- **Real Four.meme trades:** the deployed clean set is a demo list. A separate read-only panel on the [live site](https://mumuap.github.io/clean-lane-fourmeme/#fourmeme-history) uses public mainnet events of Four.meme TokenManager2 and OpenFour Core for 12,289 launches created on 29–31 December 2026. Wallets flagged on 29–30 December for buying in the creation block of at least two other creators' launches made 85.2% of the creation-block buys by non-creators on 31 December, but only 5.1% at offsets 1–6. A flag is a public trading pattern, not proof of a bot or insider. Rebuild with `npm run history` ([method](docs/FOURMEME_HISTORY.md), [script](scripts/fourmeme-history.mjs)).
- **Target users:** Four.meme / OpenFour launch creators who want to deter snipers while keeping early buys affordable for screened community members, and those community buyers.
- **Integration:** CLV2 replaces only the Trade and CustomData slots of the standard OpenFour Bonding preset, keeping the standard token, vault, bonding curve and migration modules. The public surcharge stays within the default 10% module fee ceiling. See the [preset](presets/clean-lane-v2.json) and [mechanism](docs/MECHANISM.md).
- **BSC testnet settlement:** [CLV2 launch](https://testnet.bscscan.com/tx/0x5fb343befe0a2be9e1c8d6a4596f779d2562fae56d369652b412215d7ff04818), [wallet A: 6,000 at 1%](https://testnet.bscscan.com/tx/0x4dbd6626f077c308d2b27f7e76f6eee3b54bb73b4bc2e8c1351684f523ec0834), [wallet B, same identity: 4,000 at 1%](https://testnet.bscscan.com/tx/0x896ef223fa2701d4107aca7f473c493507ed416baa666e5e45dee58c8ec76521), [public buy: 100 at 11%](https://testnet.bscscan.com/tx/0xf2b79a4ca19bb48789dda8b9887637b45140ed51f4231fdda754bea1aa2cb8a5), [sale: 50 at 1%](https://testnet.bscscan.com/tx/0x71f6350d40d3386296269484729339ee5a4593babdd44b760683383892611d37). These are real transfers of test assets on our developer-owned OpenFour deployment. Using the official OpenFour Core would require the official owner to register the modules.
- Separate local fork tests also run the modules against the official BSC testnet OpenFour bytecode ([test results](docs/TEST_RESULTS.md)). Stock-meme support is currently a [synthetic 4STOCK scenario](#4stock-quote-scenario).

### 3. Innovation — 20%

- Instead of applying the same launch surcharge to every buyer, members pay the 1% base fee, while anyone else can still buy at a declining surcharge in the deployed **CappedFee** mode. An issuer can instead choose **CappedAccess**, which requires a proof during the early window; this mode is implemented but not deployed.
- Each identity can split one quota of 1% of supply across several purchases and wallet addresses. The contract records actual fills, and selling does not restore the quota ([contract](contracts/src/v2/LaneV2.sol)). The window is configurable from 60 seconds to 45 days.
- See [how Clean Lane differs](#how-clean-lane-differs) from other projects in this track. The membership proof builds on existing Semaphore and Groth16 techniques.
- In a [synthetic simulation](docs/SIMULATION.md) of 1,000 rounds, bots received 33.242% of early fills without protection, 18.544% with per-wallet limits and 2.000% under **CappedAccess**. These figures do not measure the deployed **CappedFee** mode.
- A separate [counterfactual replay](docs/FOURMEME_REPLAY.md) applies no protection, the older high-fee ladder, deployed CappedFee and undeployed CappedAccess to 6,447 public 31 December Four.meme buys. Without enrollment, CappedFee fills every buy and 100% of unflagged buys pay 11%. With screened enrollment, CappedFee cuts the payment-weighted fee to 7.09%, and 22.7% of unflagged buys still exceed the 1% quota. Historical data cannot prove that one identity controls several wallets.

### 4. Execution, tests and security reasoning — 15%

- **Chain evidence:** [all 43 successful round-3 testnet transactions](docs/MECHANISM.md#chain-97-receipts). An extra discounted order after the quota was exhausted was rejected in a read-only simulation; no failed transaction was sent.
- **Source verification:** Sourcify `exact_match` for [CleanSetGovernor](https://repo.sourcify.dev/97/0xCe55EF03517Ce868950fbCeec683BCfE573335A2), [LaneTradeV2](https://repo.sourcify.dev/97/0xf31d4a062D06Db8FdE50F7F2477fbA8Cc96Eba46), [LaneDataV2](https://repo.sourcify.dev/97/0xf2E54ff394d3390FE112Bd681D27aFBe30146aE7), [LaneValidatorV2](https://repo.sourcify.dev/97/0xB4e089D7aF96afB705b83ce9e6ABcb667B1D4d43). The [original v1 contracts and verifiers](docs/TESTNET.md) are also verified.
- **Reproduce without a wallet:** `npm run verify:live` checks bytecode, source matches, receipts and quota. See [reproduce without signing](docs/MECHANISM.md#reproduce-without-signing).
- **Tests:** JavaScript checks, enrollment rejection tests, a counterfactual replay check, 47 Solidity tests, including fuzz and quota invariant tests, plus 2 local OpenFour fork tests ([results](docs/TEST_RESULTS.md), [v2 tests](contracts/test/LaneV2.t.sol), [governance tests](contracts/test/Governor.t.sol), [enrollment governor](contracts/test/EnrollmentGovernor.t.sol)).
- **Security:** [engineering self-review](docs/SECURITY_REVIEW.md). There has been no third-party audit, and the circuits use a development trusted setup.

### 5. User experience — 10%

- The [live site](https://mumuap.github.io/clean-lane-fourmeme/) opens on the On-chain page, where judges can read chain state, verify a proof and run the five [judge checks](#for-judges) without connecting a wallet. A BSC testnet wallet is optional for previewing a buy with a maximum payment. If the RPC is unavailable, the page shows a labeled snapshot and disables live actions ([source](web/OnChain.tsx)).
- Before generating a proof, the page warns about privacy leaks such as reused addresses and distinctive amounts. Buyers who lack a proof, or who were wrongly excluded, can still use the public fee route in CappedFee mode or wait until the window ends.
- The On-chain page includes a local enrollment rehearsal. The simulation lets a buyer compare direct receipt with a fresh stealth address and shows what a public observer still sees.
- The [guided tour](https://mumuap.github.io/clean-lane-fourmeme/?demo=step) and [one-minute walkthrough](#one-minute-for-judges) use the synthetic simulator. The [2:33 video](https://mumuap.github.io/clean-lane-fourmeme/demo-v3.mp4) shows the release.

## How Clean Lane differs

Several projects in this track use zero-knowledge proofs with OpenFour. The table describes design choices, based on each project's public README and contracts as of December 31, 2026, rechecked on January 1, 2027; those projects may have changed since.

| Project | Who proves what | Early-launch rule | How the eligible set is managed |
|---|---|---|---|
| **Clean Lane** | A buyer proves membership in a curator-screened identity set. | In deployed CappedFee mode, members pay 1% within a cumulative quota of 1% of supply, split across multiple buys and wallets. Others can buy at a declining surcharge. Sales remain available. Optional CappedAccess mode requires a proof. | 2-of-3 governor can update the shared list after a delay; updates can be cancelled. One operator holds all test signer keys. [Contracts](contracts/src/v2/LaneV2.sol), [governor](contracts/src/v2/CleanSetGovernor.sol) |
| [Receipts](https://www.hackquest.io/projects/Receipts) | A buyer proves possession of a pass taken by a wallet on a list. Its main lists come from actual December Four.meme trading history. | Only pass holders can buy during the early window, **once per pass per launch**, up to a token limit. The pass can be used from another wallet. Sales are unrestricted. | Lane modules have no owner and fixed rules. A creator chooses the list at launch. [Trade module](https://github.com/KingClaszzz/receipts/blob/86b38d6d6f6c92f2ba11d3800f2ad7e3dc39b00f/contracts/src/LaneTradeModule.sol), [passes](https://github.com/KingClaszzz/receipts/blob/86b38d6d6f6c92f2ba11d3800f2ad7e3dc39b00f/contracts/src/Passes.sol), [README](https://github.com/KingClaszzz/receipts/blob/86b38d6d6f6c92f2ba11d3800f2ad7e3dc39b00f/README.md) |
| [Juice](https://www.hackquest.io/projects/Juice) | A buyer proves membership and a holding tier without revealing the main wallet or exact balance. | Proofs are required during the private window. Cumulative per-identity quotas and fees depend on the holding tier; sales can optionally be locked during that window. Also supports Nym mixnet routing for RPC traffic. | The membership root is set when the launch data module is initialized. [Trade module](https://github.com/123456ganz/juice/blob/bd15a3fb72a58d0091284c8a4d6be44bcab11188/contracts/contracts/modules/ZKPrivacyTradeModule.sol), [data module](https://github.com/123456ganz/juice/blob/bd15a3fb72a58d0091284c8a4d6be44bcab11188/contracts/contracts/modules/ZKPrivacyCustomData.sol), [README](https://github.com/123456ganz/juice/blob/bd15a3fb72a58d0091284c8a4d6be44bcab11188/README.md) |
| [Encore](https://www.hackquest.io/projects/Encore) | A token maker proves at creation that they made an earlier lasting Four.meme coin, without naming it. | Checks the maker when the token is created and leaves trading rules to the chosen preset. The maker can choose a date for revealing which earlier coin was theirs. | A shared book of maker records; Encore describes its contracts as having no owner. [Module](https://github.com/sontrh/encore/blob/e0bc6e7c7276bece3e9b00f589fc1a38f38c9d50/src/EncoreModule.sol), [README](https://github.com/sontrh/encore/blob/e0bc6e7c7276bece3e9b00f589fc1a38f38c9d50/README.md) |

Clean Lane, Receipts and Juice all separate early-access rights from the wallet that places an order. Clean Lane's combination is a screened-identity discount, a cumulative token quota that can be spent over several purchases and wallets, a public higher-fee route that remains open during the early window in the deployed mode, and updatable membership under threshold approval and a delay. A simple per-address limit, by contrast, gives each new wallet a fresh allowance; the [simulation](docs/SIMULATION.md) compares that baseline with identity-based CappedAccess.

Receipts and Clean Lane both demonstrate launches on their own BSC testnet copies of OpenFour created with the developer kit. The other projects also offer features Clean Lane does not: Receipts builds its eligibility lists from historical trading, while Clean Lane's deployed list is a demo list and its real-trade panel is analysis only. Receipts also lets a visitor send testnet transactions from a guest account; Clean Lane does not, because a static site would have to hold a funded key, so its judge checks stay read-only. Juice adds holding tiers and network-level privacy, and Encore addresses maker reputation.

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

The author's track survey counted roughly nine sealed-bid or commit-reveal entries. Such designs hide bids until reveal, when a participant may still choose to abort. See [how Clean Lane differs](#how-clean-lane-differs) for a comparison with Receipts, Juice and Encore. Clean Lane focuses on the launch surcharge. A curator screens known clusters and insiders. The v1 module reproduces the seven target rates, limits discounted volume across ERC-5564 addresses and uses a separate badge domain. Address rotation makes address-only tracking harder. A bot reading the trading nullifier can still group discounted buys within a launch.

## Credits and licensing

Built with AI assistance (OpenAI Codex). Independent hackathon entry, not affiliated with Four.meme, OpenFour or BNB Chain.

| Material | License |
|---|---|
| Original app sources, modules, tests, docs | [MIT](LICENSE) |
| Circuits and generated Solidity verifiers | [GPL-3.0](LICENSE-GPL-3.0.txt) |
| OpenFour interfaces, bundled dependencies and other credits | [Notices](THIRD_PARTY_LICENSES.md) |

[Video script](docs/VIDEO_SCRIPT.md) · [Draft submission](docs/SUBMISSION_COPY.md)


