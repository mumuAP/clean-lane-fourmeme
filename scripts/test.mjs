import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
execFileSync(process.execPath, ["scripts/gen-fixtures.mjs"], {
  stdio: "inherit",
});
execFileSync(
  existsSync("tools/forge.exe") ? "../tools/forge.exe" : "forge",
  ["test", "--no-match-path", "test/*OpenFourFork.t.sol", "-vv"],
  { cwd: "contracts", stdio: "inherit" },
);
execFileSync(process.execPath, ["scripts/enroll-test.mjs"], {
  stdio: "inherit",
});
execFileSync(process.execPath, ["scripts/fourmeme-history.mjs", "--check"], {
  stdio: "inherit",
});
execFileSync(process.execPath, ["scripts/replay.mjs", "--check"], {
  stdio: "inherit",
});
