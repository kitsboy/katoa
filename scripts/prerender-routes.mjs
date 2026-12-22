/** English SEO content injected into static HTML for crawlers. */
import { SITE_URL } from './site-config.mjs';

/** Indexable static routes for sitemap (excludes noindex pages like /auth, /pitch). */
export const SITEMAP_STATIC_ROUTES = [
  { path: '/', priority: '1.0', changefreq: 'daily' },
  { path: '/explore', priority: '0.9', changefreq: 'daily' },
  { path: '/about', priority: '0.8', changefreq: 'weekly' },
  { path: '/comparison', priority: '0.8', changefreq: 'weekly' },
  { path: '/pricing', priority: '0.7', changefreq: 'monthly' },
  { path: '/faq', priority: '0.6', changefreq: 'monthly' },
  { path: '/contact', priority: '0.6', changefreq: 'monthly' },
  { path: '/security', priority: '0.7', changefreq: 'monthly' },
  { path: '/security/bounty', priority: '0.4', changefreq: 'monthly' },
  { path: '/verify', priority: '0.6', changefreq: 'monthly' },
  { path: '/roadmap', priority: '0.6', changefreq: 'weekly' },
  { path: '/templates', priority: '0.7', changefreq: 'weekly' },
  { path: '/press', priority: '0.5', changefreq: 'monthly' },
  { path: '/meetup', priority: '0.4', changefreq: 'monthly' },
  { path: '/creators', priority: '0.85', changefreq: 'weekly' },
  { path: '/creators/guidelines', priority: '0.6', changefreq: 'monthly' },
  { path: '/case-studies', priority: '0.6', changefreq: 'monthly' },
  { path: '/terms', priority: '0.5', changefreq: 'monthly' },
  { path: '/privacy', priority: '0.5', changefreq: 'monthly' },
  { path: '/demo', priority: '0.8', changefreq: 'monthly' },
];

// Real profiles and wishlists belong to the dynamic routes, never the sample catalog.
function page(path, h1, description, noindex = false) {
  return {
    path, h1, description, noindex,
    title: `${h1} | Katoa preview`,
    paragraphs: [description, 'Katoa is a preview. No real payments take place.'],
    breadcrumbs: [
      { name: 'Home', item: `${SITE_URL}/` },
      { name: h1, item: `${SITE_URL}${path}` },
    ],
  };
}

export const PRERENDER_ROUTES = [
  {
    path: '/',
    title: 'Bitcoin wishlists for creators | Katoa preview',
    description: 'See how your next project could look on Katoa. Explore a sample creator page and a Bitcoin wishlist. No real payments happen in this preview.',
    h1: 'What do you need for your next project?',
    paragraphs: [
      'See how a creator could introduce their work and list what they need on a Bitcoin wishlist.',
      'Katoa is a preview. No real payments take place.',
    ],
  },
  page('/demo', 'Creator page and wishlist demos', 'Explore a sample profile and try supporting a project with simulated Bitcoin.'),
  page('/explore', 'Explore creator projects', 'Browse examples of what creators make and what they need for their next project.'),
  page('/about', 'About Katoa', 'Learn why Katoa pairs a creator page with a Bitcoin wishlist for a specific project.'),
  page('/comparison', 'Comparing creator platforms', 'Consider how each platform presents your work, what supporters see and which payment options are available.'),
  page('/pricing', 'Pricing and the preview', 'The amounts on sample wishlists illustrate project goals. They are not prices for using Katoa.'),
  page('/faq', 'Creator questions', 'Find answers about creator pages, Bitcoin wishlists and the difference between a demo and a real payment.'),
  page('/contact', 'Contact Katoa', 'Find contact information for questions about the creator preview.'),
  page('/security', 'Security for creators', 'Read about wallet safety and how to protect your keys when exploring Bitcoin tools.'),
  page('/security/bounty', 'Reporting security issues', 'Read the guidelines for reporting a security issue to Katoa.'),
  page('/verify', 'Check a release', 'Learn how to check a Katoa release using its file hash and an OpenTimestamps proof.'),
  page('/roadmap', 'Katoa roadmap', 'Explore ideas for creator pages and wishlists beyond the current preview.'),
  page('/templates', 'Wishlist templates', 'See examples of how to break your project into items and explain why each one matters.'),
  page('/press', 'Katoa press kit', 'Find background information on Katoa and its preview of Bitcoin wishlists for creators.'),
  page('/meetup', 'Meetup kit', 'Explore materials for introducing creator wishlists at a meetup.'),
  page('/creators', 'Katoa for creators', 'See how you could describe your work and show supporters what you need next.'),
  page('/creators/guidelines', 'Creator guidelines', 'Read the guidelines for describing your work and sharing a project wishlist.'),
  page('/case-studies', 'Project examples', 'Explore sample projects. The examples illustrate how a wishlist works, not actual fundraising results.'),
  page('/terms', 'Terms of service', 'Read the terms for creators and visitors using the Katoa preview.'),
  page('/privacy', 'Privacy policy', 'Read how Katoa handles information when you visit the preview.'),
  page('/thank-you', 'Thank you for visiting', 'This page does not confirm a payment, a new account or delivery of a message.', true),
  page('/pitch', 'Katoa pitch deck', 'An introduction to the idea behind Bitcoin wishlists for creators.', true),
];

export const PRERENDER_ROUTE_COUNT = PRERENDER_ROUTES.length;

/** Mirrors src/lib/jsonLd.ts breadcrumbList — keep item URLs absolute. */
export function breadcrumbSchema(items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.item,
    })),
  };
}

/** Same `<` escape as src/lib/jsonLd.ts toJsonLdScript. */
export function toJsonLdScript(data) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
