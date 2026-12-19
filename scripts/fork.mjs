import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
let rpc = "";
for (const url of [
  "https://bsc-testnet-rpc.publicnode.com",
  "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
  "https://bsc-testnet.drpc.org",
]) {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_chainId",
        params: [],
      }),
      signal: AbortSignal.timeout(12000),
    });
    if ((await res.json()).result !== "0x61") throw Error("Expected chain 97");
    rpc = url;
    break;
  } catch (e) {
    console.warn(url, e.cause?.message || e.message);
  }
}
console.log(rpc || "SKIP: no testnet RPC");
const result = spawnSync(
  existsSync("tools/forge.exe") ? "../tools/forge.exe" : "forge",
  ["test", "--ffi", "--match-path", "test/CleanLaneOpenFourFork.t.sol", "-vv"],
  {
    cwd: "contracts",
    env: { ...process.env, LANE_RPC: rpc },
    stdio: "inherit",
  },
);
process.exit(result.status ?? 1);
