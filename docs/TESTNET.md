# Independent BSC Testnet evidence

**Verified on December 29, 2026.** The [snapshot](../web/public/testnet.json) records the six deployments, [configuration](https://testnet.bscscan.com/tx/0x7df208bcd0474c945ab7769873d16b18f83612b4f2bd6d9843c902fb5438f227) and three decisions on chain 97. All ten receipts succeeded. The four Clean Lane contracts and both supporting contracts have exact creation and runtime matches. The verification command checks the four core source matches. The two supporting contracts were checked separately.

| Contract or decision | Public evidence |
|---|---|
| PoseidonT3 | [`0xa78Ac7024691ABA1c612d3c27a538C203590AC22`](https://testnet.bscscan.com/address/0xa78Ac7024691ABA1c612d3c27a538C203590AC22) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0xa78Ac7024691ABA1c612d3c27a538C203590AC22) |
| IndependentLaneLab | [`0x938eC48d96cc39792C6A5C838F57c76C1b9098a0`](https://testnet.bscscan.com/address/0x938eC48d96cc39792C6A5C838F57c76C1b9098a0) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0x938eC48d96cc39792C6A5C838F57c76C1b9098a0) |
| CleanLaneVerifier | [`0xB6E8d094C24828C75908dC96f42A864FE3eb05df`](https://testnet.bscscan.com/address/0xB6E8d094C24828C75908dC96f42A864FE3eb05df) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0xB6E8d094C24828C75908dC96f42A864FE3eb05df) |
| CleanLaneBadgeVerifier | [`0xE93c749918B2117c22A005353f2CDC150cF3d080`](https://testnet.bscscan.com/address/0xE93c749918B2117c22A005353f2CDC150cF3d080) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0xE93c749918B2117c22A005353f2CDC150cF3d080) |
| CleanLaneTradeModule | [`0xa1578d0c30ec4047cA72c5B6b76b21e872C5Dd0A`](https://testnet.bscscan.com/address/0xa1578d0c30ec4047cA72c5B6b76b21e872C5Dd0A) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0xa1578d0c30ec4047cA72c5B6b76b21e872C5Dd0A) |
| CleanLaneCustomData | [`0x49Bdaf24d4E43D04172B8aBF84d9410B2C2fD198`](https://testnet.bscscan.com/address/0x49Bdaf24d4E43D04172B8aBF84d9410B2C2fD198) · [Sourcify exact_match](https://sourcify.dev/server/v2/contract/97/0x49Bdaf24d4E43D04172B8aBF84d9410B2C2fD198) |
| Eligible member · 1% | [`0x1f43fc9cb7cfe6081c962d28df59facb03122d155746315c3bd2dc652802d3e3`](https://testnet.bscscan.com/tx/0x1f43fc9cb7cfe6081c962d28df59facb03122d155746315c3bd2dc652802d3e3) |
| New wallet over quota · 100% | [`0xf9263e2960ac785359a5d327928bf6dee97a0775bed057004005e1652ee505d9`](https://testnet.bscscan.com/tx/0xf9263e2960ac785359a5d327928bf6dee97a0775bed057004005e1652ee505d9) |
| Expired root · 100% | [`0x001b6b24885c68a828f9c85a94e5653451a864f019a294887f23bbc6fb4df200`](https://testnet.bscscan.com/tx/0x001b6b24885c68a828f9c85a94e5653451a864f019a294887f23bbc6fb4df200) |

Run `npm ci` and `npm run verify:live` to verify the existing deployment. The browser shows the saved **Live Testnet Evidence** snapshot. The hosted demo is published from main.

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
4. If all receipts are present and only source verification failed, use `node scripts/testnet.mjs --verify-only` with the original local journal. It rechecks the receipts and retries core source verification without loading the wallet. Keep all compiler source units in the same order for reproducible via-IR output.
5. [Receipt checks](../scripts/evidence.mjs) compare runtime hashes to the manifest, confirm creation receipts and lab bindings, and check the three ordered Decision events, amounts, roots, fees and shared spend. The four target contracts must each have creation and runtime `exact_match` in Sourcify. Runtime hashes rely on the reviewed manifest. Always inspect the corresponding sources.
6. Only a complete run writes a verified snapshot. For a partial run the manifest can lag behind public activity. Recheck with `npm run verify:live` and rebuild the web app to include the new snapshot. The browser displays saved results and explorer links. It never requests a wallet connection.
