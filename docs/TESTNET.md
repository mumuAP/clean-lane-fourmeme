# Independent BSC Testnet evidence

**Status at the branch review on December 29, 2026** — Awaiting free test gas. No public deployment, exact source match or decision transaction has been recorded. The [manifest](../web/public/testnet.json) and the **Live Testnet Evidence** panel show the last complete set of checks.

## Choose a check

Run these commands from the repository root after the [local setup](../README.md#run-locally-on-windows-or-linux).

| Command | What it checks | Network effects |
|---|---|---|
| `npm run verify:live` | Reads the manifest and checks the chain ID via public RPC. An empty manifest prints PENDING. With complete records it rechecks bytecode, receipts and Sourcify. | Read only. No wallet import. |
| `npm run rehearse:97` | Builds with Forge, starts loopback Anvil on chain ID 97 and executes the independent sequence. Also checks that reordered receipts fail. Requires Anvil on PATH or in tools/anvil.exe. | Ephemeral local state. Leaves the public manifest untouched. |
| `npm run test:fork` | Exercises official OpenFour contracts on a local copy of chain 97. Check the test count and fork block. Missing RPC access skips the fork. | Reads public state. All owner actions, trades and claims stay inside Forge. |

The public OpenFour owner must authorize new modules. The [fork test](../contracts/test/CleanLaneOpenFourFork.t.sol) impersonates administrators locally and raises FeeRouter maxTaxBps from 1,000 to 10,000 before creating a preset. The [validator](../contracts/src/CleanLanePresetValidator.sol) rejects the original ceiling. An independent deployment grants no official permissions.

## Three decisions

[IndependentLaneLab](../contracts/src/IndependentLaneLab.sol) supplies a minimal Core context and a fixed launch offset of zero. The lab address scopes the token. One operator relays three Groth16 proofs for three distinct trader addresses. This demonstrates fee decisions and quota bookkeeping. It performs no token sale, payment settlement, trader signature check or official registration.

The synthetic supply is 900,000 tokens with a 9,000-token discount cap. Each trader uses the same token-scoped nullifier.

| Scenario | Requested | Expected outcome | Discounted total |
|---|---:|---|---:|
| A, eligible | 6,000 | Current root and valid proof. Total fee 1%. | 6,000 |
| B, new wallet | 4,000 | Valid proof, only 3,000 left. Public route at 100%. | 6,000 |
| C, stale root | 1 | Within quota. Rotate the root after verifying the original proof. With history set to one, the old root expires. Public route at 100%. | 6,000 |

The browser and OpenFour fork use a separate 10,000-token cap. The browser attack adds 5,000 after 6,000. The fork fills the final 4,000 before trying one extra token. These are different fixtures.

## Operator procedure for chain 97 only

The [Foundry script](../contracts/script/DeployTestnet.s.sol) exposes deployment and exercise entry points. The [npm runner](../scripts/testnet.mjs) implements the same sequence with automatic library linking, proof generation, resumable receipts and verification. Use the npm runner for the complete process. Do not run both routes.

1. Rehearse first. The [build script](../scripts/build-lab.mjs) compiles the assembly-heavy PoseidonT3 separately with Solidity 0.8.24 and 200 optimizer runs, then links the library into the Forge output. A manual Foundry run also needs this prelinked library. The default via-IR library exceeds the EIP-170 size limit.
2. A Windows operator can prepare a dedicated signer with `node scripts/testnet-wallet.mjs --prepare-wallet`. It reuses an existing encrypted wallet and protects its random passphrase with Windows DPAPI for the current user. Keep the ignored secrets directory local. Use only [free BSC Testnet tBNB](https://docs.bnbchain.org/bnb-smart-chain/developers/faucet/). Never send real funds.
3. With authorization and test gas, `npm run deploy:97` broadcasts zero-value transactions on chain 97 and submits the four target contracts' compiler inputs to Sourcify. The library and lab are supporting contracts. The operator pays test gas. Keep the ignored journal in tools/lab for recovery. If interrupted, reconcile sent hashes with the explorer before retrying with the same wallet and build.
4. [Receipt checks](../scripts/evidence.mjs) compare runtime hashes to the manifest, confirm creation receipts and lab bindings, and check the three ordered Decision events, amounts, roots, fees and shared spend. The four target contracts must each have creation and runtime `exact_match` in Sourcify. Runtime hashes rely on the reviewed manifest. Always inspect the corresponding sources.
5. Only a complete run writes a verified snapshot. For a partial run the manifest can lag behind public activity. Recheck with `npm run verify:live` and rebuild the web app to include the new snapshot. The browser displays saved results and explorer links. It never requests a wallet connection.
