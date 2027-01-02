# Threat model

## R3 testnet boundary

The developer-owned OpenFour deployment (created with the official fork-deploy kit) runs CappedFee on chain 97. The public demo uses 16 synthetic credentials. The list size does not measure anonymity or unique humans. The demo operator can reproduce the credentials, and anyone can spend another visitor's allocation. Proofs hide the witness in the protocol, but public demo secrets, timing, funding and order sizes make linkage practical. The on-chain badge requires at least three distinct early nullifiers and a closed window. The initial two member fills represent one nullifier.

A local enrollment rehearsal lets a member submit an identity commitment after a wallet signature. The curator still sees the wallet, signature and commitment. One wallet is not one person. The rehearsal does not replace the public demo credentials on chain 97.

**Abuse and availability.** An issuer can sell or duplicate credentials, isolate a user, publish an unavailable list or admit bots. A valid new root immediately supersedes the previous root on activation. In-window stale or over-cap proofs reject explicitly, so a buyer must deliberately omit the proof to pay the public price in mode 0. Mode 1 denies proofless buys until expiry. A stalled list can therefore exclude honest buyers for the entire early window. V1's always-open policy avoids that denial at the cost of a possible high fee. Neither mode prevents front-running, resales or independent credentials.

The following legacy analysis describes the v1 simulation and local fork unless explicitly marked v2.

## Goals and assets

Protect the secret scalar, membership path, spending and viewing keys, integrity of the discount quota and one-time badge claims. The goal is private membership inside a published set. The buyer broadcasts a public order in the proposed integration. This is no guarantee of personhood, order secrecy or transaction anonymity.

| Actor | Attack | Mitigation | Residual risk |
|---|---|---|---|
| Mempool sniper | Buy first without a credential | Reproduce the launch wall on unproven buys | A funded bot can pay it or wait until block six |
| Smithii-style 20-wallet bundler | Split an order across traders | Curator excludes known clusters. A shared secret yields one token quota | Fresh identities, insiders or private routing can evade detection |
| Copy-trading bot | Track a wallet and mirror it | Rotating ERC-5564 addresses frustrates simple address matching | The public nullifier groups discounted buys. Funding, public amounts and timing can identify traders |
| Proof copier or replayer | Reuse calldata with another trader, chain, token or amount | Verify all signals against execution context. Debit actual fills | Identical orders by the same trader can reuse proof until the quota runs out. Transaction authorization comes from the trader |
| Stealth-cap evader | Rotate keys after a partial fill | One nullifier per identity and token. Recheck requested units and account executed units in the Core hook | Multiple credentials multiply the cap. Assumes honest atomic Core hooks |
| Invalid proof submitter | Send junk or expensive pairings | Fixed-length decoder, bounded verifier call and standard fee fallback | Gas remains payable. A stale proof can cost the wall. Set maxPayAmount defensively |
| Curator or colluding issuer | Censor buyers, admit partners, narrow the set or sell membership data | Public versioned roots and bounded freshness make updates visible | Trust remains. Known actors only. A malicious curator can isolate a buyer. Old roots can delay revocation |
| Credential lender or seller | Share a secret or rent proving access | Shared quota limits total discounts per credential | Possession proves access, not identity. No transfer prevention |
| Badge observer | Correlate post-graduation claims | Fresh claimer, separate Poseidon domain and private membership path | A singleton set, reused address or funding correlation can reveal the link |
| Compromised frontend | Extract secrets or alter transactions | Local generation, no persistent storage, public artifact hashes | A malicious build, browser extension or device can still read memory |

## What stays private / Who sees what / How anyone verifies

| Data | Visibility | Verification |
|---|---|---|
| Secret scalar, private path and stealth keys | Buyer device. The curator sees the wallet, signature and commitment at enrollment | Groth16 checks the witness without disclosing the selected leaf |
| Commitment set and roots | Curator and anyone with the published list | Rebuild LeanIMT and compare the current or recent root |
| Trader, requested amount, block, fees and trading nullifier | Public in the proposed on-chain flow | Compare signals to Core calldata, TradeExecuted and Discount events |
| Badge nullifier, root, token, chain and claimer | Public. The badge proof omits the trading nullifier | Verify the badge proof and check the spent flag and event |

