# OpenFour module self-review

December 30, 2026 · Engineering self-review only. No third-party audit.

Scope covers [LaneV2](../contracts/src/v2/LaneV2.sol), [CleanSetGovernor](../contracts/src/v2/CleanSetGovernor.sol), their tests and [preset](../presets/clean-lane-v2.json). The [official checklist](https://github.com/four-meme-community/openfour-docs/blob/079a45e/developer/skills/openfour-developer/audit.md) guided this review. Closed Core, unchanged token, curve, migration and custody implementations are outside scope.

## Invariants and checks

| Property | Evidence |
|---|---|
| Single initialization, nonzero bindings, token checks, schema and version | Bound restricts callers to Core or CreateDeployer. Both modules expose raw init bytes and stable tags. Tests cover reinitialization, mismatches and schema decode. |
| Read-only decisions and explicit rejection | Trade uses the supplied trader, checks the context, constrains fees to the router ceiling and encodes errors for denied orders. |
| Only Core records fills | Data checks the token and caller on both hooks, rechecks proof bindings and limits execution to the requested amount. The invariant handler interleaves partial fills using two real proofs. |
| Six slots stay consistent at creation | Validator checks active implementations, fee assumptions, governor, amount bounds and parameters. Recheck after upgrades. |
| Governance cannot activate early | Nonce-scoped votes, one pending proposal, time delay and minimum interval. Cancellation invalidates old votes. |
| No custom custody, upgrade or migration path | New modules handle no balances. The standard contracts control settlement, sell approvals and migration. No full migration or liquidation test was performed. |

## Findings and known limitations

* **High for production — common control.** A single test operator controls the developer Registry, fee configuration and all three voting addresses. This can censor users or alter implementations. Require independent key holders, upgrade delays and monitoring before considering real assets.
* **High for privacy — public fixtures.** Anyone can reconstruct the sample credentials and consume the same quota. A local enrollment rehearsal now exists, but it does not replace the deployed demo list. The curator still sees registration metadata. A count of commitments cannot establish unique people. One wallet is not one person.
* **Medium — access availability.** One signer can cancel pending changes. A stalled governor can deny early access in mode 1. Use mode 0 or wait for expiry. Rehearse signer rotation and appeals before deployment beyond this demo.
* **Medium — configuration drift.** The current global ceiling is read during evaluation. The creation validator cannot prevent later overrides, a changed base fee, a native surcharge enabled by Core, or a proxy upgrade. Reject stale quotes and monitor configuration.
* **Medium — linkage.** Timing, quote sizes, public nullifiers and address funding can link buyers. A three-member badge floor offers limited protection. A fresh address cannot hide a public proof input.

No unresolved critical defect was identified in the reviewed tests. These checks support a testnet demo only. Official submission readiness and production approval remain open.
