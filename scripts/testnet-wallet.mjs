// Windows-only, single-use testnet signer. The passphrase never enters argv or a file.
import { Wallet, randomBytes, hexlify, formatEther } from "ethers";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import { connect97 } from "./testnet-rpc.mjs";
const file = "secrets/clean-lane-97.json";
function protect(input, reverse = false) {
  if (process.platform !== "win32") throw Error("Requires Windows DPAPI");
  const action = reverse ? "Unprotect" : "Protect";
  const script =
    '$ErrorActionPreference="Stop"; Add-Type -AssemblyName System.Security; $buf=[Convert]::FromBase64String([Console]::In.ReadToEnd()); $data=[Security.Cryptography.ProtectedData]::' +
    action +
    "($buf,$null,[Security.Cryptography.DataProtectionScope]::CurrentUser); [Console]::Out.Write([Convert]::ToBase64String($data))";
  const proc = spawnSync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", script],
    {
      input: Buffer.from(input).toString("base64"),
      encoding: "utf8",
      windowsHide: true,
    },
  );
  if (proc.status !== 0 || !proc.stdout.trim())
    throw Error("Windows protection failed");
  return Buffer.from(proc.stdout.trim(), "base64");
}
export async function signer97() {
  const entry = JSON.parse(fs.readFileSync(file));
  const pass = protect(Buffer.from(entry.envelope, "base64"), true);
  try {
    return await Wallet.fromEncryptedJson(entry.keystore, pass);
  } finally {
    pass.fill(0);
  }
}
if (process.argv.includes("--prepare-wallet")) {
  if (!fs.existsSync(file)) {
    fs.mkdirSync("secrets", { recursive: true });
    const pass = randomBytes(32);
    const wallet = new Wallet(hexlify(randomBytes(32)));
    const keystore = await wallet.encrypt(pass);
    const envelope = protect(pass).toString("base64");
    pass.fill(0);
    fs.writeFileSync(file, JSON.stringify({ envelope, keystore }), {
      flag: "wx",
      mode: 0o600,
    });
  }
  const { address } = await signer97();
  console.log("BSC Testnet only", address);
  const provider = await connect97();
  console.log("tBNB", formatEther(await provider.getBalance(address)));
  provider.destroy();
}
