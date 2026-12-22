import { useEffect } from 'react';
import { previewEastAsia } from '../i18n/seo';
import { useLanguage, type Language } from '../contexts/LanguageContext';

const SITE_URL = import.meta.env.VITE_SITE_URL ?? 'https://katoa.org';
const DEFAULT_TITLE = 'Bitcoin wishlists for creators | Katoa preview';
const DEFAULT_DESCRIPTION =
  'See how your next project could look on Katoa. Explore a sample creator page and a Bitcoin wishlist. No real payments happen in this preview.';
const SHARE_ALT = 'Katoa: Bitcoin wishlists for creators. Preview a sample project. No real payments.';

// These pages still pass launch-era translations about payouts, fees or account access.
// Keep the preview notice scoped to those routes, not user-authored profiles or wishlists.
const PREVIEW_PATHS = new Set([
  '/about', '/auth', '/case-studies', '/comparison', '/creators', '/creators/guidelines',
  '/faq', '/pitch', '/pricing', '/privacy', '/security', '/security/bounty', '/templates',
  '/terms', '/thank-you',
]);
const PREVIEW_COPY: Record<Language, { creators: string; description: string }> = {
  en: { creators: 'For creators', description: DEFAULT_DESCRIPTION },
  es: { creators: 'Para creadores', description: 'Explora un perfil de ejemplo y una lista de deseos en Bitcoin. No hay pagos reales en esta vista previa.' },
  pt: { creators: 'Para criadores', description: 'Veja um perfil de exemplo e uma lista de desejos em Bitcoin. Não há pagamentos reais nesta prévia.' },
  fr: { creators: 'Pour les créateurs', description: 'Découvrez un exemple de profil et de liste de souhaits en bitcoins. Aucun paiement réel dans cet aperçu.' },
  de: { creators: 'Für Creator', description: 'Sieh dir ein Beispielprofil und eine Bitcoin-Wunschliste an. In dieser Vorschau gibt es keine echten Zahlungen.' },
  ...previewEastAsia,
};
/** Default share card is 1200×630. Do not pair logo2-512.png with these dimensions. */
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-share.svg`;
const OG_SHARE_WIDTH = '1200';
const OG_SHARE_HEIGHT = '630';
const LOGO_512_WIDTH = '512';
const LOGO_512_HEIGHT = '512';

const OG_LOCALE: Record<Language, string> = {
  en: 'en_US',
  es: 'es_ES',
  pt: 'pt_BR',
  fr: 'fr_FR',
  de: 'de_DE',
  ja: 'ja_JP',
  zh: 'zh_CN',
};

interface PageMetaProps {
  title: string;
  description?: string;
  path?: string;
  image?: string;
  /** Open Graph video URL for video wishlists / creator pages */
  ogVideo?: string;
  /** Optional explicit Open Graph title override. Falls back to the normal title rule. */
  ogTitle?: string;
  /** Optional explicit Open Graph description override. Falls back to `description`. */
  ogDescription?: string;
  noindex?: boolean;
}

function toAbsoluteUrl(image: string): string {
  if (image.startsWith('http://') || image.startsWith('https://')) return image;
  const imgPath = image.startsWith('/') ? image : `/${image}`;
  return `${SITE_URL}${imgPath}`;
}

/** og:locale is the current language; og:locale:alternate is the other six. */
function setOgLocaleAlternates(current: Language) {
  document.querySelectorAll('meta[property="og:locale:alternate"]').forEach((el) => el.remove());
  (Object.keys(OG_LOCALE) as Language[]).forEach((lang) => {
    if (lang === current) return;
    const el = document.createElement('meta');
    el.setAttribute('property', 'og:locale:alternate');
    el.setAttribute('content', OG_LOCALE[lang]);
    document.head.appendChild(el);
  });
}

export function PageMeta({
  title,
  description,
  path = '',
  image = DEFAULT_OG_IMAGE,
  ogVideo,
  ogTitle,
  ogDescription,
  noindex = false,
}: PageMetaProps) {
  const { language } = useLanguage();
  const absoluteImage = toAbsoluteUrl(image);
  const canonicalPath = path || '/';
  const preview = PREVIEW_COPY[language];
  const resolvedOgTitle = canonicalPath === '/creators'
    ? `${preview.creators} | KATOA`
    : ogTitle ?? (title.includes('KATOA') ? title : `${title} | KATOA`);
  const resolvedOgDescription = PREVIEW_PATHS.has(canonicalPath)
    ? preview.description
    : ogDescription ?? description ?? preview.description;

  useEffect(() => {
    document.title = resolvedOgTitle;
    document.documentElement.lang = language;

    const setMeta = (name: string, content: string, attr: 'name' | 'property' = 'name') => {
      let el = document.querySelector(`meta[${attr}="${name}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, name);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('og:title', resolvedOgTitle, 'property');
    setMeta('twitter:title', resolvedOgTitle);
    if (resolvedOgDescription) {
      setMeta('description', resolvedOgDescription);
      setMeta('og:description', resolvedOgDescription, 'property');
      setMeta('twitter:description', resolvedOgDescription);
    }
    setMeta('og:url', `${SITE_URL}${canonicalPath}`, 'property');
    setMeta('og:image', absoluteImage, 'property');
    const imagePath = absoluteImage.split('?')[0];
    if (imagePath.endsWith('/og-share.svg')) {
      setMeta('og:image:width', OG_SHARE_WIDTH, 'property');
      setMeta('og:image:height', OG_SHARE_HEIGHT, 'property');
    } else if (imagePath.endsWith('/logo2-512.png')) {
      setMeta('og:image:width', LOGO_512_WIDTH, 'property');
      setMeta('og:image:height', LOGO_512_HEIGHT, 'property');
    } else {
      document.querySelector('meta[property="og:image:width"]')?.remove();
      document.querySelector('meta[property="og:image:height"]')?.remove();
    }
    const imageAlt = imagePath.endsWith('/og-share.svg') ? SHARE_ALT : resolvedOgTitle;
    setMeta('og:image:alt', imageAlt, 'property');
    setMeta('twitter:image:alt', imageAlt);
    setMeta('twitter:image', absoluteImage);
    setMeta('og:type', ogVideo ? 'video.other' : 'website', 'property');
    setMeta('og:site_name', 'KATOA', 'property');
    setMeta('og:locale', OG_LOCALE[language], 'property');
    setOgLocaleAlternates(language);
    // Creator-economy positioning for share previews
    setMeta('twitter:site', '@give_bit');
    if (ogVideo) {
      const absoluteVideo = toAbsoluteUrl(ogVideo);
      setMeta('og:video', absoluteVideo, 'property');
      setMeta('og:video:secure_url', absoluteVideo, 'property');
      setMeta('og:video:type', 'video/mp4', 'property');
      setMeta('twitter:card', 'player');
      setMeta('twitter:player', absoluteVideo);
    } else {
      setMeta('twitter:card', 'summary_large_image');
      setMeta('twitter:image', absoluteImage);
    }
    setMeta('robots', noindex ? 'noindex, nofollow' : 'index, follow');

    let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = `${SITE_URL}${canonicalPath}`;

    const hreflangs = ['en', 'es', 'pt', 'fr', 'de', 'ja', 'zh'] as const;
    hreflangs.forEach((lang) => {
      let link = document.querySelector(`link[rel="alternate"][hreflang="${lang}"]`) as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'alternate';
        document.head.appendChild(link);
      }
      link.hreflang = lang;
      link.href = `${SITE_URL}${canonicalPath === '/' ? '/' : canonicalPath}?lang=${lang}`;
    });

    let xDefault = document.querySelector('link[rel="alternate"][hreflang="x-default"]') as HTMLLinkElement | null;
    if (!xDefault) {
      xDefault = document.createElement('link');
      xDefault.rel = 'alternate';
      document.head.appendChild(xDefault);
    }
    xDefault.hreflang = 'x-default';
    xDefault.href = `${SITE_URL}${canonicalPath}`;

    return () => {
      document.title = DEFAULT_TITLE;
      setMeta('description', DEFAULT_DESCRIPTION);
      setMeta('og:description', DEFAULT_DESCRIPTION, 'property');
      setMeta('twitter:description', DEFAULT_DESCRIPTION);
      setMeta('og:title', DEFAULT_TITLE, 'property');
      setMeta('twitter:title', DEFAULT_TITLE);
      setMeta('og:image', DEFAULT_OG_IMAGE, 'property');
      setMeta('og:image:width', OG_SHARE_WIDTH, 'property');
      setMeta('og:image:height', OG_SHARE_HEIGHT, 'property');
      setMeta('og:image:alt', SHARE_ALT, 'property');
      setMeta('twitter:image', DEFAULT_OG_IMAGE);
      setMeta('twitter:image:alt', SHARE_ALT);
      setMeta('twitter:card', 'summary_large_image');
      setMeta('og:type', 'website', 'property');
      document.querySelectorAll('meta[property^="og:video"],meta[name="twitter:player"]').forEach((el) => el.remove());
      setMeta('og:url', `${SITE_URL}/`, 'property');
      setMeta('og:locale', 'en_US', 'property');
      setOgLocaleAlternates('en');
      setMeta('robots', 'index, follow');
      if (canonical) canonical.href = `${SITE_URL}/`;
      hreflangs.forEach((lang) => {
        const link = document.querySelector(`link[rel="alternate"][hreflang="${lang}"]`) as HTMLLinkElement | null;
        if (link) link.href = `${SITE_URL}/?lang=${lang}`;
      });
      if (xDefault) xDefault.href = `${SITE_URL}/`;
    };
  }, [title, description, canonicalPath, absoluteImage, ogVideo, noindex, language, resolvedOgDescription, resolvedOgTitle]);

  return null;
}