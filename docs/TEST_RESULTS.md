# Verification record

## Enrollment and counterfactual replay · January 2, 2027

Local checks on this branch. No public testnet or mainnet transaction was sent. The deployed list is unchanged.

| Check | Result |
|---|---|
| `npm test` | Existing JavaScript and history checks, plus enrollment tests and the replay check. 47 Solidity tests passed, including the two new enrollment-governor tests |
| `npm --prefix web run build` | TypeScript and Vite passed |
| `npm run browser -- --no-snap` | Existing On-chain and simulation checks passed, plus local enrollment, replay panel, and the direct-versus-stealth receipt choice |
| `npm run enroll:test` | Accepted an unflagged wallet, rejected a flagged wallet, a duplicate wallet application and a replayed signature |
| `contracts/test/EnrollmentGovernor.t.sol` | An enrollment list still needs 2-of-3 approval and the delay |
| `npm run replay:check` | Published counterfactual replay matches the history events hash |
| Replay, no enrollment, CappedFee | 6,447 / 6,447 buys filled; 100% of 6,166 unflagged buys harmed; payment-weighted fee 11.00% |
| Replay, screened enrollment, CappedFee | 6,447 / 6,447 buys filled; payment-weighted fee 7.09%; 22.7% of unflagged buys harmed by the 1% quota |
| Replay, screened enrollment, CappedAccess | 5,595 / 6,447 buys filled; flagged fill share 0%; 22.7% of unflagged buys harmed by the quota |
| Linkage on the same buys | 96.8% of amounts unique across the day; 99.9% unique to the launch |

These replay figures are counterfactual. They do not measure live Clean Lane settlement on Four.meme mainnet.

## R3 · December 30, 2026

Baseline d6158be and R3 used the same checked-in circuits and proving assets. All baseline commands passed before editing. Tests use public RPC and may depend on provider availability.

| Check | Baseline | R3 |
|---|---|---|
| npm ci and npm --prefix web ci | Installed | Installed |
| npm test | 9 JavaScript checks, 31 Solidity tests | 9 JavaScript checks, 45 Solidity tests including v2 fuzz and invariant coverage |
| npm run test:fork | 1 local fork test | 2 local fork tests. Only v1 raises the tax ceiling. V2 checks exact and budget orders |
| npm --prefix web run build | Passed | Passed |
| npm run browser -- --no-snap | Existing walkthrough | Includes fresh proof via eth_call, quote preview with a simulated wallet, offline fallback and mobile checks. No wallet submission in browser tests |
| npm run verify:live | Independent lab | Includes v2 code, receipts, source matches and spent quota |
| npm run verify-set | — | 16 commitments checked against the active governor |
| npm run rehearse:openfour | — | Local Anvil fork with test buyers, governance, issuance and sale |

The pre-deployment rehearsal used 23,716,807 gas. At 0.1 gwei with 0.005000001 tBNB in gross payment and funding allowances, the 50% reserve brought the threshold to 0.01105752255 tBNB. The live run used 23,716,756 gas. The operator's balance moved from 0.0988094624 to 0.094352300313323753 tBNB including the second wallet's funding and net purchases. These figures describe the original launch, not a guarantee for a later fork.

