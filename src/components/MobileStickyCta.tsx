import type { ReactNode } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import s from './Navigation.module.css';

import { labels } from '../i18n/navigationLabels';

export function MobileStickyCta({ children, className = '', offsetForMobileNav = true }: {
  children: ReactNode;
  className?: string;
  offsetForMobileNav?: boolean;
}) {
  const { language } = useLanguage();
  return (
    <div className={`${s.sticky} ${className}`} data-docked={offsetForMobileNav} role="region" aria-label={labels[language]}>
      <div>{children}</div>
    </div>
  );
}
