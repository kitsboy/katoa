import { useState } from 'react';
import { useToast } from './Toast';
import { Link } from './Link';
import { useLanguage } from '../contexts/LanguageContext';
import { FooterBitcoinStrip } from './FooterBitcoinStrip';
import { FooterJobsStrip } from './FooterJobsStrip';
import s from './Navigation.module.css';
import { ContributorsWall } from './ContributorsWall';
import { DonateQRModal } from './DonateQRModal';
import {
  Bitcoin,
  Twitter,
  Mail,
  Heart,
  Copy,
  Check,
  ChevronDown,
  Github,
  Zap,
  Globe,
  Code2,
  ExternalLink,
  BookOpen,
  Shield,
  Rss,
} from 'lucide-react';
import { APP_VERSION_FULL, APP_BUILT_AT } from '../generated/app-version';
import { lightningQrData } from '../lib/qr';
import { QRCodeSVG } from 'qrcode.react';

/** Breez Spark (Config A, 2026-08-27) — giveabit.io/wallets.json */
const bitcoinAddress = 'bc1plz7d4utggmvzeuvc4h5eh9ej3wfjgcc33jc8rvemwgxjtfjpdr3syn3a89';
const lightningAddress = 'katoa@breez.tips';
const lightningUri = lightningQrData(lightningAddress);

const apiLinks = [
  { label: 'Supabase API', href: 'https://supabase.com/docs/guides/api', icon: DatabaseIcon },
  { label: 'BTC Map API', href: 'https://api.btcmap.org/v2/areas', icon: Globe },
  { label: 'Mempool.space', href: 'https://mempool.space/api', icon: BlocksIcon },
  { label: 'Nostr NIPs', href: 'https://github.com/nostr-protocol/nips', icon: BookOpen },
];

function DatabaseIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return <Code2 size={size} className={className} />;
}

function BlocksIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return <Shield size={size} className={className} />;
}

const sections = [
  { title: 'footer.company', links: [
    ['/about', 'footer.about'],
    ['/pricing', 'footer.pricing'],
    ['/contact', 'footer.contact'],
    ['/comparison', 'nav.comparison'],
    ['/press', 'footer.press'],
    ['/meetup', 'footer.meetup'],
    ['/nip05', 'footer.nip05'],
  ] },
  { title: 'footer.product', links: [
    ['/explore', 'nav.explore'],
    ['/explore?videos=1', 'footer.videoCreators'],
    ['/templates', 'nav.templates'],
    ['/dashboard', 'nav.dashboard'],
    ['/messages', 'nav.messages'],
    ['/faq', 'nav.faq'],
    ['/roadmap', 'nav.roadmap'],
    ['/auth?mode=signin', 'common.signIn'],
  ] },
  { title: 'footer.creators', links: [
    ['/creators', 'footer.creators'],
    ['/creators/guidelines', 'footer.guidelines'],
    ['/case-studies', 'footer.caseStudies'],
    ['/pitch', 'nav.route.pitch'],
  ] },
  { title: 'footer.legal', links: [
    ['/security', 'nav.security'],
    ['/security/bounty', 'footer.bounty'],
    ['/verify', 'trust.release.eyebrow'],
    ['/terms', 'footer.terms'],
    ['/privacy', 'footer.privacy'],
  ] },
] as const;

