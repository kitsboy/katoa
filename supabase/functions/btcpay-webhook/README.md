# BTCPay settlement — staged, disabled

POST only. `KATOA_SETTLEMENT_ENABLED` must be exactly `true`; leave unset for MVP. No invoice issuance, store provisioning or wallet operations here. Server configuration only: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `BTCPAY_WEBHOOK_SECRET`.

`btcpay-sig` authenticates the raw `InvoiceSettled` body. This adapter requires explicit top-level `storeId`, `invoiceId` and whole settled `amount_sats` or `amountSats`. Standard callbacks lacking evidence are unsupported until a trusted invoice lookup or signed adapter exists. Metadata never prices or targets an unlock. Only a server-controlled signing source is trusted; do not share its signing material with creators.

A separate trusted issuer must authenticate the fan, independently verify the creator's store ownership, and bind the provider reference to the fan and product in `bound_payments` before checkout. The service-only `quote_access` RPC prices a tier or PPV post before issuance. The insert trigger rechecks that price; the issuer must compare that price to the actual invoice before exposing it. No fallback to a family wallet, browser order, demo slug or unverified destination. A creator may propose or pause their own destination; only a trusted service can verify it. Do not enable without an issuer and provider rehearsal.

`settle_bound_payment` atomically consumes the proof, writes a subscription, UUID post unlock or bound gift, and retains the order for replay detection. See `supabase/tests/bound-payments.sql` (disposable test profiles only).
