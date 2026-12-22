## Session — 2026-12-22 · Pull + OnlyFans MVP gap review (Grok M3)

**Chat topic:** Git pull, then an honest gap list for a Bitcoin Layer 1 + Layer 2 OnlyFans with Nostr. No product code this session.

**Done:**
- Stashed local work that blocked the first pull, then fast-forwarded to `9c11c52` and reviewed that tree.
- Wrote two lists in chat: gates that block an MVP, and the full finish list. Named five UI upgrades: feed-first `/u/:username`, one pay sheet, a real lock, a studio that publishes, a fan home.
- Rebased this note onto PR #3 (`14fdfac`). The gap list in chat describes `9c11c52`, before that PR.

**What PR #3 already changed (do not redo):**
- `posts` table and private storage policy: `supabase/migrations/20261221010000_private_posts.sql`.
- `PublishingStudio` inserts into `posts`.
- Staged creator destinations and `bound_payments`: `20261221020000_bound_payments.sql`. No provider credentials and no invoice creation in that migration.
- Signed NIP-05 claims, demo isolation, creator profiles, fan discovery.
- Kimi’s note below still stands: this is a preview, not a paid launch. Do not set readiness true. Frontend deploy does not provision Supabase.

**Decisions:**
- MVP is still a real creator, a real post, and a settled payment that unlocks it on another device. Sample Luna stays on `/demo`. `mockCreatorPosts` remains for the demo components.
- Multi-creator invoices must go to that creator’s own Lightning or on-chain destination. A shared node wallet would custody the sats.
- A 30-day invoice is enough for the first paid month. BOLT12 waits.
- Adult mode stays off until there is an age gate and a named operator.

**Still to do (next session):**
- Keep `stash@{0}` (`wip-payment-pipes-before-pull-2026-12-21`). It is on this Mac only. Kimi’s checkout did not have it. Diff it against PR #3 before applying. Do not drop it.
- Staging: apply migrations, prove private media is not anonymously fetchable, then one creator-owned Lightning invoice and one on-chain payment that settle server-side.
- `isMvpReady()` stays false until that proof exists.

**Git state:**
- Gap review baseline: `9c11c52`.
- PR #3 head this note rebases onto: `14fdfac`.
- Stash: `stash@{0}` payment-pipes (local only). Older stashes `stash@{1}` and `stash@{2}` were already there. Leave them.

**Next for Kimi:** Fold this summary into MASTER-BRAIN. Ops still owns staging migrations, secrets, webhook, watcher cron, and a funded check. No raw chat log.

## Session — 2026-12-21 · Creator preview, not paid launch (Kimi)

Cam authorized commit and push. PR #3, from 9c11c52: mobile navigation and rates, creator-first profiles, publishing and private storage, fan discovery, demo isolation, signed NIP-05 claims, staged settlement and upgrade migrations. Frontend deployment does not provision Supabase. No wallet activity. Do not set readiness true.

Local verification at 8213435: typecheck, lint, production build, 575 Vitest and 40 Chromium tests green. Browser exercised seven languages × nine display settings and quote refresh. Seven selected migrations ran against a disposable PGlite fixture; this is not full production schema replay. Physical-device behavior unverified.

**Preview verification:** Cloudflare dc685a3 advertised configured auth but discovery returned DNS failure. Require VITE_KATOA_BACKEND_READY=true only after staging proof. Until then demo flows stay local. Do not promote dc685a3 without the follow-up gate.

Next: confirm linked project and backup; rehearse full migrations and storage on staging. Verify creator-only invoice issuance, callbacks, watcher scheduling and device-independent receipt access before launch. Keep SFW; operator approval, genuine creator accounts, moderation process and separately authorized funded checks are outstanding. Grok's reported stash was not in this checkout.

## Session — 2026-10-23 · PageMode /demo wrap + SW CACHE_NAME-from-build (Buffy M3)

**Done:**
- One-fingerprint-per-page (PageMode): wrapped `/demo` in the same `<article className="lp-page" data-theme="dark">` root that `HomePage` already uses, with its own `aria-labelledby="demo-hero-title"` and a matching `<span id="demo-hero-title" className="sr-only">Meet Luna — KATOA Demo</span>` title anchor. The root `</div>` that used to close the route is now the closing `</article>`, same shape as HomePage.
- Added the DemoPage route-context fingerprint guard into `src/lib/__tests__/PageModeHome.test.tsx` (the file that already owned the HomePage page-mode guard). Tests prove: root article wrapper present, correct closing `</article>` (not a bare `</div>`), and the dedicated sr-only heading id exists.
- Highest-leverage non-PageMode independent item claimed from the remaining list: `SW cache-name-from-build`. `public/sw.js` now declares `const CACHE_NAME = 'katoa-static-@BUILD_COMMIT@'` (a build-time placeholder) instead of a hard-coded `katoa-static-v18`. `scripts/write-version.mjs` replaces `@BUILD_COMMIT@` with the current git sha on every prebuild run, so a normal deploy rotates the cache name automatically and an old cached `sw.js` cannot pin the stale asset manifest forever. Guard: `src/lib/__tests__/swCacheName.test.ts` asserts the shipped `public/sw.js` defines `CACHE_NAME = katoa-static-<current-sha>` and that no build placeholder remains in the file.

**Verification:**
- `npx vitest run src/lib/__tests__/PageModeHome.test.tsx` → 6/6 (3 HomePage + 3 DemoPage fingerprints).
- `node scripts/write-version.mjs` stamps `public/sw.js` with `katoa-static-<sha>` and prints `sw: katoa-static-<sha>`.
- `npm run typecheck` clean, `npx vitest run src/lib/__tests__/swCacheName.test.ts` → 2/2.
- `npm run check:fast` → 489 tests / 67 files, lint 0 errors (9 pre-existing warnings), asset guard clean.
- `git push` pushed the batch twice: once after the restore commit (`b02337e` re-applies the SW change that the then-latest demo-PageMode batch had reverted at HEAD), once after the stamp regen commit (`ea1af19`). Origin/main now points at HEAD and a fresh `git fetch origin main` confirms the server already has the pushed tree.

**Decisions:**
- Kept PageMode to the two routes that already own the `lp-page` article fingerprint (HomePage, DemoPage). /demo was the only other non-CSP page that still had a bare `<div className="min-h-screen bg-charcoal-950">` root, so it was the clean next target, not a whole-app PageMode wrapper.
- Kept the SW change self-contained: only `public/sw.js`, `scripts/write-version.mjs`, and its dedicated test. The test reads the live `public/sw.js` and `git rev-parse --short HEAD` at runtime — same file+git-shape pattern as the cspOrigins / cspEtag guards — so it breaks loudly if someone hard-codes the cache name back in.
- When the demo-PageMode batch (just landed) reverted the already-committed sw.js / write-version.mjs edits at HEAD, I re-applied the SW change in its own restore commit rather than folding it into the demo commit, then refreshed the generated stamps in a separate commit. That left the SW change intact and pushed cleanly through the double push.

**Git state:**
- HEAD: `ea1af19` (pushed). `origin/main` == `HEAD`.
- Unpushed: none.
- Working tree clean after the stamp commit. Stashed the freshly regenerated `public/version.json` / `src/generated/app-version.ts` diff, re-ran `write-version.mjs`, re-added and committed it, then pushed. No uncommitted stamp leftovers remain.
- Push path verified twice (origin push dry-run + actual push + post-push `git ls-remote origin main` + `git fetch origin main`). Server already holds `ea1af19` as `refs/heads/main`.
