# Threat model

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
| Secret scalar, private path and stealth keys | Buyer device. Issuer may know enrollment metadata | Groth16 checks the witness without disclosing the selected leaf |
| Commitment set and roots | Curator and anyone with the published list | Rebuild LeanIMT and compare the current or recent root |
| Trader, requested amount, block, fees and trading nullifier | Public in the proposed on-chain flow | Compare signals to Core calldata, TradeExecuted and Discount events |
| Badge nullifier, root, token, chain and claimer | Public. The badge proof omits the trading nullifier | Verify the badge proof and check the spent flag and event |

The UI intentionally labels the local member and displays both identifiers together. Do not share a private session screen. The simulated peer set is synthetic. The fork badge test has one member. A credible anonymity set needs many independent eligible buyers.

## Integration assumptions

This developer-controlled local fork uses the official testnet addresses. There is no official Hub deployment. The owner increased maxTaxBps from 1,000 to 10,000. The target ladder follows the supplied mainnet policy while native testnet timing differs. Module fees bypass vault.antiSniperQuoteAccrued(). No native migration buyback is funded by them.

The tested preset uses the global fee configuration. A preset override or changed base can alter the economic outcome. Confirm the effective configuration and avoid double charging before adoption. The cap limits discounted purchases only. Unproven trades remain possible. No slippage protection is provided by a proof alone.

The Groth16 setup has a single development contributor per circuit. Compromised setup randomness can invalidate soundness. Production needs a reviewed multi-party ceremony, audits, authenticated set distribution, independent screening oversight, rate-limited root updates, user fee ceilings and badge-set size safeguards.

## Prior Work & Differentiation

The author also built Veil Agent Pay (Zama) and AnomaPay Agent Desk (AnomaPay) for this hackathon. Clean Lane was written separately and shares no code with them.

The author's track survey counted roughly nine sealed-bid or commit-reveal entries. Such designs hide bids until reveal, when a participant may still choose to abort. Juice combines ZK eligibility, holding tiers, fee discounts and Nym. Clean Lane focuses on the launch surcharge. A curator screens known clusters and insiders. The module reproduces the seven target rates, limits discounted volume across ERC-5564 addresses and uses a separate badge domain. Address rotation makes address-only tracking harder. A bot reading the trading nullifier can still group discounted buys within a launch.
