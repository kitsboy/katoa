import { writeFileSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { SITE_URL } from './site-config.mjs';
import { SITEMAP_STATIC_ROUTES } from './prerender-routes.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

function resolveOutDir(argv) {
  const i = argv.indexOf('--out');
  return i !== -1 && argv[i + 1] ? join(root, argv[i + 1]) : join(root, 'dist');
}
const OUT_DIR = resolveOutDir(process.argv.slice(2));

/**
 * Languages offered in-app (src/contexts/LanguageContext.tsx `Language` type).
 * Kept in sync with PageMeta's hreflang emission so crawler-facing and
 * runtime-declared alternates always agree.
 */
const LANGUAGES = ['en', 'es', 'pt', 'fr', 'de', 'ja', 'zh'];

// Never enumerate sample data as real public accounts or creator projects.
const urls = SITEMAP_STATIC_ROUTES.map((r) => ({ loc: `${SITE_URL}${r.path}`, ...r }));

/** Escape a URL for XML text content. */
function xmlEscape(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * hreflang alternates for one URL path.
 *
 * Mirrors src/components/PageMeta.tsx exactly: the non-English variants use the
 * `?lang=` query parameter (the app reads it in resolveInitialLanguage), and
 * x-default points at the clean path with no parameter.
 */
function hreflangBlock(path) {
  const clean = `${SITE_URL}${path === '/' ? '/' : path}`;
  const lines = [
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${xmlEscape(clean)}"/>`,
  ];
  for (const lang of LANGUAGES) {
    const href = path === '/' ? `${SITE_URL}/?lang=${lang}` : `${clean}?lang=${lang}`;
    lines.push(`    <xhtml:link rel="alternate" hreflang="${lang}" href="${xmlEscape(href)}"/>`);
  }
  return lines.join('\n');
}

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset
  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
  xmlns:xhtml="http://www.w3.org/1999/xhtml"
>
${urls
  .map((u) => {
    const path = new URL(u.loc).pathname;
    return `  <url>
    <loc>${xmlEscape(u.loc)}</loc>
${hreflangBlock(path)}
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`;
  })
  .join('\n')}
</urlset>
`;

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, 'sitemap.xml'), xml);
console.log(
  `Generated sitemap with ${urls.length} public URLs + ${LANGUAGES.length + 1} hreflang alternates each → ${join(OUT_DIR, 'sitemap.xml')}`
);
