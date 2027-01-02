# Real Four.meme trades, read-only

The live site shows this analysis in the **Real Four.meme trades** panel at the bottom of the On-chain page: [open the site](https://mumuap.github.io/clean-lane-fourmeme/#fourmeme-history).

## Why this exists

The clean set deployed on BSC testnet is a list of 16 public demo identities. It was not built from trading history. This page shows, from public Four.meme trades on BNB Smart Chain mainnet, which public pattern a curator could use when screening a real list. It is evidence about the problem and a candidate screening signal. It does not change the deployed list, and it is not an eligibility list. Local enrollment can use this screen; see [ENROLLMENT.md](ENROLLMENT.md).

## Data

- Source: public events of the Four.meme TokenManager2 contract (`0x5c952063c7fc8610ffdb798152d69f0b9550762b`) and the OpenFour Core contract (`0xebe7b6c1089d9f72ad07f34e36d898e44e5e27f3`) on BNB Smart Chain mainnet, read with `eth_getLogs` from public RPC endpoints. No transaction is sent.
- Range: blocks 142,076,160 to 142,651,765, from 29 December 2026 00:00:03 UTC to 31 December 2026 23:59:59 UTC.
- Events used: token creation, bonding-curve buys and sells. 105,532 decoded events. Trades on tokens created before the range are ignored, because their creation block is unknown.
- Launches: 12,289 (12,239 classic Four.meme and 50 OpenFour).
- Published summary: [web/public/fourmeme-history.json](../web/public/fourmeme-history.json). The SHA-256 of the decoded events, written as sorted comma-separated rows, is stored in that file.

## Rule

A wallet is **flagged** if, on launches created on 29–30 December 2026 UTC, it bought in the creation block of at least two launches created by someone else. The creator's own buy in the creation block does not count. The rule uses only the first two days, and it is then applied to launches created on 31 December, so the evaluation day is not used to choose the wallets.

On 29–30 December, 205 wallets bought in a creation block of a launch they did not create, and 107 of them did so on at least two launches.

## Result on 31 December 2026

Buys by someone other than the creator, grouped by blocks after the creation block:

| When | Buys | By flagged wallets | Share of buys | Share of tokens bought |
|---|---|---|---|---|
| Creation block (offset 0) | 236 | 201 | 85.2% | 78.86% |
| Offsets 1–6 | 217 | 11 | 5.1% | 9.93% |
| Offsets 0–6 together | 453 | 212 | 46.8% | 52.7% |
| Offsets 7–133 (about one minute) | 2,814 | 55 | 2.0% | 7.29% |
| Later | 3,180 | 14 | 0.4% | 0.6% |

58 of the 180 launches with a buyer other than the creator had such a buy in the creation block, and 35 of those involved a flagged wallet.

The flagged wallets are concentrated in the creation block, where the v1 launch fee wall is highest (the wall declines across block offsets 0 to 6). This is the pattern a launch surcharge is meant to price.

## Limits

- A flag is a public trading pattern. It does not prove that a wallet is a bot, a bundler or an insider. Some creation-block buyers may be ordinary users or tools acting for someone else.
- Wallets are grouped by address. One actor using several fresh wallets is counted as several wallets, so the flagged share can understate coordinated buying.
- Only bonding-curve trades are counted. Trades after graduation are not included.
- Three days is a short sample, and most launches had no buyer other than the creator.
- The flagged list is a set of addresses. Clean Lane membership uses identity commitments. A local enrollment rehearsal now lets a member register a commitment after a wallet signature; see [ENROLLMENT.md](ENROLLMENT.md). That rehearsal does not change the deployed list.
- The 16 deployed demo identities are unrelated to these wallets.
- A counterfactual replay of 31 December trades against CappedFee and the other modes is in [FOURMEME_REPLAY.md](FOURMEME_REPLAY.md).

## Rebuild

```sh
npm run history:check                                  # offline consistency check of the published summary
node scripts/fourmeme-history.mjs saved-events.json     # rebuild from a saved download and compare
npm run history                                        # download the pinned range again (read-only, a few minutes) and compare
```

The download writes `fourmeme-events-<from>-<to>.json` in the current directory. Public RPC endpoints can refuse old log queries; if both endpoints fail, retry later.
