import { useCallback, useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Link } from '../components/Link';
import { ArrowLeft, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { PageMeta } from '../components/PageMeta';
import { STORAGE_KEYS } from '../lib/storage';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { hasNip07 } from '../lib/nostr';
import { authCallbackError, postAuthPath } from '../lib/authSecurity';

import { accountCopy } from '../i18n/accountCopy';
import { Input } from '../components/Input';

type Mode = 'signin' | 'signup' | 'request' | 'change';

function initialMode(search: string): Mode {
  const params = new URLSearchParams(search);
  if (params.get('recovery') === '1') return authCallbackError(search) ? 'request' : 'change';
  const mode = params.get('mode');
  if (mode === 'signup' || mode === 'signin' || mode === 'request') return mode;
  try { return sessionStorage.getItem(STORAGE_KEYS.authTab) === 'signup' ? 'signup' : 'signin'; }
  catch { return 'signin'; }
}

function getPasswordStrength(password: string): 'weak' | 'medium' | 'strong' | null {
  if (!password) return null;
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^a-zA-Z0-9]/.test(password)) score++;
  if (score <= 2) return 'weak';
  if (score <= 4) return 'medium';
  return 'strong';
}

export function AuthPage() {
  const navigate = useNavigate();
  const { search, hash } = useLocation();
  const { t, language } = useLanguage();
  const c = accountCopy[language];
  const { signUp, signIn, signInWithGoogle, signInWithNostr, session, loading, isDemoUser } = useAuth();
  const mode = initialMode(search);
  const [busy, setBusy] = useState<'email' | 'Google' | 'Nostr' | null>(null);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [detected, setDetected] = useState(hasNip07);
  const [notice, setNotice] = useState<'sent' | 'confirm' | null>(null);
  const [error, setError] = useState<'failed' | 'install' | 'expired' | 'unavailable' | null>(() =>
    authCallbackError(search) || authCallbackError(hash.slice(1)) ? 'failed' : null);
  const signup = mode === 'signup';
  const change = mode === 'change';
  const request = mode === 'request';
  const strength = signup || change ? getPasswordStrength(password) : null;
  const blocked = loading || !!busy;

  const switchMode = useCallback((next: Exclude<Mode, 'change'>) => {
    const params = new URLSearchParams(search);
    params.delete('recovery');
    params.set('mode', next);
    navigate({ pathname: '/auth', search: params.toString() }, { replace: true });
    setError(null);
    setNotice(null);
  }, [navigate, search]);

  useEffect(() => {
    setVisible(false);
    setPassword('');
    setError(previous => mode === 'request' && previous === 'expired' ? previous : null);
    setNotice(previous => mode === 'signin' && previous === 'confirm' ? previous : null);
  }, [mode]);

  useEffect(() => {
    if (!authCallbackError(search) && !authCallbackError(hash.slice(1))) return;
    const clean = new URLSearchParams(search);
    if (clean.get('recovery') === '1') clean.set('mode', 'request');
    setError('failed');
    for (const key of ['error', 'error_code', 'error_description', 'code', 'recovery']) clean.delete(key);
    navigate({ pathname: '/auth', search: clean.toString(), hash: '' }, { replace: true });
  }, [search, hash, navigate]);

  useEffect(() => {
    if (mode !== 'signin' && mode !== 'signup') return;
    try { sessionStorage.setItem(STORAGE_KEYS.authTab, mode); } catch { /* Storage is optional. */ }
  }, [mode]);

  useEffect(() => {
    if (loading || busy) return;
    if (change) {
      // A return URL selects the screen only. It never establishes a session.
      if (!session?.user.email || isDemoUser || !isSupabaseConfigured() || authCallbackError(search) || authCallbackError(hash.slice(1))) {
        switchMode('request');
        setError('expired');
      }
    } else if (session) {
      navigate(postAuthPath(search), { replace: true });
    }
  }, [session, isDemoUser, loading, busy, change, navigate, search, hash, switchMode]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (blocked) return;
    setNotice(null);
    setError(null);
    setBusy('email');
    try {
      if (!isSupabaseConfigured()) { setError('unavailable'); return; }
      if (request) {
        const result = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/auth?recovery=1`,
        });
        if (result.error) throw result.error;
        setNotice('sent');
      } else if (change) {
        if (!session || isDemoUser || password.length < 8) throw new Error();
        const current = await supabase.auth.getUser();
        if (current.error || current.data.user?.id !== session.user.id) {
          setError('expired');
          return;
        }
        const result = await supabase.auth.updateUser({ password });
        if (result.error) throw result.error;
        switchMode('signin');
      } else {
        if (signup && (!username.trim() || password.length < 8)) throw new Error();
        const result = signup ? await signUp(email.trim(), password, username.trim()) : await signIn(email.trim(), password);
        if (result.error) throw result.error;
        if (signup && 'needsConfirmation' in result && result.needsConfirmation) {
          switchMode('signin');
          setNotice('confirm');
        }
      }
    } catch {
      setError('failed');
    } finally {
      setBusy(null);
    }
  }

  async function provider(name: 'Google' | 'Nostr') {
    if (blocked) return;
    setNotice(null);
    setError(null);
    if (name === 'Nostr') {
      setDetected(hasNip07());
      if (!hasNip07()) { setError('install'); return; }
    }
    setBusy(name);
    try {
      if (!isSupabaseConfigured()) { setError('unavailable'); return; }
      const result = await (name === 'Google' ? signInWithGoogle() : signInWithNostr());
      if (result.error) throw result.error;
    } catch {
      setError('failed');
    } finally {
      setBusy(null);
    }
  }

  const heading = change ? c.newPassword : request ? c.forgot : signup ? c.create : c.welcome;
  const action = change ? t('common.save') : request ? c.send : signup ? t('home.step1.title') : t('common.signIn');
  return (
    <div className="bg-[#12081c] px-4 py-8 text-white [overflow-wrap:anywhere]">
      <PageMeta title={heading} description={t('auth.metaDesc')} path="/auth" noindex />
      <div className="mx-auto max-w-md">
        <Link href="/" className="inline-flex min-h-12 items-center gap-2 text-[#c4b8d4]">
          <ArrowLeft size={18} aria-hidden /> {t('common.backHome')}
        </Link>
        <Card variant="glass" className="p-5 sm:p-8 ring-1 ring-bitcoin-orange-500/40">
          <h1 className="font-display text-3xl font-bold">{heading}</h1>
          {loading ? <p role="status">{t('common.loading')}</p> : (
            <>
              {signup && <p className="mt-2 text-sm text-[#c4b8d4]">{c.intro}</p>}
              {signup && <p className="mt-2 text-sm text-[#c4b8d4]">{c.handleHint}</p>}
              {change && <p className="mt-2 text-sm text-[#c4b8d4]">{session?.user.email}</p>}
              {!change && !request && (
                <div className="mt-5 flex rounded-xl bg-[#080510] p-1">
                  {(['signin', 'signup'] as const).map(item => (
                    <button key={item} type="button" disabled={blocked} aria-pressed={mode === item}
                      className="min-h-12 flex-1 rounded-lg text-sm font-semibold text-[#c4b8d4] aria-pressed:bg-violet-400/20 aria-pressed:text-white"
                      onClick={() => { if (mode !== item) switchMode(item); }}>
                      {t(item === 'signup' ? 'common.signUp' : 'common.signIn')}
                    </button>
                  ))}
                </div>
              )}
              <form onSubmit={submit} className="mt-5 space-y-4">
                {signup && <Input id="auth-username" label={c.username} aria-label={c.username} required autoComplete="username"
                  autoCapitalize="none" pattern=".*\S.*" value={username} disabled={blocked} onChange={e => setUsername(e.target.value)} />}
                {!change && <Input id="auth-email" label={c.email} aria-label={c.email} type="email" required autoComplete="email"
                  placeholder={t('auth.placeholder.email')} value={email} disabled={blocked}
                  onChange={e => { setEmail(e.target.value); setNotice(null); }} />}
                {!request && (
                  <div>
                    <label className="block mb-2 text-sm font-medium" htmlFor="auth-password">{change ? c.newPassword : c.password}</label>
                    <div className="relative">
                      <input id="auth-password" required disabled={blocked} type={visible ? 'text' : 'password'}
                        autoComplete={signup || change ? 'new-password' : 'current-password'} minLength={signup || change ? 8 : undefined}
                        aria-describedby={signup || change ? 'password-hint' : undefined}
                        className="min-h-12 w-full rounded-xl bg-white/[0.08] border border-white/20 pl-4 pr-12 text-base focus:ring-2 focus:ring-neon-cyan-500"
                        value={password} onChange={e => setPassword(e.target.value)} />
                      <button type="button" aria-label={visible ? c.hide : c.show} onClick={() => setVisible(!visible)}
                        className="absolute inset-y-0 right-0 grid w-12 place-items-center text-[#c4b8d4]">
                        {visible ? <EyeOff size={19} /> : <Eye size={19} />}
                      </button>
                    </div>
                    {(signup || change) && <p id="password-hint" className="mt-2 text-sm text-[#c4b8d4]" aria-live="polite">
                      {c.min}{strength && ` · ${t(strength === 'weak' ? 'auth.passwordWeak' : strength === 'medium' ? 'auth.passwordMedium' : 'auth.passwordStrong')}`}
                    </p>}
                  </div>
                )}
                {signup && <p className="text-sm text-[#c4b8d4]">{c.agree}{' '}
                  <Link href="/terms" className="text-neon-cyan-400 underline">{c.terms}</Link> · <Link href="/privacy" className="text-neon-cyan-400 underline">{c.privacy}</Link>
                </p>}
                {error && <p role="alert" className="rounded-xl bg-red-500/10 p-3 text-red-200">{c[error]}</p>}
                {notice && <p role="status" className="rounded-xl bg-emerald-500/10 p-3 text-emerald-200">{c[notice]}
                  {notice === 'confirm' && <Link href="/thank-you?from=signup" className="flex items-center min-h-12 underline">{c.next} →</Link>}
                </p>}
                <Button type="submit" className="min-h-12 w-full" loading={busy === 'email'} disabled={blocked}>{action}</Button>
              </form>
              {!signup && <button type="button" disabled={blocked} className="w-full min-h-12 text-sm text-neon-cyan-400"
                onClick={() => switchMode(request || change ? 'signin' : 'request')}>
                {change ? t('common.cancel') : request ? t('common.signIn') : c.forgot}
              </button>}
              {!change && !request && (
                <div className="mt-4 border-t border-white/15 pt-4 space-y-3">
                  {(['Google', 'Nostr'] as const).map(name => (
                    <Button key={name} type="button" variant="outline" className="w-full min-h-12" disabled={blocked}
                      loading={busy === name} onClick={() => provider(name)}>{c.provider} {name}</Button>
                  ))}
                  <p className="text-sm text-[#c4b8d4]"><ShieldCheck size={16} className="inline text-violet-300" aria-hidden />{' '}
                    <span className="font-semibold text-violet-200">NIP-07 {detected ? c.detected : c.missing}</span> · {c.signer}
                  </p>
                </div>
              )}
            </>
          )}
        </Card>
        <Link href="/explore?videos=1" className="flex min-h-12 items-center justify-center text-sm text-neon-cyan-400">{c.explore} →</Link>
      </div>
    </div>
  );
}
