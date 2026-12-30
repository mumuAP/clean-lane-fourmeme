import { groth16 } from "snarkjs";

const base = import.meta.env.BASE_URL;
export type Result = { p: string[]; proof: object; vk: object; ms: number };
export const short = (value: unknown) =>
  String(value).length > 22
    ? String(value).slice(0, 10) + "…" + String(value).slice(-8)
    : String(value);

export const get = async (path: string) => {
  const r = await fetch(base + path);
  if (!r.ok) throw Error("Asset unavailable");
  return r.json();
};
export async function prove(input: object, isBadge = false): Promise<Result> {
  const n = isBadge ? "cleanLaneBadge" : "cleanLane",
    path = base + "zk/" + n;
  const vk = await get(
    "zk/" + (isBadge ? "badge_" : "") + "verification_key.json",
  );
  const start = performance.now();
  const { proof, publicSignals: p } = await groth16.fullProve(
    input,
    path + ".wasm",
    path + "_final.zkey",
  );
  const ms = Math.round(performance.now() - start);
  if (!(await groth16.verify(vk, p, proof))) throw Error("Proof rejected");
  return { p, proof, vk, ms };
}
