import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Link } from '../components/Link';
import { LandingHero } from '../components/LandingHero';
import { LandingTrustBar } from '../components/LandingTrustBar';
import { PageMeta } from '../components/PageMeta';
import { useLanguage, type Language } from '../contexts/LanguageContext';
import { asianEditions } from '../i18n/navigationLabels';
import { isSupabaseConfigured } from '../lib/supabase';
import './landing-editorial.css';

const editions = {
  en: {
    intro: 'Your next project.', accent: 'One wishlist.',
    lead: 'Studio time, a new mic, a place to rehearse. Show your audience what you need, price each item in sats and share one link.',
    create: 'Create a wishlist', album: 'My first EP', status: 'Lightning payments are in development',
    examples: 'Sample wishlists', code: 'A coding studio', demo: 'Try the demo',
  },
  es: {
    intro: 'Tu proyecto.', accent: 'Una lista.',
    lead: 'Horas de estudio, un micrófono, una sala de ensayo. Muéstrale a tu público qué necesitas, pon precios en sats y comparte un enlace.',
    create: 'Crear una lista', album: 'Mi primer EP', status: 'Pagos por Lightning en desarrollo',
    examples: 'Listas de ejemplo', code: 'Un estudio para programar', demo: 'Probar la demo',
  },
  pt: {
    intro: 'Seu projeto.', accent: 'Uma lista.',
    lead: 'Horas de estúdio, um microfone, uma sala de ensaio. Mostre ao público o que você precisa, defina preços em sats e compartilhe um link.',
    create: 'Criar uma lista', album: 'Meu primeiro EP', status: 'Pagamentos via Lightning em desenvolvimento',
    examples: 'Listas de exemplo', code: 'Um estúdio para programar', demo: 'Testar a demo',
  },
  fr: {
    intro: 'Votre projet.', accent: 'Une liste.',
    lead: 'Du temps en studio, un micro, une salle de répétition. Montrez à votre public ce dont vous avez besoin, fixez les prix en sats et partagez un lien.',
    create: 'Créer une liste', album: 'Mon premier EP', status: 'Paiements Lightning en développement',
    examples: 'Exemples de listes', code: 'Un studio pour coder', demo: 'Essayer la démo',
  },
  de: {
    intro: 'Dein Projekt.', accent: 'Eine Wunschliste.',
    lead: 'Studiozeit, ein Mikrofon, ein Proberaum. Zeig deinem Publikum, was du brauchst, gib die Preise in Sats an und teile einen Link.',
    create: 'Wunschliste erstellen', album: 'Meine erste EP', status: 'Lightning-Zahlungen in Entwicklung',
    examples: 'Beispiel-Wunschlisten', code: 'Ein Studio zum Coden', demo: 'Demo ausprobieren',
  },
  ...asianEditions,
} satisfies Record<Language, Record<string, string>>;

export function HomePage() {
  const { language, t } = useLanguage();
  const live = isSupabaseConfigured();
  const edition = editions[language];
  const copy = live ? edition : { ...edition, create: edition.demo };
  const projects = [
    { slug: 'maria-codes-live', image: 'pexels-a413517b26.jpeg', city: 'São Paulo', title: copy.code },
    { slug: 'medellin-skate-park', image: 'pexels-2a6bfc8ddf.jpeg', city: 'Medellín', title: t('home.shot.title') },
  ];

  return (
    <article className="lp-page" data-theme="dark" aria-labelledby="home-hero-title">
      <PageMeta title={`Bitcoin / ${t('nav.route.wishlist')}`} description={`${copy.lead} ${copy.status}`} path="/" />
      <span id="home-hero-title" className="sr-only">KATOA / {t('nav.route.wishlist')}</span>
      <LandingHero copy={copy} />
      <LandingTrustBar status={copy.status} />

      <section className="lp-container edition-chapter" aria-labelledby="home-discovery-heading">
        <div className="edition-row">
          <h2 id="home-discovery-heading">{copy.examples}</h2>
          <Link href="/explore">{t('creator.browseAll')}<ArrowRight size={18} aria-hidden /></Link>
        </div>
        <div className="edition-grid">
          {projects.map(project => (
            <Link key={project.slug} href={`/demo?wishlist=${project.slug}`} className="lp-bento-card edition-story">
              <img src={`/images/mock/${project.image}`} loading="lazy" alt="" />
              <small>{t('demo.badge')} / {project.city}</small>
              <strong>{project.title}</strong>
              <ArrowUpRight aria-hidden />
            </Link>
          ))}
        </div>
      </section>

      <section className="lp-container edition-chapter edition-guide" aria-labelledby="home-how-heading">
        <div>
          <h2 id="home-how-heading">{t('home.howItWorks.title')}</h2>
          <Link href="/demo">{copy.demo}<ArrowRight size={18} aria-hidden /></Link>
        </div>
        <ol>
          {[1, 2, 3].map(step => (
            <li key={step}>
              <span aria-hidden>0{step}</span>
              <div>
                <h3>{t(`home.step${step}.title`)}</h3>
                <p>{t(`home.step${step}.desc`)}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="edition-actions">
          <Link href={live ? '/dashboard' : '/demo'} className="edition-primary">{copy.create}<ArrowRight size={18} aria-hidden /></Link>
        </div>
      </section>
    </article>
  );
}
