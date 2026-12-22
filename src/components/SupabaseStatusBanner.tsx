import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowUpRight, X } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { previewNotice } from '../i18n/previewNotice';
import { isSupabaseConfigured } from '../lib/supabase';
import { Link } from './Link';

export function SupabaseStatusBanner() {
  const [show, setShow] = useState(true);
  const { language } = useLanguage();
  const { pathname } = useLocation();
  const [message, demo, close] = previewNotice[language];
  if (!show || isSupabaseConfigured() || /^\/demo\/?$/.test(pathname)) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-2 pl-3 pr-1 text-xs sm:text-sm bg-violet-400/10 text-violet-100">
      <span className="text-center">{message}</span>
      <Link href="/demo" className="inline-flex items-center gap-1 min-h-11 font-semibold text-amber-200 shrink-0 underline underline-offset-4">
        {demo}<ArrowUpRight size={15} aria-hidden />
      </Link>
      <button type="button" aria-label={close} className="grid shrink-0 place-items-center min-h-11 min-w-11" onClick={() => setShow(false)}>
        <X size={17} aria-hidden />
      </button>
    </div>
  );
}
