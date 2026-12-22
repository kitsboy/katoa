# On-chain watcher — staged, disabled

POST with `x-watcher-secret` only. No query credentials. Requires server-only `WATCHER_SECRET`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, an explicitly trusted HTTPS `MEMPOOL_API_BASE`, and `KATOA_SETTLEMENT_ENABLED=true` (leave unset for MVP).

Only a verified, creator-enabled, fresh mainnet receive address reserved to **one** server-bound order qualifies. Address syntax is not verification. Provisioning, ownership checks, address checksum validation and authenticated fan binding are issuer responsibilities and not implemented here. No static-address fallback, price-only matching, wallet calls or address derivation.

One transaction, one exact output, minimum 1,000 sats, two confirmations, block time inside the order window, unexpired order, unused txid. All kinds use the same `settle_bound_payment` transaction as the signed webhook. Uncertain, late or ambiguous receipts require manual reconciliation. No automatic reversal on reorg. Limited to 25 pending orders per pass; add fair pagination before running at scale. No scheduler configured here.
