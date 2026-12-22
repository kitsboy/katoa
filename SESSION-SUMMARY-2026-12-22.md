# Session Summary — 2026-12-22

**Chat Topic:** Pull Katoa and say, in two lists, what still blocks an OnlyFans-style MVP paid in Bitcoin Layer 1 and Layer 2, with Nostr identity and no custody.

## Key Things We Did
- Stashed uncommitted payment-pipes work so `git pull` could fast-forward.
- Fast-forwarded `main` from `e116dae` to `9c11c52`. Incoming commits are build stamps, currency, and copy. They do not add the creator product.
- Reviewed the tree against Cam’s product: a feed, subscribe and PPV, Lightning plus on-chain, creator-owned wallets, Nostr.
- Answered in chat with two bullet lists (gates, then the full finish list) and five UI upgrades.

## What We Finished
- [x] `origin/main` is current in this checkout (`9c11c52`)
- [x] MVP gap written down for the next chat
- [x] Local payment-pipes work preserved in `stash@{0}` (`wip-payment-pipes-before-pull-2026-12-21`)

## What We Are Still Aiming to Finish
- [ ] Diff `stash@{0}` against PR #3 before applying (payment gateway, tenancy gate, xpub, protection page). Do not drop the stash.
- [ ] PR #3 already added `posts`, private storage, and `PublishingStudio`. Prove on staging that anonymous clients cannot fetch the full file.
- [ ] One creator-owned Lightning invoice and one on-chain payment that settle on the server and unlock a post. `bound_payments` is staged only.
- [ ] On-chain watcher must settle subscriptions and PPV, not only gifts.
- [ ] 30-day subscription expiry. BOLT12 after the first paid month works.
- [ ] Deployed Nostr login, kind 0, and NIP-05 from the live database (claims code is in PR #3; ops still deploys it).
- [ ] Named operator, SFW until an age gate exists, a few real creators, sample stats kept on `/demo`.
- [ ] Five UI targets: feed-first `/u/:username`, one pay sheet, a real lock, studio publish (started), fan home.

## Update / Status
As of 2026-12-22, the gap list in chat describes `9c11c52`. While this note was being saved, PR #3 merged (`14fdfac`): private `posts`, `PublishingStudio`, staged `bound_payments`, NIP-05 claims, demo isolation. Kimi marked it a preview, not a paid launch. Do not set readiness true. `stash@{0}` is still only on this Mac. Diff it against PR #3 before applying. The next paid step is staging proof, then one creator-owned Lightning invoice and one on-chain payment.

## Key Decisions / Notes
- MVP = one real creator, one real post, one settled payment, unlock that survives a new device.
- Multi-creator + a shared node wallet is custody. Invoices go to the creator’s own Lightning address or on-chain address.
- The browser never marks a payment paid.
- Locked media must be a private file plus a separate tease. CSS blur of the public image is not a paywall.
- Adult content stays off until an age gate and a named operator exist.

## Mission Tie-in
Katoa is the Give A Bit creator surface: people support people in sats, the creator keeps the money, and Nostr is the identity. Safe Harbour still needs a named operator before anyone is asked to pay.

## Recovery
Next chat: say “whatsup”. First action is the stash, then private posts. Do not rebuild the feed UI on top of `mockCreatorPosts`.