See [43 testnet transactions](MECHANISM.md#chain-97-receipts) and [self-review](SECURITY_REVIEW.md). The over-cap rejection was a simulation. No mainnet transactions, full migration, independent signer custody or third-party audit were tested.

## Independent deployment · December 29, 2026

**PASS on chain 97.** [Addresses, source checks and transaction links](TESTNET.md) · [machine-readable snapshot](../web/public/testnet.json). Six contracts were deployed in blocks 151264462–151264514 and configured in block 151264541. All ten receipts succeeded. Gas used totaled 11,905,376. Fees totaled 0.0011905376 tBNB.

| Block | Independent decision | Receipt | Total fee rate | Discounted tokens so far |
|---|---|---|---:|---:|
| 151264552 | Eligible, 6,000 | [Success](https://testnet.bscscan.com/tx/0x1f43fc9cb7cfe6081c962d28df59facb03122d155746315c3bd2dc652802d3e3) | 1% | 6,000 |
| 151264561 | New wallet, 4,000 requested with 3,000 left | [Success](https://testnet.bscscan.com/tx/0xf9263e2960ac785359a5d327928bf6dee97a0775bed057004005e1652ee505d9) | 100% | 6,000 |
| 151264567 | One token, expired root | [Success](https://testnet.bscscan.com/tx/0x001b6b24885c68a828f9c85a94e5653451a864f019a294887f23bbc6fb4df200) | 100% | 6,000 |

One operator relayed three distinct proof-bound traders. The lab recorded fee decisions without settlement. PublicNode and the BNB Chain testnet RPC agreed on the receipts and events. BscScan blocked automated page checks. The browser test matched the links to the verified snapshot.

Sourcify initially rejected the Trade module when given only the files referenced by its metadata. Restoring the full compiler input reproduced the deployed bytecode. Verification resumed without a second deployment. All four core contracts and both supporting contracts returned `exact_match` for creation and runtime.

| Command | Final check |
|---|---|
| `npm test` | 9 JavaScript checks and 31 Solidity tests passed. All three fuzz tests ran 256 cases each. |
| `npm run test:fork` | Passed at blocks 151264234 and 151265626. Official Core ran only on the local fork with owner impersonation and a higher fee ceiling. |
| `npm run rehearse:97` | All three local decisions matched. Reordered receipts failed as expected. |
| `npm --prefix web run build` | TypeScript and Vite passed with a bundle size warning. |
| `npm run browser -- --no-snap` | Desktop and mobile passed, including the four attack cases, the false-ban public route message, four addresses, four Sourcify links and three decision links. |
| `npm run verify:live` | PASS at block 151265791. Four core exact matches, three successful decisions and no official Core registration. |

## Before deployment · December 29, 2026

Local branch `feat/testnet-preset-lab` started from main at `2cc9c30`. Baseline checks passed for nine JavaScript checks, 18 Solidity units and the web build. The baseline Forge command skipped the fork without an RPC. The final full suite below includes it.

| Check | Observed result |
|---|---|
| `npm test` | 9 JavaScript checks and 31 Solidity unit tests passed. The excluded witness intentionally triggers a circuit assertion. All three existing fuzz tests ran 256 cases each. |
| `forge test --ffi -vv` from contracts with LANE_RPC set to a BSC Testnet endpoint | 32 passed, 0 failed, 0 skipped. Includes 18 original units, 9 [validator tests](../contracts/test/PresetValidator.t.sol), 4 [independent lab tests](../contracts/test/IndependentLaneLab.t.sol) and 1 local fork. |
| `npm run test:fork` | Passed at block 151113838. The full Forge rerun also passed at 151191195. Local administrators changed maxTaxBps from 1,000 to 10,000. The measured unproven ladder was 100%, 50%, 25%, 15%, 10%, 5%, 1%. A and B paid 1%, C paid 100% and the badge claim succeeded. |
| `npm run rehearse:97` | Local Anvil deployed six contracts, configured the lab and recorded three decisions at 1%, 100% and 100%. Reordered receipts were rejected. The linked PoseidonT3 runtime was 16,458 bytes. |
| `npm --prefix web run build` | TypeScript and Vite passed. The main bundle exceeds the default size warning threshold. |
| `npm run browser -- --no-snap` | Desktop and mobile checks passed. The 4STOCK proof, four attack scenarios, badge, six-step tour and pending panel worked. Both WASM files and both proving keys returned HTTP 200. No browser errors. |
| `npm run verify:live` | Before funding, the command returned PENDING at chain 97 block 151191366. No public contracts, exact matches or decision receipts recorded. The independent lab and official fork have [different scopes](TESTNET.md). |

## Historical checks on the published version

Local checks on Windows build 26300, December 19–20, 2026. Node 24.16.0, npm 11.13.0, Circom 2.2.3 via circom2 0.2.23, snarkjs 0.8.1, Foundry 1.7.1, Solidity 0.8.24 via IR.

### npm run build:zk

Both R1CS files compiled with --O2. snarkjs zkey verify returned ZKey Ok! for both. The Hermez power-14 input matched its published BLAKE2b-512 digest. [Artifact inventory](../web/public/zk/metadata.json).

| Circuit | Constraints | WASM bytes | Final zkey bytes |
|---|---:|---:|---:|
| cleanLane | 6,699 | 1,854,185 | 3,874,500 |
| cleanLaneBadge | 6,158 | 1,802,848 | 3,599,608 |

### npm test

9 of 9 Node check groups passed. Recipient checks, identity commitment, LeanIMT path, excluded witness rejection, three buy proofs with every input altered separately, badge proof with input alterations, and domain separation. The witness calculator prints an expected assertion error for the deliberately excluded member.

Forge unit run — 18 passed, 0 failed, 0 skipped. Access control, bindings, invalid proof, stale and recent roots, ladder, changed base, sells, cap, JS-to-Solidity root consistency, badge timing, claimant and replay all passed. testFuzzLadder, testFuzzCumulative and testFuzzMalformed each ran 256 cases.

### npm run test:fork

1 passed, 0 failed, 0 skipped. Direct vm.createSelectFork on BSC Testnet block **149415956** via https://bsc-testnet-rpc.publicnode.com. Runtime 142.24 seconds. The harness reused the source Registry and Core and changed only fork state. Original maxTaxBps 1000, raised locally to 10000. The reported rate is the difference between trader and curve quotes divided by curve quote, rounded to the nearest basis point. Each event was checked against the buyer's balance change and the executed quantity. Native surcharge was zero.

| Buy sequence | Measured total bps |
|---|---:|
| Unproven at offset 0 | 10000 |
| A, 6,000 tokens | 100 |
| B, 4,000 tokens | 100 |
| C, 1 token beyond shared cap | 10000 |
| Unproven offsets 1 through 6 | 5000, 2500, 1500, 1000, 500, 100 |

Shared cap and badge OK. Badge unlocked at offset 7 on a timer. Migration itself was not exercised.

### Web

TypeScript and Vite production build passed. Vite emitted a large bundle warning and externalized a transitive Node worker module. Local installed Chrome passed all scripted interactions, including four tamper checks, excluded member, recipient generation, offsets 0–6, shared cap, all perspectives, badge and six guided steps with pause, play and reset. Desktop 1440 × 960 and mobile 390 × 844. Local home, tour and all four WASM/zkey requests returned 200. Zero console errors, page exceptions, failed requests or HTTP errors. Sample buy fullProve was 846 ms including artifact loading. Timings vary by device and cache.

[Launch](../screenshots/launch.png) · [Proof and cap](../screenshots/proof.png) · [Badge](../screenshots/badge.png) · [Mobile](../screenshots/mobile.png)

### Live Pages check

The published build on [GitHub Pages](https://mumuap.github.io/clean-lane-fourmeme/) passed the same Playwright interaction suite. Home and ?demo=step returned HTTP 200. cleanLane.wasm, cleanLane_final.zkey, cleanLaneBadge.wasm and cleanLaneBadge_final.zkey each returned HTTP 200. Console errors, page exceptions, failed requests and HTTP errors were all zero. The first buy fullProve measured 10,449 ms including network transfer. Use the measured time on screen for each run.
The final local tour includes proof generation inside the narration window. Run npm run browser -- --auto --no-snap to repeat the full UI suite and timed playback. Playback 150 s in the local run. Each step waits for any active proof.
