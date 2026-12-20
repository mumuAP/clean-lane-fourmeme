# Verification record

Local checks on Windows build 26300, December 19–20, 2026. Node 24.16.0, npm 11.13.0, Circom 2.2.3 via circom2 0.2.23, snarkjs 0.8.1, Foundry 1.7.1, Solidity 0.8.24 via IR.

## npm run build:zk

Both R1CS files compiled with --O2. snarkjs zkey verify returned ZKey Ok! for both. The Hermez power-14 input matched its published BLAKE2b-512 digest. [Artifact inventory](../web/public/zk/metadata.json).

| Circuit | Constraints | WASM bytes | Final zkey bytes |
|---|---:|---:|---:|
| cleanLane | 6,699 | 1,854,185 | 3,874,500 |
| cleanLaneBadge | 6,158 | 1,802,848 | 3,599,608 |

## npm test

9 of 9 Node check groups passed. Recipient checks, identity commitment, LeanIMT path, excluded witness rejection, three buy proofs with every input altered separately, badge proof with input alterations, and domain separation. The witness calculator prints an expected assertion error for the deliberately excluded member.

Forge unit run — 18 passed, 0 failed, 0 skipped. Access control, bindings, invalid proof, stale and recent roots, ladder, changed base, sells, cap, JS-to-Solidity root consistency, badge timing, claimant and replay all passed. testFuzzLadder, testFuzzCumulative and testFuzzMalformed each ran 256 cases.

## npm run test:fork

1 passed, 0 failed, 0 skipped. Direct vm.createSelectFork on BSC Testnet block **149415956** via https://bsc-testnet-rpc.publicnode.com. Runtime 142.24 seconds. The harness reused the source Registry and Core and changed only fork state. Original maxTaxBps 1000, raised locally to 10000. The reported rate is the difference between trader and curve quotes divided by curve quote, rounded to the nearest basis point. Each event was checked against the buyer's balance change and the executed quantity. Native surcharge was zero.

| Buy sequence | Measured total bps |
|---|---:|
| Unproven at offset 0 | 10000 |
| A, 6,000 tokens | 100 |
| B, 4,000 tokens | 100 |
| C, 1 token beyond shared cap | 10000 |
| Unproven offsets 1 through 6 | 5000, 2500, 1500, 1000, 500, 100 |

Shared cap and badge OK. Badge unlocked at offset 7 on a timer. Migration itself was not exercised.

## Web

TypeScript and Vite production build passed. Vite emitted a large bundle warning and externalized a transitive Node worker module. Local installed Chrome passed all scripted interactions, including four tamper checks, excluded member, recipient generation, offsets 0–6, shared cap, all perspectives, badge and six guided steps with pause, play and reset. Desktop 1440 × 960 and mobile 390 × 844. Local home, tour and all four WASM/zkey requests returned 200. Zero console errors, page exceptions, failed requests or HTTP errors. Sample buy fullProve was 846 ms including artifact loading. Timings vary by device and cache.

[Launch](../screenshots/launch.png) · [Proof and cap](../screenshots/proof.png) · [Badge](../screenshots/badge.png) · [Mobile](../screenshots/mobile.png)

## Live Pages check

The published build on [GitHub Pages](https://mumuap.github.io/clean-lane-fourmeme/) passed the same Playwright interaction suite. Home and ?demo=step returned HTTP 200. cleanLane.wasm, cleanLane_final.zkey, cleanLaneBadge.wasm and cleanLaneBadge_final.zkey each returned HTTP 200. Console errors, page exceptions, failed requests and HTTP errors were all zero. The first buy fullProve measured 10,449 ms including network transfer. Use the measured time on screen for each run.
The final local tour includes proof generation inside the narration window. Run npm run browser -- --auto --no-snap to repeat the full UI suite and timed playback. Playback 150 s in the local run. Each step waits for any active proof.
