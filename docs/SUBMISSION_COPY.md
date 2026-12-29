# HackQuest draft

**Project** — Clean Lane

**Track** — Four.meme - Private Moves, Public Memes

**One-liner** — Clean Lane lets screened early buyers prove membership privately, pay the 1% base fee and share one 1% supply cap across fresh ERC-5564 addresses.

## Description

A launch surcharge can make early participation expensive even for an ordinary buyer. A single actor can also operate many wallets. Clean Lane offers a narrower exception for members of a curator-published set that excludes known bundlers, sybils and developer insiders.

A buyer proves inclusion with Groth16 and binds the proof to the token, trader, chain and requested token amount. OpenFour Trade returns an empty fee array while the purchase fits the quota. Otherwise it reproduces the launch wall. CustomData accounts for executed units under a single trading nullifier. Fresh ScopeLift addresses reduce address reuse. A separately scoped supporter proof hides which early-buyer leaf was used.

Browser proofs and stealth addresses are real. The browser launch and ledger are synthetic. We exercised slots 3 and 5 through Core on a direct local fork of BSC Testnet. The owner raised maxTaxBps from 1,000 to 10,000. A module recipient receives the surcharge outside native buyback accounting. The four Clean Lane contracts, PoseidonT3 and IndependentLaneLab are deployed on BSC testnet (chain 97) and verified on Sourcify with exact matches.

The public nullifier links discounted trades within the launch. Timing, quantities and gas funding remain observable. Screening, credential issuance and the development setup require trust. Small badge groups weaken privacy. Next steps include independent audits, a multi-party ceremony, transparent curator governance and a production fee policy agreed with OpenFour.

## Prior Work & Differentiation

The author also built Veil Agent Pay (Zama) and AnomaPay Agent Desk (AnomaPay) for this hackathon. Clean Lane was written separately and shares no code with them.

The author's track survey counted roughly nine sealed-bid or commit-reveal entries. Such designs hide bids until reveal, when a participant may still choose to abort. Juice combines ZK eligibility, holding tiers, fee discounts and Nym. Clean Lane focuses on the launch surcharge. A curator screens known clusters and insiders. The module reproduces the seven target rates, limits discounted volume across ERC-5564 addresses and uses a separate badge domain. Address rotation makes address-only tracking harder. A bot reading the trading nullifier can still group discounted buys within a launch.

## Links

- [Repository](https://github.com/mumuAP/clean-lane-fourmeme)
- [Website](https://mumuap.github.io/clean-lane-fourmeme/)
- [X POST LINK]
- [Demo video v2](https://mumuap.github.io/clean-lane-fourmeme/demo-v2.mp4) · [Earlier demo video](https://mumuap.github.io/clean-lane-fourmeme/demo.mp4)

## X draft

Clean Lane brings a fairer first block to Four.meme. Prove clean-set membership, pay 1% within one shared cap, and try fresh ERC-5564 addresses. Real browser proofs, simulated trades, local OpenFour fork. https://mumuap.github.io/clean-lane-fourmeme/ #BNBChain

238 characters with the URL counted as 23. Draft only.
