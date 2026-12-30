# Managed Bitcoin provider integration checklist

Do not enable customer deposits until all items are complete.

- [ ] Provider has approved the registered business and its intended country/activities.
- [ ] Custody model and responsibility for private keys are documented.
- [ ] Provider API credentials are stored only in the server secret manager.
- [ ] A unique deposit address can be created per user (and per deposit if required).
- [ ] Address ownership mapping is stored server-side and cannot be changed by a client.
- [ ] Webhook signature verification uses the provider's current documented method.
- [ ] Webhook event IDs are stored and processed idempotently.
- [ ] Confirmations, reorgs, replaced/dropped transactions and chain reorganisations are handled.
- [ ] Ledger entries are immutable and reconciled against provider statements.
- [ ] Withdrawals require server-side balance checks, risk controls, limits and step-up authentication.
- [ ] Withdrawal broadcast uses provider API; txid and final status are reconciled.
- [ ] Admin approval and provider processing are separate, audited actions.
- [ ] Unit, integration, replay, duplicate-webhook, failure and recovery tests pass.
- [ ] Independent security review and operational runbook are complete.

For personal-wallet mode, never request seed phrases/private keys. Use wallet-standard connection/signature flows only if the chosen wallet and chain support the exact operation. A wallet connection alone does not prove that an on-chain deposit belongs to a user; use a signed ownership challenge or a clearly defined address-verification flow.
