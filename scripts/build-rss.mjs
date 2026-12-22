#!/usr/bin/env node
/**
 * Write RSS and JSON Feed from the same public page list. Omit unknown
 * publication dates. Only explicitly passing --out public updates seeds.
 *
 * Run: node scripts/build-rss.mjs [--out <dir>]
 */
import { writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')

function resolveOutDir(argv) {
  const i = argv.indexOf('--out')
  return i !== -1 && argv[i + 1] ? join(ROOT, argv[i + 1]) : join(ROOT, 'dist')
}
const OUT_DIR = resolveOutDir(process.argv.slice(2))
const SITE = 'https://katoa.org'
const PAGES = [
  ['/', 'Katoa', 'Preview Bitcoin wishlists and creator profiles. Real payments are off.'],
  ['/demo', 'Try the demo', 'Explore sample posts and wishlists without sending money.'],
  ['/explore', 'Explore', 'Browse the creator discovery interface.'],
  ['/about', 'About', 'What Katoa is building for creators.'],
  ['/pricing', 'Pricing', 'Read the current pricing proposal and limitations.'],
  ['/faq', 'FAQ', 'Questions about Bitcoin and creator support.'],
  ['/creators', 'For creators', 'Learn how a creator page works.'],
  ['/creators/guidelines', 'Creator guidelines', 'The rules a creator page has to follow.'],
  ['/verify', 'Verify', 'Check a Katoa release.'],
  ['/comparison', 'Comparison', 'Compare creator support models.'],
  ['/security', 'Security', 'How the site treats keys and payments.'],
]

function esc(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

const items = PAGES.map(([path, title, desc]) => {
  const link = path === '/' ? SITE + '/' : SITE + path
  return `    <item>
      <title>${esc(title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <description>${esc(desc)}</description>
    </item>`
}).join('\n')

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Katoa — Bitcoin creator preview</title>
    <link>${SITE}</link>
    <description>Creator pages and the rules around them. Own pages only. Sibling news is not mixed in.</description>
    <language>en</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items}
  </channel>
</rss>
`
mkdirSync(OUT_DIR, { recursive: true })
const title = 'Katoa — Bitcoin creator preview'
const description = 'Explore sample projects and the rules for creator pages. No real payments in this preview.'
const feed = {
  version: 'https://jsonfeed.org/version/1.1', title, home_page_url: SITE, feed_url: `${SITE}/feed.json`, description,
  items: PAGES.map(([path, name, text]) => ({ id: SITE + path, url: SITE + path, title: name, content_text: text, tags: ['own-page'] })),
}
writeFileSync(join(OUT_DIR, 'feed.json'), JSON.stringify(feed, null, 2) + '\n')
writeFileSync(join(OUT_DIR, 'feed.xml'), xml)
console.log(`feed.xml ${PAGES.length} items → ${join(OUT_DIR, 'feed.xml')}`)
