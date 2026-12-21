import { useLocation, useNavigate } from 'react-router-dom';
import { Bitcoin, ChevronDown, Globe, LayoutDashboard, LogOut, Menu, Settings, User } from 'lucide-react';
import { Link } from './Link';
import { NavigationDrawer } from './MobileNav';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage, languageNames, type Language } from '../contexts/LanguageContext';
import { CurrencySelector } from './CurrencySelector';
import { OfflineIndicator } from './OfflineIndicator';
import { CreatorNewDropsBadge } from './CreatorNewDropsBadge';
import { NotificationCenter } from './NotificationCenter';
import { useCurrency } from '../contexts/CurrencyContext';
import s from './Navigation.module.css';

function LanguagePicker() {
  const { language, setLanguage, t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  function choose(next: Language) {
    // A shared ?lang= link takes precedence over the saved preference on reload.
    const params = new URLSearchParams(location.search);
    if (params.has('lang')) {
      params.set('lang', next);
      navigate({ pathname: location.pathname, search: params.toString(), hash: location.hash },
        { replace: true, state: location.state, preventScrollReset: true });
    }
    setLanguage(next);
  }
  return (
    <label className={s.language} title={t('nav.changeLanguage')}>
      <Globe size={17} aria-hidden />
      <span aria-hidden>{language.toUpperCase()}</span>
      <ChevronDown size={14} aria-hidden />
      <select aria-label={t('nav.changeLanguage')} value={language} onChange={event => choose(event.target.value as Language)}>
        {Object.entries(languageNames).map(([code, name]) => <option key={code} value={code} lang="en">{name}</option>)}
      </select>
    </label>
  );
}

export function Navbar() {
  const { user, profile, signOut } = useAuth();
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const { displayCurrency, formatPerUnitBitcoinPrice } = useCurrency();
  const currency = displayCurrency === 'BTC' || displayCurrency === 'SATS' ? 'USD' : displayCurrency;
  const quote = (
    <span className={s.quote} title={t('nav.btcPrice')}>
      <Bitcoin size={16} aria-hidden />{formatPerUnitBitcoinPrice(currency)}
    </span>
  );
  return (
    <header className={s.header}>
      <nav className={`nav-island ${s.island}`} aria-label={t('nav.menu')}>
        <Link href="/" className={s.brand} aria-label={`KATOA · ${t('nav.home')}`}>
          <img src="/logo2.png" alt="" width={34} height={34} /> KATOA
          <small title={t('nav.betaTitle')}>{t('nav.beta')}</small>
        </Link>
        <OfflineIndicator />
        <div className={s.discover}>
          {['explore', 'comparison', 'faq'].map(key => (
            <Link key={key} href={`/${key}`} aria-current={pathname === `/${key}` ? 'page' : undefined}>
              {t(`nav.${key}`)}{key === 'explore' && <CreatorNewDropsBadge />}
            </Link>
          ))}
        </div>
        <div className={s.tools}>
          <div className={s.market}>{quote}<CurrencySelector compact /></div>
          <LanguagePicker />
          {user ? (
            <div className={s.account}>
              <NotificationCenter />
              <Link className={s.primary} href="/dashboard"><LayoutDashboard size={17} aria-hidden />{t('nav.dashboard')}</Link>
            </div>
          ) : (
            <div className={s.account}>
              <Link href="/auth?mode=signin">{t('nav.login')}</Link>
              <Link className={s.primary} href="/auth?mode=signup">{t('nav.signup')}</Link>
            </div>
          )}
          <NavigationDrawer label={t('nav.menu')} icon={<Menu size={22} aria-hidden />}>
            <div className={s.preferences}>
              {quote ?? t('nav.currency')}<CurrencySelector />
            </div>
            {user ? (
              <>
                <Link href={profile?.username ? `/u/${encodeURIComponent(profile.username)}` : '/settings'}>
                  {profile?.avatar_url ? <img src={profile.avatar_url} width={32} height={32} alt="" /> : <User size={20} aria-hidden />}
                  {profile?.username || t('nav.tapProfile')}
                </Link>
                <Link href="/dashboard"><LayoutDashboard size={20} aria-hidden />{t('nav.dashboard')}</Link>
                <Link href="/settings"><Settings size={20} aria-hidden />{t('nav.settings')}</Link>
                <button type="button" onClick={() => signOut()} data-dismiss><LogOut size={20} aria-hidden />{t('nav.signOut')}</button>
              </>
            ) : (
              <div className={s.actions}>
                <Link href="/auth?mode=signin">{t('nav.login')}</Link>
                <Link className={s.primary} href="/auth?mode=signup">{t('nav.getStarted')}</Link>
              </div>
            )}
          </NavigationDrawer>
        </div>
      </nav>
    </header>
  );
}
