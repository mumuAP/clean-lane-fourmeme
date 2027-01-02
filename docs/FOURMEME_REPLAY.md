# Counterfactual replay of 31 December trades

This is a **counterfactual replay**. It applies Clean Lane fee and access rules to public Four.meme trades. It is not a live Clean Lane launch. Historical data cannot prove that one identity controls several wallets.

Rebuild from a saved read-only download:

```sh
npm run history
node scripts/replay.mjs fourmeme-events-142076160-142651765.json --write
npm run replay:check
```

The published summary is [web/public/fourmeme-replay.json](../web/public/fourmeme-replay.json). The events SHA-256 matches the [history summary](FOURMEME_HISTORY.md).

## Method

- Screening uses the same rule as the history panel: a wallet is flagged if, on 29–30 December 2026 UTC, it bought in the creation block of at least two launches created by someone else.
- Evaluation uses 31 December buys by someone other than the creator: 6,447 buys, of which 453 are at block offsets 0–6.
- **No protection** fills every historical buy at the 1% Clean Lane base fee. This is not a measurement of historical Four.meme fees.
- **Older high-fee mode** uses the v1 ladder 100%, 50%, 25%, 15%, 10%, 5%, 1% at block offsets 0 through 6+.
- **CappedFee** is the deployed mode. The window is 30 days in six equal intervals. Every buy in this three-day sample falls in the first interval, so an unproven buy pays 11%.
- **CappedAccess** is implemented and not deployed. During the window a buy needs a member proof. This replay treats the whole sample as inside that window.
- Quota is 1% of the recorded token supply per wallet-as-identity.
- Two enrollment assumptions are reported:
  1. **No enrollment.** Historical wallets have no Clean Lane credential.
  2. **Screened enrollment.** Each unflagged wallet is treated as one enrolled identity. Each flagged wallet is rejected. One wallet is not one person.
- An unflagged buyer is counted as harmed if the buy pays more than 1% or is blocked. Unflagged is not proof that the buyer is ordinary. A flag is a public trading pattern, not proof of a bot.

## All 31 December buys by someone other than the creator

| Assumption | Mode | Filled buys | Flagged fill share | Payment-weighted fee | Unflagged buyers harmed |
|---|---|---:|---:|---:|---:|
| No enrollment | No protection | 6,447 / 6,447 | 4.4% | 1.00% | 0% |
| No enrollment | Older high-fee | 6,447 / 6,447 | 4.4% | 50.34% | 3.6% (219 / 6,166) |
| No enrollment | CappedFee | 6,447 / 6,447 | 4.4% | 11.00% | 100% (6,166 / 6,166) |
| No enrollment | CappedAccess | 0 / 6,447 | 0% | — | 100% (6,166 / 6,166) |
| Screened enrollment | No protection | 6,447 / 6,447 | 4.4% | 1.00% | 0% |
| Screened enrollment | Older high-fee | 6,447 / 6,447 | 4.4% | 50.27% | 1.9% (116 / 6,166) |
| Screened enrollment | CappedFee | 6,447 / 6,447 | 4.4% | 7.09% | 22.7% (1,397 / 6,166) |
| Screened enrollment | CappedAccess | 5,595 / 6,447 | 0% | 1.00% | 22.7% (1,397 / 6,166) |

Without enrollment, deployed CappedFee still lets every historical buy fill, and every unflagged buy pays 11%. The older high-fee ladder is more expensive on the first blocks and cheaper later, so only 3.6% of unflagged buys pay more than 1% across the whole day.

With screened enrollment, CappedFee lowers the payment-weighted fee to 7.09%. The remaining harm is the 1% supply quota: 1,397 unflagged buys asked for more than the remaining quota. Those tokens are 78.67% of unflagged tokens. CappedAccess blocks flagged wallets and the over-quota remainder.

## Early fills at offsets 0–6

| Assumption | Mode | Filled buys | Flagged fill share | Unflagged buyers harmed |
|---|---|---:|---:|---:|
| No enrollment | No protection | 453 / 453 | 46.8% | 0% |
| No enrollment | Older high-fee | 453 / 453 | 46.8% | 90.9% (219 / 241) |
| No enrollment | CappedFee | 453 / 453 | 46.8% | 100% (241 / 241) |
| No enrollment | CappedAccess | 0 / 453 | 0% | 100% (241 / 241) |
| Screened enrollment | CappedFee | 453 / 453 | 46.8% | 53.5% (129 / 241) |
| Screened enrollment | CappedAccess | 241 / 453 | 0% | 53.5% (129 / 241) |

Flagged wallets made 46.8% of these early buys. CappedAccess with screened enrollment removes those flagged fills. The 1% quota still harms 129 of 241 early unflagged buys.

## Amount and timing

On the same 6,447 buys:

- 1,711 distinct wallets; 1,098 wallets bought more than once; 63 repeat buys landed in the same block as the previous buy from that wallet.
- 96.8% of buys had a token amount unique across the day.
- 99.9% of buys had a token amount unique to that launch.

A direct receipt lets an observer link later buys by the same wallet. A fresh stealth address removes that address reuse. Amount and timing stay public, and most of these historical amounts were unique.

## Limits

- Counterfactual replay only. No Clean Lane module was applied on mainnet.
- Historical data cannot prove one identity controls several wallets.
- One wallet is not one person. Screened enrollment can issue several credentials to one person using several unflagged wallets.
- The 16 deployed demo credentials remain public and are unrelated to these wallets.
- CappedAccess is not deployed.
