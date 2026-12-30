import assert from "node:assert/strict";

// Synthetic first-come demand for 100 early slots. No chain or wallet access.
const seed = 20270116, rounds = 1000, slots = 100;
let state = seed;
function random() {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return state / 2 ** 32;
}
const orders = [
  ...Array.from({ length: 100 }, (_, i) => ({
    bot: true, wallet: i % 20, member: i % 2,
  })),
  ...Array.from({ length: 200 }, (_, i) => ({
    bot: false, wallet: 20 + i, member: 20 + i,
  })),
];

function botFills(queue, limitBy) {
  const seen = new Set();
  let sold = 0, bots = 0;
  for (const order of queue) {
    if (limitBy && seen.has(order[limitBy])) continue;
    if (limitBy) seen.add(order[limitBy]);
    bots += Number(order.bot);
    if (++sold === slots) break;
  }
  assert.equal(sold, slots);
  return bots;
}

const totals = [0, 0, 0];
for (let round = 0; round < rounds; round++) {
  const queue = orders.slice();
  for (let i = queue.length - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1));
    [queue[i], queue[j]] = [queue[j], queue[i]];
  }
  const fills = [null, "wallet", "member"].map(key => botFills(queue, key));
  assert(fills[1] <= 20 && fills[2] <= 2);
  fills.forEach((n, i) => { totals[i] += n; });
}
console.log("Simulation only · seed", seed, "· rounds", rounds);
["Unprotected", "Per address", "Clean Lane CappedAccess"].forEach((label, i) => {
  console.log(label, totals[i], "of", rounds * slots,
    (100 * totals[i] / (rounds * slots)).toFixed(3) + "%");
});
