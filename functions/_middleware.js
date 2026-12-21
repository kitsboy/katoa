/**
 * Katoa — Cloudflare Pages SPA fallback with REAL 404 for unknown routes.
 * The `_redirects` catch-all (`/* /index.html 200`) used to make every junk
 * URL a soft-404 (HTTP 200, homepage). Now only known client routes fall back
 * to the app shell; everything else gets a branded 404.
 */
const SKIP_PREFIXES = ['/assets/', '/api/', '/.well-known/']

// Known client routes (BrowserRouter). Keep in sync with src/App.tsx + sitemap.
const KNOWN_ROUTES = [
  /^\/$/,
  /^\/offline\/?$/, // Pages canonicalizes /offline.html during SW precaching.
  /^\/demo\/?$/,
  /^\/demo\/test\/?$/,
  /^\/explore\/?$/,
  /^\/wishlist\/?$/,
  /^\/wishlist\/[^/]+\/?$/,
  /^\/u\/[^/]+\/?$/,
  /^\/profile\/[^/]+\/?$/,
  /^\/auth\/?$/,
  /^\/about\/?$/,
  /^\/contact\/?$/,
  /^\/faq\/?$/,
  /^\/pricing\/?$/,
  /^\/comparison\/?$/,
  /^\/compare\/?$/,
  /^\/pitch\/?$/,
  /^\/security\/?$/,
  /^\/security\/bounty\/?$/,
  /^\/roadmap\/?$/,
  /^\/templates\/?$/,
  /^\/press\/?$/,
  /^\/meetup\/?$/,
  /^\/case-studies\/?$/,
  /^\/creators\/?$/,
  /^\/creators\/guidelines\/?$/,
  /^\/verify\/?$/,
  /^\/verify\/[^/]+\/?$/,
  /^\/thank-you\/?$/,
  /^\/messages\/?$/,
  /^\/nip05\/?$/,
  /^\/terms\/?$/,
  /^\/privacy\/?$/,
  /^\/dashboard\/?$/,
  /^\/project\/?$/,
  /^\/project\/[^/]+\/?$/,
  /^\/settings\/?$/,
  /^\/404\/?$/,
]

function isKnownRoute(pathname) {
  return KNOWN_ROUTES.some((re) => re.test(pathname))
}

function isPageRequest(pathname) {
  if (SKIP_PREFIXES.some((p) => pathname.startsWith(p))) return false
  if (/\.[a-zA-Z0-9]+$/.test(pathname)) return false
  return true
}

const NOT_FOUND_HTML = `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>404 — Page not found · Katoa</title>
<style>body{margin:0;background:radial-gradient(ellipse at top,#321e4d,#0e0a18 70%);color:#f8f5ff;font:1rem system-ui,sans-serif}
.wrap{box-sizing:border-box;min-height:100svh;display:grid;place-content:center;justify-items:center;gap:1rem;text-align:center;padding:1.25rem}
.code{font-size:clamp(5rem,16vw,10rem);font-weight:800;letter-spacing:-.06em;color:#c4abff;line-height:1}h1{font-size:1.75rem;margin:0}
p{color:#d3c8e3;margin:0}nav{display:flex;flex-wrap:wrap;gap:.75rem;justify-content:center}a{display:inline-flex;align-items:center;min-height:48px;padding:0 1rem;border:1px solid #c4abff;border-radius:2rem;color:#f8f5ff;text-decoration:none}a:first-child{background:#14e6ff;color:#12081c;font-weight:700}</style></head><body>
<main class="wrap"><div class="code">404</div><h1>Page not found</h1>
<p>That address doesn't exist on Katoa.</p>
<nav><a href="/">Back to home</a><a href="/explore">Explore</a></nav></main></body></html>`

export async function onRequest(context) {
  const { request } = context
  if (request.method !== 'GET') return context.next()
  const { pathname } = new URL(request.url)

  // Static files / assets / APIs pass through untouched.
  if (!isPageRequest(pathname)) return context.next()

  // Unknown client route → real 404, never the SPA shell.
  if (!isKnownRoute(pathname)) {
    return new Response(NOT_FOUND_HTML, {
      status: 404,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'x-robots-tag': 'noindex',
        'cache-control': 'public, max-age=300'
      }
    })
  }

  // Known route → let _redirects serve the SPA shell (index.html).
  return context.next()
}
