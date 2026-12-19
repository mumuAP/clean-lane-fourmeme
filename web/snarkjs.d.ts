declare module "snarkjs" {
  export const groth16: {
    fullProve(
      input: object,
      wasm: string,
      zkey: string,
    ): Promise<{ proof: object; publicSignals: string[] }>;
    verify(vk: object, signals: string[], proof: object): Promise<boolean>;
  };
}
