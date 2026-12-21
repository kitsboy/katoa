import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Compass, HelpCircle, Home, LayoutDashboard, Map, MessageCircle, MoreHorizontal, PanelsTopLeft, Shield, User, X, Zap } from 'lucide-react';
import { Link } from './Link';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { UnreadMessagesBadge } from './UnreadMessagesBadge';
import s from './Navigation.module.css';

const destinations = [
  ['explore', Compass], ['comparison', Zap], ['faq', HelpCircle], ['messages', MessageCircle],
  ['templates', PanelsTopLeft], ['security', Shield], ['roadmap', Map],
] as const;

export function NavigationDrawer({ label, icon, children, dock = false }: {
  label: string; icon: ReactNode; children?: ReactNode; dock?: boolean;
}) {
  const { t } = useLanguage();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => setOpen(false), [location.key]);
  useLayoutEffect(() => {
    if (!open) return;
    const panel = dialog.current!;
    const trigger = opener.current!;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    panel.showModal();
    panel.scrollTop = 0;
    const desktop = window.matchMedia('(min-width: 768px)');
    const dismiss = () => setOpen(false);
    if (dock) desktop.addEventListener('change', dismiss);
    return () => {
      desktop.removeEventListener('change', dismiss);
      panel.close();
      root.style.overflow = overflow;
      trigger.focus({ preventScroll: true });
    };
  }, [open, dock]);

  return (
    <>
      <button ref={opener} type="button" aria-haspopup="dialog" aria-expanded={open} aria-controls={id}
        aria-label={label} onClick={() => setOpen(true)}>
        {icon}{dock && <span>{label}</span>}
      </button>
      <dialog ref={dialog} id={id} aria-labelledby={`${id}-title`} className={s.drawer}
        onCancel={event => { event.preventDefault(); setOpen(false); }}
        onClick={event => {
          if ((event.target as Element).closest('a, [data-dismiss]')) setOpen(false);
          if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left) setOpen(false);
        }}
        onKeyDown={event => {
          if (event.key !== 'Tab' || event.defaultPrevented) return;
          const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('button:enabled, a[href], select:enabled'))
            .filter(el => el.tabIndex >= 0 && el.getClientRects().length);
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (document.activeElement === (event.shiftKey ? first : last)) {
            event.preventDefault();
            (event.shiftKey ? last : first)?.focus();
          }
        }}>
        <div className={s.title}>
          <h2 id={`${id}-title`}>{label}</h2>
          <button type="button" aria-label={t('nav.closeMenu')} data-dismiss><X size={22} aria-hidden /></button>
        </div>
        {open && <div className={s.list}>
          {children}
          {destinations.map(([key, Icon]) => (
            <Link key={key} href={`/${key}`} aria-current={location.pathname.split('/')[1] === key ? 'page' : undefined}>
              <Icon size={20} aria-hidden />{t(`nav.${key}`)}{key === 'messages' && <UnreadMessagesBadge />}
            </Link>
          ))}
        </div>}
      </dialog>
    </>
  );
}

import { dockNames } from '../i18n/navigationLabels';

export function MobileNav() {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const { pathname } = useLocation();
  const items = [
    ['/', Home, 'home'], ['/explore', Compass, 'explore'],
    user ? ['/dashboard', LayoutDashboard, 'dashboard'] as const : ['/auth?mode=signin', User, 'login'] as const,
  ] as const;
  return (
    <nav aria-label={dockNames[language]} className={s.dock}>
      {items.map(([href, Icon, key]) => (
        <Link key={href} href={href} aria-current={pathname === href.split('?')[0] ? 'page' : undefined}>
          <Icon size={21} aria-hidden /><span>{t(`nav.${key}`)}</span>
        </Link>
      ))}
      <NavigationDrawer dock label={t('nav.more')} icon={<MoreHorizontal size={21} aria-hidden />} />
    </nav>
  );
}
