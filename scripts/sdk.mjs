// ScopeLift beta ships extensionless relative imports. Resolve these only inside its distribution.
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
registerHooks({
  resolve(spec, ctx, next) {
    if (
      ctx.parentURL?.includes("/@scopelift/stealth-address-sdk/") &&
      spec.startsWith(".")
    ) {
      for (const end of [".js", "/index.js"]) {
        const url = new URL(spec + end, ctx.parentURL);
        if (existsSync(url)) return { url: url.href, shortCircuit: true };
      }
    }
    return next(spec, ctx);
  },
});