The UI intentionally labels the local member and displays both identifiers together. Do not share a private session screen. The simulated peer set is synthetic. The fork badge test has one member. A credible anonymity set needs many independent eligible buyers.

## ASP Governance & Anti-Censorship

**V2 deployed controls.** The [governor](../contracts/src/v2/CleanSetGovernor.sol) counts distinct signer transactions. A proposal includes one vote. Two of three approvals start a 60-second delay, with at least 60 seconds between activations. One pending update is allowed and any signer may veto it. A single party controls all three test keys. One signer can block updates and a quorum can lie about a list. The contract requires a declared count of at least eight. Before proving, clients reconstruct the root and compare the count, version and digest against [the list](MECHANISM.md#list-format). Reject missing or mismatched data. A malicious RPC can misreport chain state.

**V1 lab.** A single association set provider (ASP) acting as curator can rotate the clean-set root immediately. Each update emits a revision. A root remains admissible while the difference between the current revision and its last publication is less than the configured history (1 to 32). Rapid rotations can evict honest buyers. Republishing an old root can restore excluded credentials. The badge unlock delay has no effect on root activation.

**Next milestone.** Replace demo custody and short delays with independent governance and an appeals process.

1. Have five independent signers representing screeners, launch operators and user advocates. Require three approvals for each version. Publish the candidate root, commitment list, policy version, aggregate changes and a content hash. Keep personal screening records off-chain. Anyone can rebuild the tree and challenge discrepancies.
2. Queue an approved update for 48 hours. Allow one pending update per launch. Keep the existing root active until the delay expires. Allow three signers to cancel a disputed version. A correction must restart the delay. Publish the initial set before the launch so buyers can check inclusion in advance.
3. Accept private appeals during the delay and after activation. A buyer proves control of the affected commitment with a fresh challenge, without sending a secret or publishing a main wallet. Two reviewers independent of the original decision should respond within 24 hours. Publish a redacted outcome and put any corrected root through the same quorum. Unresolved cases can miss the early window.
4. Monitor stalled updates, small sets, unusual exclusions and repeated roots. A quorum can collude, and delayed activation keeps some revoked credentials eligible. Neither the process nor a proof guarantees a fair list.

**V1 worst case.** If the ASP withholds a path or falsely excludes a buyer, the buyer may omit the proof and use the ordinary public route. A stale or invalid proof also loses the discount. Show the total fee and obtain a buyer-defined payment ceiling before submission. At offset zero the modeled fee can reach 100% of the quote. Waiting for a lower tier is an option. The module leaves trading open, but liquidity, Core rules, slippage and network availability can still prevent execution.

## Integration assumptions

This developer-controlled local fork uses the official testnet addresses. There is no official Hub deployment. The owner increased maxTaxBps from 1,000 to 10,000. The target ladder follows the supplied mainnet policy while native testnet timing differs. Module fees bypass vault.antiSniperQuoteAccrued(). No native migration buyback is funded by them.

The [validator](../contracts/src/CleanLanePresetValidator.sol) rejects the original 1,000 bps ceiling and active preset overrides at creation. It cannot freeze later configuration changes. The tested preset uses the global fee configuration. A preset override or changed base can alter the economic outcome. Confirm the effective configuration and avoid double charging before adoption. The cap limits discounted purchases only. Unproven trades remain possible. No slippage protection is provided by a proof alone.

The Groth16 setup has a single development contributor per circuit. Compromised setup randomness can invalidate soundness. Production needs a reviewed multi-party ceremony, audits, authenticated set distribution, independent screening oversight, rate-limited root updates, user fee ceilings and badge-set size safeguards.

## Prior Work & Differentiation

The author also built Veil Agent Pay (Zama) and AnomaPay Agent Desk (AnomaPay) for this hackathon. Clean Lane was written separately and shares no code with them.

The author's track survey counted roughly nine sealed-bid or commit-reveal entries. Such designs hide bids until reveal, when a participant may still choose to abort. Juice combines ZK eligibility, holding tiers, fee discounts and Nym. Clean Lane focuses on the launch surcharge. A curator screens known clusters and insiders. The module reproduces the seven target rates, limits discounted volume across ERC-5564 addresses and uses a separate badge domain. Address rotation makes address-only tracking harder. A bot reading the trading nullifier can still group discounted buys within a launch.
