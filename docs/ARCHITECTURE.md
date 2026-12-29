# Architecture

```mermaid
flowchart LR
  Curator -->|rotate| Data[CustomData per token]
  Buyer -->|buy with proof| Core
  Core -->|evaluate| Trade
  Trade -->|feeConfig| FeeRouter
  Trade -->|eligible| Data
  Data --> Verifier[Buy verifier]
  Trade -->|FeeTier array| Core
  Core -->|afterHook| Data
  Data -->|first fill| Tree[Early buyer LeanIMT]
  Claimant -->|claimBadge| Data
  Data --> Badge[Badge verifier]
```

## Local integration

[Startup registration](https://github.com/four-meme-community/openfour-docs/blob/079a45e/developer/startup/scripts/register.js) and [fork ABI](https://github.com/four-meme-community/openfour-docs/blob/079a45e/developer/fork-deploy/fork-from-chain.js) supply the admin signatures. Forge selects chain 97, impersonates owners locally, sets a random local Core signer and changes the global tax limit. The test copies preset 1778027615722, replaces slots 3 and 5 and runs [CleanLanePresetValidator](../contracts/src/CleanLanePresetValidator.sol) against the fork registry and router. It signs the local create payload using the OpenFour prefix and creates a token with native anti-sniper off. After creation the curator rotates the initial placeholder root to the generated tree. The test signs and executes entirely in Forge memory.

The validator pins the token implementation ID and the ordered module IDs and implementations for Token, Vault, Curve, Trade, Migrate and CustomData. Each module must be active with the expected kind, a beacon and deployed code. The preset must be enabled for creation and point to this validator. The validator checks the quote asset, supply, sale and raise values, empty Trade data and six CustomData words. The approved configuration is a trusted input.

At creation, two 50 bps base components leave a maximum surcharge of 9,900 bps. The validator requires at least one tier, a base ceiling of at least 100 bps, a tax ceiling between 9,900 and 10,000 bps inclusive and no active preset override. It has no authority to change the router. Later upgrades or fee changes need separate monitoring.

The [independent lab](TESTNET.md) provides its own execution context for three decisions. Only the fork exercises the official Core buy path.

Core or its designated CreateDeployer may initialize an instance once. Trade has no init bytes. CustomData expects abi.encode(supply, curator, surchargeRecipient, root, history, delay) with uint256 values except the two addresses. The burn-style test recipient is address(0xdead). Trade reads the actual per-token CustomData instance via Core.tokens. The standard vault credits the sending trader, so a real stealth buyer needs gas.

| Per-token storage | Purpose |
|---|---|
| token, version, launchBlock, cap, unlock | Bind instance, floor maxSupply / 100, allow badge after migration or configured offset |
| curator, surchargeRecipient, history, revision, cleanSetRoot, lastRevision | Only curator rotates roots. Accept latest N revisions with N from 1 to 32 |
| nullifierSpent, buyers | Map trading nullifier to executed units and insert once into LeanIMT |
| claimed | Mark each badge nullifier once, with no stored mapping to its trading counterpart |

The two verifier addresses, Core and designated deployer are immutable in implementation bytecode. Only Core calls hooks. Trade.evaluate is read-only. Offsets 0–5 admit proof discounts. On a buy, eligible checks the full request against remaining cap. The hook rechecks the requested amount, requires execution no greater than request and charges actual executed units. A partial fill consumes only that fill. Sells and late buys do not add early volume. This project targets buy(token, amount, maxPayAmount, options, proof). No buyByBudget guarantee is made.

## Circuits and calldata

The private scalar is nonzero and smaller than the BabyJub subgroup order. The buy leaf is Poseidon(BabyPbk(secret).x, BabyPbk(secret).y). BinaryMerkleRoot checks a compact LeanIMT sibling path, padded to 20 with an explicit depth bound. Public inputs are square-bound. The same scalar and token yield Poseidon(token, secret) across all buyer addresses.

| Circuit | Public signals in verifier order |
|---|---|
| cleanLane | nullifierHash, cleanSetRoot, scope, trader, token, chainId, quoteAmount |
| cleanLaneBadge | badgeNullifier, earlyBuyersRoot, token, badgeScope, claimer, chainId |

scope equals uint160(token). Addresses become unsigned integers. quoteAmount means requested TradeContext.amount in raw token units. Scope, chain, amount, trader and root must match. The badge path privately opens a trading nullifier. badgeScope = Poseidon(1111573575, token) and badgeNullifier = Poseidon(badgeScope, secret). Only the latest early root is accepted.

Use snarkjs exportSolidityCallData to order the G2 coordinates. The buy blob is abi.encode(uint256[2] a, uint256[2][2] b, uint256[2] c, uint256[7] p), exactly 480 bytes. Invalid bytes, stale proofs or cap misses lose the discount. The badge call passes token, abi.encode(a,b,c) and uint256[6] p separately. The claimer must send it.

## Rebuild

From the repository root after both npm installs, run npm run build:zk, npm test, npm run test:fork and npm --prefix web run build. The script uses circom2 0.2.23 (Circom 2.2.3 via Node WASI), --O2 --r1cs --wasm, circomlib and zk-kit. It calls snarkjs r1cs info, groth16 setup, zKey.contribute, zkey verify and both verifier exports. New randomness changes the keys. Rebuild fixtures and deploy matching files together.

[Hermez phase one, power 14](https://circom.info/powersOfTau28_hez_final_14.ptau) was checked against the BLAKE2b-512 value in the snarkjs 0.8.1 README. One local phase-two contribution per circuit is for development only. [Machine-readable sizes and SHA-256 hashes](../web/public/zk/metadata.json) are generated during the build.

| Artifact | Constraints | Bytes | SHA-256 |
|---|---:|---:|---|
| cleanLane.wasm | 6699 | 1854185 | 00ca9b4bb194df53436306a8373fa9ffe3873642f145fc2d8b0902ac990393e0 |
| cleanLane_final.zkey | 6699 | 3874500 | e0220222120f08b59739a9f7a5556e58dc071a16d3d57593b6e30fb6574eafd6 |
| verification_key.json | 6699 | 4024 | 64ee898a496e9f0102a58bfce7e9e16ddbc62f1698aa039e182a000b7d138974 |
| cleanLaneBadge.wasm | 6158 | 1802848 | e41ba1cbfafbc0e2476dab9cc41802d80f5472ea3d0ce6212e2b2253895fe2be |
| cleanLaneBadge_final.zkey | 6158 | 3599608 | b7637089a33e0d27b47a2d46579055933728c6298e2bbea928262a9428ad39aa |
| badge_verification_key.json | 6158 | 3843 | b4b9d63348e5f54e27da56c9dccdf2d80aaa68bcdac0bc715c7f7a1bddde6045 |