export function Footer() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [showDonation, setShowDonation] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrExpanded, setQrExpanded] = useState(false);

  const handleCopyAddress = async () => {
    const { copyToClipboard } = await import('../lib/clipboard');
    const result = await copyToClipboard(lightningAddress);
    if (result === 'success') {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast(t('footer.copyFailed'), 'error');
    }
  };

  return (
    <>
      <footer className={`site-footer mt-auto ${s.footer}`}>
        <div className="site-footer-break" aria-hidden />
        <FooterBitcoinStrip />
        <div className={s.inner}>
          <div className={s.identity}>
            <div>
              <Link href="/" className={s.wordmark}>
                <img src="/logo2.png" width={40} height={40} alt="" />
                <span>KATOA<small>{t('footer.acronym')}</small></span>
              </Link>
              <p>{t('footer.tagline')} · {t('footer.movement')}</p>
            </div>
            <div className={s.social}>
              <Link href="https://x.com/give_bit" aria-label="X · @give_bit" title="X · @give_bit"><Twitter size={19} aria-hidden /></Link>
              <Link href="https://github.com/kitsboy/katoa" aria-label="KATOA · GitHub" title="KATOA · GitHub"><Github size={19} aria-hidden /></Link>
              <a href="mailto:hello@giveabit.io" aria-label="hello@giveabit.io" title="hello@giveabit.io"><Mail size={19} aria-hidden /></a>
              <a href="/feed.xml" aria-label="RSS" title="RSS"><Rss size={18} aria-hidden /></a>
              <button type="button" onClick={() => setShowDonation(true)} aria-haspopup="dialog">
                <Bitcoin size={18} aria-hidden />{t('footer.donateSats')}
              </button>
            </div>
          </div>
          <div className={s.directory}>
            {sections.map(({ title, links }) => (
              <nav aria-label={t(title)} key={title}>
                <h2>{t(title)}</h2>
                <ul>
                  {links.map(([href, key]) => <li key={href}><Link href={href}>{t(key)}</Link></li>)}
                </ul>
              </nav>
            ))}
          </div>
          <div className={s.community}>
            <div>
              <h2>{t('footer.apis')}</h2>
              {apiLinks.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href}><Icon size={16} /><span>{label}</span><ExternalLink size={13} aria-hidden /></Link>
              ))}
            </div>
            <div><FooterJobsStrip /></div>
            <div><h2>{t('footer.contributors')}</h2><ContributorsWall compact /></div>
          </div>
          <section className={s.harbour}>
            <h2>{t('security.safeHarbour.title')}</h2>
            <p>{t('security.safeHarbour.body')}</p>
          </section>
          <div className={s.colophon}>
            <span>© {new Date().getFullYear()} KATOA (katoa.org)</span>
            <span className="font-mono" title={APP_BUILT_AT}>{APP_VERSION_FULL}</span>
            <Link href="https://github.com/kitsboy/katoa"><Github size={16} aria-hidden /> MIT</Link>
            <Link href="https://giveabit.io">{t('footer.giveABit')} <ExternalLink size={14} aria-hidden /></Link>
            <button type="button" onClick={() => setShowDonation(true)} aria-label={t('footer.donateSats')} aria-haspopup="dialog">
              {t('footer.madeWith')} <Heart size={16} aria-hidden /> {t('footer.and')} <Bitcoin size={16} aria-hidden /> · FOSS
            </button>
          </div>
        </div>
      </footer>

      <DonateQRModal
        isOpen={qrExpanded}
        onClose={() => setQrExpanded(false)}
        address={bitcoinAddress}
        lightningUri={lightningUri}
      />

      {/* Donation drawer — unmount when closed so it cannot cover the landing */}
      {showDonation && (
      <div
        className="fixed bottom-0 left-0 right-0 z-[70] translate-y-0"
        role="dialog"
        aria-modal="true"
        aria-label={t('footer.donateSats')}
      >
        <div className="relative bg-gradient-to-t from-charcoal-950 via-charcoal-900 to-charcoal-950 border-t-2 border-bitcoin-orange-500/50 shadow-[0_-10px_50px_rgba(247,147,26,0.25)] pb-safe">
          <button
            type="button"
            onClick={() => setShowDonation(false)}
            aria-label={t('footer.donateClose')}
            className="absolute top-4 right-4 w-11 h-11 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 text-gray-100 hover:text-white flex items-center justify-center transition-all"
          >
            <ChevronDown size={20} />
          </button>

          <div className="max-w-lg mx-auto px-6 py-8">
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-br from-bitcoin-orange-500 to-amber-600 mb-3">
                <Heart size={24} className="text-white fill-white" />
              </div>
              <h3 className="text-xl font-bold text-white mb-1">{t('footer.donateTitle')}</h3>
              <p className="text-gray-400 text-xs">{t('footer.donateSubtitle')}</p>
            </div>

            <div className="flex flex-col sm:flex-row items-start gap-4">
              <div className="mx-auto sm:mx-0 shrink-0 flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setQrExpanded(true)}
                  className="w-36 h-36 bg-white p-2 rounded-xl shadow-lg hover:opacity-90 active:scale-[0.98] transition-all touch-manipulation ring-2 ring-transparent hover:ring-bitcoin-orange-500/30"
                  aria-label={t('footer.donateExpand')}
                  aria-expanded={qrExpanded}
                >
                  <QRCodeSVG
                    value={lightningUri}
                    size={128}
                    level="M"
                    includeMargin
                    bgColor="#ffffff"
                    fgColor="#000000"
                    title={t('footer.donateQrAlt')}
                    aria-label={t('footer.donateQrAlt')}
                    className="w-full h-full"
                  />
                </button>
                <p className="text-[10px] text-gray-500 sm:hidden">{t('footer.tapEnlarge')}</p>
              </div>
              <div className="flex-1 min-w-0 w-full">
                <div className="bg-white/5 border border-white/10 rounded-xl p-3 mb-3">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs text-white uppercase tracking-wider font-semibold inline-flex items-center gap-1">
                      <Zap size={12} /> Lightning
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyAddress}
                      className="flex items-center gap-1 text-[10px] text-bitcoin-orange-400 hover:text-bitcoin-orange-300"
                    >
                      {copied ? <><Check size={12} /> {t('footer.copied')}</> : <><Copy size={12} /> {t('footer.copy')}</>}
                    </button>
                  </div>
                  <code className="text-xs text-gray-400 break-all font-mono block leading-tight">{lightningAddress}</code>
                  <p className="mt-2 text-[10px] text-gray-500 uppercase tracking-wider font-semibold">{t('footer.mainChain')}</p>
                  <code className="text-[10px] text-gray-500 break-all font-mono block leading-tight mt-1">{bitcoinAddress}</code>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">
                  {t('footer.donateFund')}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}

      {showDonation && (
        <div
          role="presentation"
          onClick={() => setShowDonation(false)}
          className="fixed inset-0 bg-charcoal-950/60 backdrop-blur-sm z-[60]"
        />
      )}
    </>
  );
}
