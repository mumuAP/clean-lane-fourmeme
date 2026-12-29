# Clean Lane

**A 1% early-buy fee for verified clean-set members, up to 1% of supply per identity.** A Four.meme / OpenFour entry for Private Moves, Public Memes in the BNB Chain Privacy Hackathon.

[Launch demo](https://mumuap.github.io/clean-lane-fourmeme/) · [Demo video v2](https://mumuap.github.io/clean-lane-fourmeme/demo-v2.mp4) · [Earlier demo video](https://mumuap.github.io/clean-lane-fourmeme/demo.mp4) · [Guided tour](https://mumuap.github.io/clean-lane-fourmeme/?demo=step) · [Threat model](docs/THREAT_MODEL.md) · [Test evidence](docs/TEST_RESULTS.md)

## BSC Testnet · chain 97

**Four contracts verified, three successful decisions.** Run `npm ci` and `npm run verify:live` from the repository root to check bytecode, source matches and receipts without a wallet. The [independent lab](docs/TESTNET.md) evaluates fees at offset zero without settling a trade. Only the local fork runs the official OpenFour Core buy path. No official registration took place.

| Contract or decision | Public evidence |
|---|---|
| CleanLaneVerifier | [`0xB6E8d094C24828C75908dC96f42A864FE3eb05df`](https://testnet.bscscan.com/address/0xB6E8d094C24828C75908dC96f42A864FE3eb05df) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0xB6E8d094C24828C75908dC96f42A864FE3eb05df) |
| CleanLaneBadgeVerifier | [`0xE93c749918B2117c22A005353f2CDC150cF3d080`](https://testnet.bscscan.com/address/0xE93c749918B2117c22A005353f2CDC150cF3d080) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0xE93c749918B2117c22A005353f2CDC150cF3d080) |
| CleanLaneTradeModule | [`0xa1578d0c30ec4047cA72c5B6b76b21e872C5Dd0A`](https://testnet.bscscan.com/address/0xa1578d0c30ec4047cA72c5B6b76b21e872C5Dd0A) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0xa1578d0c30ec4047cA72c5B6b76b21e872C5Dd0A) |
| CleanLaneCustomData | [`0x49Bdaf24d4E43D04172B8aBF84d9410B2C2fD198`](https://testnet.bscscan.com/address/0x49Bdaf24d4E43D04172B8aBF84d9410B2C2fD198) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0x49Bdaf24d4E43D04172B8aBF84d9410B2C2fD198) |
| Eligible member · 1% | [`0x1f43fc9cb7cfe6081c962d28df59facb03122d155746315c3bd2dc652802d3e3`](https://testnet.bscscan.com/tx/0x1f43fc9cb7cfe6081c962d28df59facb03122d155746315c3bd2dc652802d3e3) |
| New wallet over quota · 100% | [`0xf9263e2960ac785359a5d327928bf6dee97a0775bed057004005e1652ee505d9`](https://testnet.bscscan.com/tx/0xf9263e2960ac785359a5d327928bf6dee97a0775bed057004005e1652ee505d9) |
| Expired root · 100% | [`0x001b6b24885c68a828f9c85a94e5653451a864f019a294887f23bbc6fb4df200`](https://testnet.bscscan.com/tx/0x001b6b24885c68a828f9c85a94e5653451a864f019a294887f23bbc6fb4df200) |

## Four.meme judging guide

The [partner rubric](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) lists provisional weights. The demo and video above show the current published version, including the new panels.

| Criterion | Weight | Where to check |
|---|---:|---|
| Privacy & threat model | 30% | [ASP governance, false bans and fallback](docs/THREAT_MODEL.md#asp-governance--anti-censorship) and [proof inputs](circuits/cleanLane.circom) |
| Ecosystem fit | 25% | [Six-slot validator](contracts/src/CleanLanePresetValidator.sol) and [OpenFour fork](contracts/test/CleanLaneOpenFourFork.t.sol) |
| Innovation | 20% | [Shared quota across wallets](contracts/src/CleanLaneCustomData.sol) and [4STOCK use case](#stock-meme-4stock-compliant-early-access) |
| Execution | 15% | [Reproducible checks](docs/TEST_RESULTS.md) and [independent evidence checks](scripts/evidence.mjs) |
| UX | 10% | [Attack & Cheating Lab](web/main.tsx) and [desktop and mobile walkthrough](scripts/browser.mjs) |

A launch surcharge catches a regular buyer alongside a bot. Clean Lane lets buyers prove that a curator included their identity, without naming the member. Each trade reveals a token-scoped identifier. Moving to another wallet cannot reset the discount quota.

![Interactive launch fee simulator](screenshots/launch.png)

## One minute for judges

1. Move the block slider from zero to six and back. At zero the simulated 1 BNB curve quote costs 2 BNB unproven or 1.01 BNB with a valid proof.
2. Generate an identity and try the flagged member. Generate a Clean Lane proof. Change the trader in the public inputs to see verification fail.
3. Use B for the remaining 4,000 tokens. Try C above the cap. Compare what a copy-bot and auditor see.
4. Simulate graduation, claim the badge, then expand the testnet addresses. Use Play in the guided tour for a longer walkthrough.

## Stock Meme (4STOCK) Compliant Early Access

A fund or a large private holder wants early access without advertising its main wallet. If observers recognize that wallet, they can follow the order and inspect its other holdings. The launch team also wants to screen out known insiders and related wallets.

Choose **Try 4STOCK** and generate a proof. The buyer uses a fresh address and proves that a curator included a commitment in the clean set. A public identifier ties discounted buys for this token to one quota. In **Attack & Cheating Lab**, try switching wallets, editing the trader, replacing the root or removing the member. Each case shows why the discount fails and what the public route would cost at launch.

This synthetic example makes no legal eligibility or securities claim. It does not create a live subscription or register a preset with Four.meme. Funding patterns, order sizes and timing can still reveal a buyer.

## What is real vs simulated

| Layer | Evidence and boundary |
|---|---|
| Browser | Semaphore identity, two depth-20 Groth16 circuits, snarkjs fullProve and verify, fresh ScopeLift ERC-5564 addresses and recipient checks. Private inputs stay in memory. |
| Independent chain 97 lab | [Verified snapshot](web/public/testnet.json) · One operator relayed three proof-bound traders. The lab recorded fee decisions without transferring tokens. Recheck with `npm run verify:live`. |
| CleanLaneVerifier | [`0xB6E8d094C24828C75908dC96f42A864FE3eb05df`](https://testnet.bscscan.com/address/0xB6E8d094C24828C75908dC96f42A864FE3eb05df) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0xB6E8d094C24828C75908dC96f42A864FE3eb05df) |
| CleanLaneBadgeVerifier | [`0xE93c749918B2117c22A005353f2CDC150cF3d080`](https://testnet.bscscan.com/address/0xE93c749918B2117c22A005353f2CDC150cF3d080) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0xE93c749918B2117c22A005353f2CDC150cF3d080) |
| CleanLaneTradeModule | [`0xa1578d0c30ec4047cA72c5B6b76b21e872C5Dd0A`](https://testnet.bscscan.com/address/0xa1578d0c30ec4047cA72c5B6b76b21e872C5Dd0A) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0xa1578d0c30ec4047cA72c5B6b76b21e872C5Dd0A) |
| CleanLaneCustomData | [`0x49Bdaf24d4E43D04172B8aBF84d9410B2C2fD198`](https://testnet.bscscan.com/address/0x49Bdaf24d4E43D04172B8aBF84d9410B2C2fD198) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0x49Bdaf24d4E43D04172B8aBF84d9410B2C2fD198) |
| Eligible member · 1% | [`0x1f43fc9cb7cfe6081c962d28df59facb03122d155746315c3bd2dc652802d3e3`](https://testnet.bscscan.com/tx/0x1f43fc9cb7cfe6081c962d28df59facb03122d155746315c3bd2dc652802d3e3) |
| New wallet over quota · 100% | [`0xf9263e2960ac785359a5d327928bf6dee97a0775bed057004005e1652ee505d9`](https://testnet.bscscan.com/tx/0xf9263e2960ac785359a5d327928bf6dee97a0775bed057004005e1652ee505d9) |
| Expired root · 100% | [`0x001b6b24885c68a828f9c85a94e5653451a864f019a294887f23bbc6fb4df200`](https://testnet.bscscan.com/tx/0x001b6b24885c68a828f9c85a94e5653451a864f019a294887f23bbc6fb4df200) |
| Local fork | Forge runs the official testnet bytecode at the original addresses. Local-only owners authorize modules, signer and fee limit. The fork itself publishes no transactions. |
| Simulation | Synthetic identities, exclusion labels, token identifier, quotes, accounting, graduation and badge ledger. No wallet, persistent database, relay, token purchase or Announcer call. |

## OpenFour integration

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
npm run browser
npm --prefix web run preview
```

The browser smoke test starts a loopback server and uses installed Chrome or Edge. The fork harness reads public chain 97 state and enables Forge FFI for the reviewed Node fixture script. No keys or .env files are required. Unit tests regenerate the public fixture. Run npm run build:zk only to generate a new setup, then regenerate fixtures, rebuild and retest. The demo uses the checked-in WASM and proving keys.

## Deployment

The main branch workflow installs the web lockfile, checks TypeScript, builds with Vite and publishes web/dist including .nojekyll to gh-pages. Pages serves that branch at its root. The published site is built from main. Use `npm run browser -- --no-snap` to run the browser checks.

## Prior Work & Differentiation

The author also built Veil Agent Pay (Zama) and AnomaPay Agent Desk (AnomaPay) for this hackathon. Clean Lane was written separately and shares no code with them.

The author's track survey counted roughly nine sealed-bid or commit-reveal entries. Such designs hide bids until reveal, when a participant may still choose to abort. Juice combines ZK eligibility, holding tiers, fee discounts and Nym. Clean Lane focuses on the launch surcharge. A curator screens known clusters and insiders. The module reproduces the seven target rates, limits discounted volume across ERC-5564 addresses and uses a separate badge domain. Address rotation makes address-only tracking harder. A bot reading the trading nullifier can still group discounted buys within a launch.

## Credits and licensing

Built with AI assistance (OpenAI Codex). Independent hackathon entry, not affiliated with Four.meme, OpenFour or BNB Chain.

| Material | License |
|---|---|
| Original app sources, modules, tests, docs | [MIT](LICENSE) |
| Circuits and generated Solidity verifiers | [GPL-3.0](LICENSE-GPL-3.0.txt) |
| OpenFour interfaces, bundled dependencies and other credits | [Notices](THIRD_PARTY_LICENSES.md) |

[Video script](docs/VIDEO_SCRIPT.md) · [Draft submission](docs/SUBMISSION_COPY.md)


