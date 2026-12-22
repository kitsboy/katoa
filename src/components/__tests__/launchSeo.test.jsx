import { readFileSync } from 'node:fs';
import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { PageMeta } from '../PageMeta';
import { PRERENDER_ROUTES, SITEMAP_STATIC_ROUTES } from '../../../scripts/prerender-routes.mjs';

vi.mock('../../contexts/LanguageContext', () => ({ useLanguage: () => ({ language: 'en' }) }));
const template = readFileSync('index.html', 'utf8');
const unsupported = /\d+%|\$\d|zero[- ]|instant|earnings|countries|forever|no KYC|guarantee|\/u\/|\/wishlist\/|"(?:offers|Person)"/i;
const parse = html => new DOMParser().parseFromString(html, 'text/html');

it('labels the template, crawler guide and social artwork as previews', () => {
  const guide = readFileSync('public/llms.txt', 'utf8');
  const art = new DOMParser().parseFromString(readFileSync('public/og-share.svg', 'utf8'), 'image/svg+xml');
  expect(art.documentElement.localName).toBe('svg');
  for (const text of [template, guide, art.documentElement.textContent]) {
    expect(text).not.toMatch(unsupported);
    expect(text).toMatch(/preview/i);
    expect(text).toMatch(/no (real )?payments/i);
  }
  for (const query of ['creator=luna_vip', 'wishlist=paul-first-ep']) {
    expect(guide).toContain(`/demo?${query}`);
    expect(template).toContain(`/demo?${query}`);
  }
});

it('renders honest SEO HTML for every route without writing dist', async () => {
  const output = new Map();
  const memoryFs = {
    readFileSync: () => template,
    mkdirSync: () => {},
    writeFileSync: (path, html) => output.set(path.replaceAll('\\', '/').split('/dist/').pop(), html),
  };
  vi.doMock('fs', () => ({ ...memoryFs, default: memoryFs }));
  try {
    await import('../../../scripts/prerender.mjs');
  } finally {
    vi.doUnmock('fs');
  }
  expect(output.size).toBe(PRERENDER_ROUTES.length);
  for (const { path } of [...SITEMAP_STATIC_ROUTES, { path: '/demo' }, { path: '/pitch' }, { path: '/thank-you' }]) {
    expect(PRERENDER_ROUTES.some(route => route.path === path), path).toBe(true);
  }
  for (const route of PRERENDER_ROUTES) {
    const html = output.get(route.path === '/' ? 'index.html' : `${route.path.slice(1)}/index.html`);
    expect(html, route.path).not.toMatch(unsupported);
    const doc = parse(html);
    expect(doc.title).toBe(route.title);
    expect(doc.querySelector('h1').textContent).toBe(route.h1);
    expect(doc.querySelector('main').textContent).toMatch(/preview|demo/i);
    expect(new URL(doc.querySelector('[rel=canonical]').href).pathname).toBe(route.path);
    expect(doc.querySelector('[name=robots]').content).toBe(route.noindex ? 'noindex, nofollow' : 'index, follow');
    expect(doc.querySelector('[property="og:title"]').content).toBe(route.title);
    expect(doc.querySelector('[name="twitter:title"]').content).toBe(route.title);
    for (const key of ['description', 'og:description', 'twitter:description']) {
      expect(doc.querySelector(`[name="${key}"],[property="${key}"]`).content).toBe(route.description);
    }
    for (const node of doc.querySelectorAll('script[type="application/ld+json"]')) JSON.parse(node.textContent);
  }
});

it('does not restore old marketing claims during navigation', () => {
  const page = render(<PageMeta title="Pricing" path="/pricing" description="Keep 100% of earnings" />);
  expect(document.querySelector('[name=description]').content).toMatch(/preview/i);
  page.unmount();
  expect(document.title).toBe(parse(template).title);
  expect(document.querySelector('[name=description]').content).toBe(parse(template).querySelector('[name=description]').content);
});
