import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
execFileSync(process.execPath, ["scripts/gen-fixtures.mjs"], {
  stdio: "inherit",
});
execFileSync(
  existsSync("tools/forge.exe") ? "../tools/forge.exe" : "forge",
  ["test", "--no-match-path", "test/CleanLaneOpenFourFork.t.sol", "-vv"],
  { cwd: "contracts", stdio: "inherit" },
);
