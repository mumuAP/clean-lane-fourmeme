import { JsonRpcProvider, FetchRequest } from "ethers";
export async function connect97() {
  for (const url of [
    "https://bsc-testnet-rpc.publicnode.com",
    "https://data-seed-prebsc-1-s1.bnbchain.org:8545",
    "https://bsc-testnet.drpc.org",
  ]) {
    const request = new FetchRequest(url);
    request.timeout = 15000;
    const p = new JsonRpcProvider(request, 97, {
      batchMaxCount: 1,
      cacheTimeout: -1,
    });
    try {
      if (BigInt(await p.send("eth_chainId", [])) === 97n) {
        console.log("Chain 97", url, "block", await p.getBlockNumber());
        return p;
      }
    } catch (e) {
      console.warn(url, e.code ?? "RPC error");
    }
    p.destroy();
  }
  throw Error("No confirmed chain 97 RPC");
}
