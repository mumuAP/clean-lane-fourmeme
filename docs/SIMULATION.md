# Early fills · simulation only

Run `npm run simulate` with Node. This fixed-seed experiment uses synthetic orders. It estimates the share of a limited early allocation captured by bots, with equal-sized orders and no transaction costs.

* Each of 1,000 independent queue shuffles offers 100 units. Each order requests one unit. The same shuffled queue is replayed under all three rules. The generator uses a 32-bit linear congruential sequence seeded once at 20270116 and a Fisher–Yates shuffle.
* 200 ordinary buyers have one wallet, one valid credential and one request each. Bots submit 100 requests from 20 wallets with five attempts each. Ten bot wallets share each of two valid credentials.
* The unrestricted queue fills in arrival order. The address cap allows one fill per wallet. CappedAccess allows one fill per credential. This models a full 1% quota per order, with 100 equal quotas available. Skipped requests do not consume supply.

| Policy | Bot fills / 100,000 | Mean bot share |
|---|---:|---:|
| Unprotected | 33,242 | 33.242% |
| Per address | 18,544 | 18.544% |
| Clean Lane CappedAccess | 2,000 | 2.000% |

Two accepted bot credentials impose a hard upper bound of two fills per round. The simulation reached that bound in every round. Giving each bot wallet its own credential would reproduce the address-cap result exactly. More credentials can defeat the advantage.

These results depend on the assumed credential distribution. They do not measure users, profit, latency, market prices, inclusion bias, network ordering, private order flow or the effect of the live CappedFee mode, which still permits public purchases. A separate [counterfactual replay](FOURMEME_REPLAY.md) applies CappedFee and the other modes to public 31 December Four.meme trades.
