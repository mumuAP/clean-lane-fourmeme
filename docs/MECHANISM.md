# Clean Lane v2 mechanism

## What a buyer gets

CLV2 uses a developer-owned OpenFour deployment (created with the official fork-deploy kit) on BSC Testnet, chain 97. Registration on the official Registry requires its owner. This experiment has no official registration or endorsement.

[Deployment and transactions](../web/public/openfour-v2.json) · [Preset](../presets/clean-lane-v2.json) · [Contracts](../contracts/src/v2/LaneV2.sol)

The six slots use the standard Token, Vault, Bonding curve and Bonding migration with Trade and CustomData replaced. The JSON follows the [startup preset layout](https://github.com/four-meme-community/openfour-docs/tree/079a45e/developer/startup/presets). It records the deployed configuration. The wrapper supplies deployment-specific constructor arguments, governance and signatures. The validator constructor receives the source validator field before the new validator is installed. Loading this JSON alone into the stock FairLaunch example will not reproduce the deployment.

| Initialization tuple in schema order | Encoding |
|---|---|
| Trade | mode uint8, duration uint32 in seconds |
| Data | supply uint256 in base units, curator address, recipient address, minBuyers uint32 |

The validator pins the ordered module IDs, active kinds, implementation addresses, token implementation ID, quote and governor at creation. It rejects preset fee overrides. The launch uses a 1,000,000 token supply, 800,000 for sale and a 0.1 WBNB raise target. Exact buys use test BNB with Core wrapping. No mainnet write path exists.

## Window and fees

The duration is 60 seconds to 45 days. CLV2 uses 30 days. The quota is 1% of supply across trader addresses sharing a token-scoped nullifier. For each accepted proof, the hook records the actual fill and inserts a new nullifier once. A sale does not restore quota. A badge requires the window to close and at least three distinct early nullifiers here. One recorded credential alone cannot claim.

* **CappedFee (0)** divides the window into six equal intervals. Empty-proof orders pay additional basis points of 1000, 750, 500, 300, 150 and 50, each clipped to the current global tax ceiling. A valid proof within quota removes the surcharge. At launch the total fee was 11% or 1% respectively. The developer operator receives the additional fee in this demo.
* **CappedAccess (1)** denies empty-proof buys during the window. A valid in-cap proof is required. Only mode 0 is deployed. Both modes allow sales and remove the module restriction after the window. Core liquidity and phase checks still apply.
* In either mode an invalid proof during the window returns a custom rejection. In the tested Core this became CoreErrTradeRejected. The user must remove the proof to choose the public fee path in mode 0. The UI uses exact buy with an explicit maximum payment. Budget search can evaluate a different candidate amount. The fork rejected a 6,000-token proof with a mismatched budget and accepted an empty-proof budget buy. No automatic retry without proof occurs.

## Reproduce without signing

Install root and web dependencies as in the README. Run the following once with Git, Forge and Anvil installed. The pinned official kit stays under ignored tools. Its lockfile pins ethers 6.17.0 (MIT) and dotenv 17.4.2 (BSD-2-Clause). The wrapper selects the Bonding V1 source preset. It does not need a Stock4 deployment.

```sh
git clone https://github.com/four-meme-community/openfour-docs.git tools/openfour
git -C tools/openfour checkout --detach 079a45e9c3358c9f357c84f336c7d915c9f0e9fc
npm --prefix tools/openfour/developer/fork-deploy ci --ignore-scripts
npm run rehearse:openfour
npm run verify-set
npm run verify:live
```

Skip cloning an existing pinned checkout. Rehearsal uses a fresh loopback Anvil fork and ephemeral signers. The journal stores only transaction metadata and public proofs. The live runner checks chain 97, requires a successful gas and payment rehearsal plus 50% headroom and refuses another completed launch. For an interruption, reconcile the existing hashes and pending nonces before resuming with the same ignored directory. Never discard a journal to retry. Source verification can run independently via `node scripts/verify-v2-source.mjs`.

## List format

[Published list](../web/public/clean-set.json) contains a positive uint32 policy version and ordered unique decimal strings for commitments. Hash the UTF-8 bytes of compact JSON with keys in the order policy, commitments using Keccak-256. The LeanIMT uses Poseidon over pairs, preserving order and promoting unpaired nodes. Clients compare the root, content hash, count and policy with the governor. A missing, altered or undersized list blocks proof generation. The demo publishes reproducible credentials. No private membership is implied.

## Chain 97 receipts

Preset 202701160097 · CappedFee window ends 2027-01-29T10:32:00.000Z. All links below refer to the developer-owned OpenFour deployment (created with the official fork-deploy kit). Source matches apply only to the four named implementations.

| Contract | Testnet address | Sourcify |
|---|---|---|
| Core | [0xbbBC8CB0C763960c40d8978828CfeDa527B190FA](https://testnet.bscscan.com/address/0xbbBC8CB0C763960c40d8978828CfeDa527B190FA) | — |
| Registry | [0x737479Ff0c564Acd8FF184b1d9CBe03df44a6aE3](https://testnet.bscscan.com/address/0x737479Ff0c564Acd8FF184b1d9CBe03df44a6aE3) | — |
| CLV2 | [0x5e85f46850ca192db32e5efdc7437271d2e2eade](https://testnet.bscscan.com/address/0x5e85f46850ca192db32e5efdc7437271d2e2eade) | — |
| Trade instance | [0x631BA7199DF714E5D75FDB3113a6eD03499E8ec7](https://testnet.bscscan.com/address/0x631BA7199DF714E5D75FDB3113a6eD03499E8ec7) | — |
| Data instance | [0x28A8A8d4F740b8715e09A305d9F415f1A61a49dE](https://testnet.bscscan.com/address/0x28A8A8d4F740b8715e09A305d9F415f1A61a49dE) | — |
| CleanSetGovernor | [0xCe55EF03517Ce868950fbCeec683BCfE573335A2](https://testnet.bscscan.com/address/0xCe55EF03517Ce868950fbCeec683BCfE573335A2) | [exact_match](https://sourcify.dev/server/v2/contract/97/0xCe55EF03517Ce868950fbCeec683BCfE573335A2) |
| LaneTradeV2 | [0xf31d4a062D06Db8FdE50F7F2477fbA8Cc96Eba46](https://testnet.bscscan.com/address/0xf31d4a062D06Db8FdE50F7F2477fbA8Cc96Eba46) | [exact_match](https://sourcify.dev/server/v2/contract/97/0xf31d4a062D06Db8FdE50F7F2477fbA8Cc96Eba46) |
| LaneDataV2 | [0xf2E54ff394d3390FE112Bd681D27aFBe30146aE7](https://testnet.bscscan.com/address/0xf2E54ff394d3390FE112Bd681D27aFBe30146aE7) | [exact_match](https://sourcify.dev/server/v2/contract/97/0xf2E54ff394d3390FE112Bd681D27aFBe30146aE7) |
| LaneValidatorV2 | [0xB4e089D7aF96afB705b83ce9e6ABcb667B1D4d43](https://testnet.bscscan.com/address/0xB4e089D7aF96afB705b83ce9e6ABcb667B1D4d43) | [exact_match](https://sourcify.dev/server/v2/contract/97/0xB4e089D7aF96afB705b83ce9e6ABcb667B1D4d43) |

All 17 transactions below succeeded. After memberB the extra one-token order failed a read-only simulation with InvalidProofOrQuota and CoreErrTradeRejected. No failed transaction was sent. The two wallets used one quota of 10,000 CLV2.

| Action | Block | Receipt |
|---|---:|---|
| Deploy CleanSetGovernor | 151477578 | [0x9a2a580ac660aa0e60d474504328fc4a6cb801fa141a83ca25e998e2653b32dc](https://testnet.bscscan.com/tx/0x9a2a580ac660aa0e60d474504328fc4a6cb801fa141a83ca25e998e2653b32dc) |
| Deploy LaneTradeV2 | 151477586 | [0x5523b582b5e3e9079e32fa402d0f96593857e08d5f932316daeb8fbfc8414d23](https://testnet.bscscan.com/tx/0x5523b582b5e3e9079e32fa402d0f96593857e08d5f932316daeb8fbfc8414d23) |
| Deploy LaneDataV2 | 151477593 | [0xf779b1fae8e17aa2ec92f4beebb88e17fb122ed7c07823c822473b2aa6ca6a17](https://testnet.bscscan.com/tx/0xf779b1fae8e17aa2ec92f4beebb88e17fb122ed7c07823c822473b2aa6ca6a17) |
| Register Trade | 151477600 | [0xe8e57da9a5be49d36254ccfd047390af6e8afeb38e243550e9929bbd8a228956](https://testnet.bscscan.com/tx/0xe8e57da9a5be49d36254ccfd047390af6e8afeb38e243550e9929bbd8a228956) |
| Register Data | 151477606 | [0xa85e59001c598cf333ffea49f5d4f5dd050e044cc5e911b4b4cf5cf13ab0fc50](https://testnet.bscscan.com/tx/0xa85e59001c598cf333ffea49f5d4f5dd050e044cc5e911b4b4cf5cf13ab0fc50) |
| Deploy LaneValidatorV2 | 151477612 | [0x56846f1d31c98a7f52481707bbb0c84ff6456a12b79a8901205a3536f01c50bd](https://testnet.bscscan.com/tx/0x56846f1d31c98a7f52481707bbb0c84ff6456a12b79a8901205a3536f01c50bd) |
| Set preset | 151477619 | [0x8e6970b0e618d95050891a50b35a55f23e55515676ded8f89efba01344e121fd](https://testnet.bscscan.com/tx/0x8e6970b0e618d95050891a50b35a55f23e55515676ded8f89efba01344e121fd) |
| Fund demo wallet B | 151477632 | [0x250dd1447c99a4d388473fbe9eda9831ced7992bf563dec2caafa7626094dbd9](https://testnet.bscscan.com/tx/0x250dd1447c99a4d388473fbe9eda9831ced7992bf563dec2caafa7626094dbd9) |
| Propose list and vote | 151477637 | [0xaf28eefc6daedd4cc440ca0099f4a5f9a9877a94f3a45848f25f28b0b69169a8](https://testnet.bscscan.com/tx/0xaf28eefc6daedd4cc440ca0099f4a5f9a9877a94f3a45848f25f28b0b69169a8) |
| Second vote | 151477643 | [0xc7d9cf321d62bb43ba9dd12519987b2d346f86f78de0f9e9d41180bf1446b033](https://testnet.bscscan.com/tx/0xc7d9cf321d62bb43ba9dd12519987b2d346f86f78de0f9e9d41180bf1446b033) |
| Activate list | 151477783 | [0xd707134f4c021b76667e22299b8b41592345bd90123e2586f4c0ba0f55c5ee8c](https://testnet.bscscan.com/tx/0xd707134f4c021b76667e22299b8b41592345bd90123e2586f4c0ba0f55c5ee8c) |
| Create CLV2 | 151477790 | [0x5fb343befe0a2be9e1c8d6a4596f779d2562fae56d369652b412215d7ff04818](https://testnet.bscscan.com/tx/0x5fb343befe0a2be9e1c8d6a4596f779d2562fae56d369652b412215d7ff04818) |
| Wallet A · buy 6,000 at 1% | 151477803 | [0x4dbd6626f077c308d2b27f7e76f6eee3b54bb73b4bc2e8c1351684f523ec0834](https://testnet.bscscan.com/tx/0x4dbd6626f077c308d2b27f7e76f6eee3b54bb73b4bc2e8c1351684f523ec0834) |
| Wallet B · buy 4,000 at 1% | 151477809 | [0x896ef223fa2701d4107aca7f473c493507ed416baa666e5e45dee58c8ec76521](https://testnet.bscscan.com/tx/0x896ef223fa2701d4107aca7f473c493507ed416baa666e5e45dee58c8ec76521) |
| Public · buy 100 at 11% | 151477817 | [0xf2b79a4ca19bb48789dda8b9887637b45140ed51f4231fdda754bea1aa2cb8a5](https://testnet.bscscan.com/tx/0xf2b79a4ca19bb48789dda8b9887637b45140ed51f4231fdda754bea1aa2cb8a5) |
| Approve sale | 151477823 | [0xd6d92f30b41d60da94a69050cafbab374db5d5bec5348cfc0285acd429984fbf](https://testnet.bscscan.com/tx/0xd6d92f30b41d60da94a69050cafbab374db5d5bec5348cfc0285acd429984fbf) |
| Sell 50 at 1% | 151477829 | [0x71f6350d40d3386296269484729339ee5a4593babdd44b760683383892611d37](https://testnet.bscscan.com/tx/0x71f6350d40d3386296269484729339ee5a4593babdd44b760683383892611d37) |

### Kit setup

The 26 confirmed setup transactions preceded module registration.

1. [0xb89ffc1b4e101859c3e69db38f500bc4688eb703d619b2146f7ee6ddc0cd0bbd](https://testnet.bscscan.com/tx/0xb89ffc1b4e101859c3e69db38f500bc4688eb703d619b2146f7ee6ddc0cd0bbd)
2. [0x1f68625fece3ee34de5a2ba1481460abb79104b569bdc735ba4f881b3c6ef48f](https://testnet.bscscan.com/tx/0x1f68625fece3ee34de5a2ba1481460abb79104b569bdc735ba4f881b3c6ef48f)
3. [0xb0e7a7748cd11febdfab7e71379d78eec79f46c813bb92b24379b5b95d09c7e8](https://testnet.bscscan.com/tx/0xb0e7a7748cd11febdfab7e71379d78eec79f46c813bb92b24379b5b95d09c7e8)
4. [0xf1783c083cb42b5722d466a50f6dd2677299d51747fdc04094004d92e38ab828](https://testnet.bscscan.com/tx/0xf1783c083cb42b5722d466a50f6dd2677299d51747fdc04094004d92e38ab828)
5. [0x8864d6ffaa4950456f6628cdb057708aba5baac98b73e1d0e16b8dffa871fc6e](https://testnet.bscscan.com/tx/0x8864d6ffaa4950456f6628cdb057708aba5baac98b73e1d0e16b8dffa871fc6e)
6. [0xb224256bb7f1772574543d77a9eac5d405326529efd1502a23ac6382af4b9c7d](https://testnet.bscscan.com/tx/0xb224256bb7f1772574543d77a9eac5d405326529efd1502a23ac6382af4b9c7d)
7. [0xaf791ed2901c9aeb189d6dd8b62cea0ad69ef5ba1f2a68e7f93ec58d09a742de](https://testnet.bscscan.com/tx/0xaf791ed2901c9aeb189d6dd8b62cea0ad69ef5ba1f2a68e7f93ec58d09a742de)
8. [0x49c780b6788e9634098055935ba159a664252102eff47e2e1cabc35e4b35998c](https://testnet.bscscan.com/tx/0x49c780b6788e9634098055935ba159a664252102eff47e2e1cabc35e4b35998c)
9. [0xd74406f299240c935174508226d2dd618a5a17980ac28a7cb6e09a42aa93c74a](https://testnet.bscscan.com/tx/0xd74406f299240c935174508226d2dd618a5a17980ac28a7cb6e09a42aa93c74a)
10. [0xfbb346970b7d8bc470639b307c0836825ec5ad4bec7c99df1bf258531ac63eab](https://testnet.bscscan.com/tx/0xfbb346970b7d8bc470639b307c0836825ec5ad4bec7c99df1bf258531ac63eab)
11. [0x7d5c352680c824b80b93057c99d79d81a3fd9d2b2462acb7349711ab49da4295](https://testnet.bscscan.com/tx/0x7d5c352680c824b80b93057c99d79d81a3fd9d2b2462acb7349711ab49da4295)
12. [0x600400f84231ab17886d063b03d34b113746c76a9821d8b0ec1b3ba309e642de](https://testnet.bscscan.com/tx/0x600400f84231ab17886d063b03d34b113746c76a9821d8b0ec1b3ba309e642de)
13. [0xcbb391ac6aa8a80b9c78355d22d0c3eba5c00a4666a69e152b70d0d316d61adc](https://testnet.bscscan.com/tx/0xcbb391ac6aa8a80b9c78355d22d0c3eba5c00a4666a69e152b70d0d316d61adc)
14. [0xae3f5089b7514cf7184c25338fef7139ed92f021fcf26b133a844dd575b08344](https://testnet.bscscan.com/tx/0xae3f5089b7514cf7184c25338fef7139ed92f021fcf26b133a844dd575b08344)
15. [0xab848feaf0a47b5dc8c38b10990ab91a4b64d42c90a2dc93be43139d881f6e3e](https://testnet.bscscan.com/tx/0xab848feaf0a47b5dc8c38b10990ab91a4b64d42c90a2dc93be43139d881f6e3e)
16. [0x54dfddea913c4e210be7fd6332abf65f23817ebbfdbd49f458fbcd1ff0a10715](https://testnet.bscscan.com/tx/0x54dfddea913c4e210be7fd6332abf65f23817ebbfdbd49f458fbcd1ff0a10715)
17. [0xdb4fa2e14ebbde688a02a5591133188fdf9087d2611ff6fe14554240bfbb9094](https://testnet.bscscan.com/tx/0xdb4fa2e14ebbde688a02a5591133188fdf9087d2611ff6fe14554240bfbb9094)
18. [0x1714e60cd2a3ced9afdb4640e14cdeb174606dafdc386bfb7c9522da5f7c8fe2](https://testnet.bscscan.com/tx/0x1714e60cd2a3ced9afdb4640e14cdeb174606dafdc386bfb7c9522da5f7c8fe2)
19. [0xdfbe2a65480a249121b3b65158268b05b8a7cd100acfc4984cfe407de86772d9](https://testnet.bscscan.com/tx/0xdfbe2a65480a249121b3b65158268b05b8a7cd100acfc4984cfe407de86772d9)
20. [0xc47c98a9390b075d153b9653336ddd74cd1464a5dea4dd224db0df43feafdde7](https://testnet.bscscan.com/tx/0xc47c98a9390b075d153b9653336ddd74cd1464a5dea4dd224db0df43feafdde7)
21. [0xf1d7a7d94c74784bbffe5cc9c08397100fb69ae1d097df816b9799c16459486f](https://testnet.bscscan.com/tx/0xf1d7a7d94c74784bbffe5cc9c08397100fb69ae1d097df816b9799c16459486f)
22. [0x385244929be88e660530501b7719787cc21e3510bd9cd224aedeed6c03de94f5](https://testnet.bscscan.com/tx/0x385244929be88e660530501b7719787cc21e3510bd9cd224aedeed6c03de94f5)
23. [0xc4073816e7145c3bb0547fdd334c44bf1c4bc336a64d16242f336c6f645e5638](https://testnet.bscscan.com/tx/0xc4073816e7145c3bb0547fdd334c44bf1c4bc336a64d16242f336c6f645e5638)
24. [0xe23e07751e1d2c68c965732ce4b4767ae7b557f73b41a9bc530ad12ec5b8dcff](https://testnet.bscscan.com/tx/0xe23e07751e1d2c68c965732ce4b4767ae7b557f73b41a9bc530ad12ec5b8dcff)
25. [0xf5a37a86de7a841d052e47d09bf7a6e71c524a227d9fea3c764770711ec39f00](https://testnet.bscscan.com/tx/0xf5a37a86de7a841d052e47d09bf7a6e71c524a227d9fea3c764770711ec39f00)
26. [0x16c399fcb4d8f16a48e1c80920125845fc8c44fd6eb53cd212f9c4c1998b60b1](https://testnet.bscscan.com/tx/0x16c399fcb4d8f16a48e1c80920125845fc8c44fd6eb53cd212f9c4c1998b60b1)
