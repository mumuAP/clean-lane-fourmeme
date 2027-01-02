# Member enrollment · local rehearsal

The deployed clean set is still the 16 public demo identities. This enrollment flow is a local rehearsal. It sends no transaction and does not change chain 97.

## Flow

1. The member generates a Semaphore identity in the browser. The secret stays in memory.
2. The member signs an EIP-712 enrollment message with a wallet. The message binds the wallet, identity commitment, nonce, policy and chain id.
3. The member submits the wallet, commitment, nonce, policy and signature. The secret is not submitted.
4. The curator verifies the signature, then applies public rules:
   - reject a replayed signature or reused wallet nonce;
   - reject a second application from the same wallet;
   - reject a wallet flagged by the published 29–30 December creation-block screen.
5. An accepted commitment can be appended to a candidate list. Publishing that list still requires the existing 2-of-3 governor approval and delay.

## Screening rule

A wallet is flagged if, on launches created on 29–30 December 2026 UTC, it bought in the creation block of at least two launches created by someone else. The same rule is documented in [FOURMEME_HISTORY.md](FOURMEME_HISTORY.md). A flag is a public trading pattern, not proof of a bot, bundler or insider.

## Limits

- The curator sees the wallet address, signature and identity commitment. Registration metadata can link a wallet to a commitment.
- One wallet is not one person. Several unflagged wallets can enroll several identities.
- Historical trades cannot prove that one identity controls several wallets.
- The 16 deployed demo credentials remain public. Anyone can still spend that shared quota.
- This page does not propose or activate a new list on chain 97.

## Check

```sh
npm run enroll:test
```

The tests cover an accepted unflagged wallet, a rejected flagged wallet, a duplicate wallet application and a replayed signature. A local Foundry test checks that an enrollment list still needs 2-of-3 approval and the delay.
