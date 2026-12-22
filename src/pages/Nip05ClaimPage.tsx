import { useEffect, useState } from 'react';
import { PageMeta } from '../components/PageMeta';
import { PageHero } from '../components/PageHero';
import { Button } from '../components/Button';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { nip05 } from '../i18n/nip05';
import { DEMO_USER_ID } from '../lib/demoAuth';
import { isSupabaseConfigured } from '../lib/supabase';
import { claimTemplate, isHexPubkey, isReservedNip05Name, isValidNip05Name } from '../lib/nip05Registry';
import { hasNip07 } from '../lib/nostr';

const endpoint = '/.well-known/nostr.json';
async function lookup(name: string) {
  const response = await fetch(`${endpoint}?name=${encodeURIComponent(name)}`, {
    cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error();
  const { names } = await response.json();
  return { key: names[name], enabled: response.headers.get('X-Katoa-Claims') === 'enabled' };
}

export function Nip05ClaimPage() {
  const { user, profile } = useAuth();
  return <ClaimForm key={`${user?.id}:${profile?.username}`} />;
}

function ClaimForm() {
  const { user, profile, session } = useAuth();
  const { language } = useLanguage();
  const [title, description, offline, account, action, pending, failure, confirmed] = nip05[language];
  const name = profile?.username ?? '';
  const eligible = !!user && user.id !== DEMO_USER_ID && profile?.id === user.id &&
    session?.user.id === user.id && !!session.access_token && !user.is_anonymous &&
    isValidNip05Name(name) && !isReservedNip05Name(name);
  const configured = isSupabaseConfigured() && typeof window !== 'undefined' && window.location.origin === 'https://katoa.org';
  const [state, setState] = useState<'checking' | 'offline' | 'ready' | 'busy' | 'failed' | 'confirmed'>('checking');
  const [key, setKey] = useState('');

  useEffect(() => {
    let active = true;
    setState('checking');
    setKey('');
    if (configured && eligible) {
      lookup(name).then(({ key, enabled }) => {
        if (!active) return;
        if (isHexPubkey(key)) {
          setKey(key);
          setState('confirmed');
        } else setState(enabled ? 'ready' : 'offline');
      }).catch(() => { if (active) setState('offline'); });
    }
    return () => { active = false; };
  }, [configured, eligible, name, user?.id]);

  async function claim() {
    if (!configured || !eligible || !user || !session || state === 'busy') return;
    setState('busy');
    try {
      if (!hasNip07() || !window.nostr) throw new Error();
      const pubkey = await window.nostr.getPublicKey();
      if (!isHexPubkey(pubkey)) throw new Error();
      const event = await window.nostr.signEvent(claimTemplate(name, user.id, pubkey));
      if (event.pubkey !== pubkey) throw new Error();
      const response = await fetch(endpoint, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
        headers: { Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, event }),
      });
      if (!response.ok || (await response.json()).accepted !== true || (await lookup(name)).key !== pubkey) throw new Error();
      setKey(pubkey);
      setState('confirmed');
    } catch { setState('failed'); }
  }

  const status = !configured ? offline : !eligible ? account : state === 'offline' ? offline :
    state === 'failed' ? failure : state === 'confirmed' ? confirmed : state === 'ready' ? '' : pending;
  return (
    <div className="min-h-[100dvh] bg-[#12081c] pb-24 text-white">
      <PageMeta title={title} description={description} path="/nip05" />
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-8">
        <PageHero title={title} subtitle={description} />
        <section className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5 ring-1 ring-[#F7931A]/60 hover:ring-[#a78bfa]">
          <p className="text-sm text-[#c4b8d4]">NIP-05 · katoa@katoa.org · _@katoa.org</p>
          {eligible && <p className="break-all font-mono text-[#14E6FF]">{name}@katoa.org</p>}
          <p role="status" className="text-[#c4b8d4]">{status}</p>
          {eligible && state === 'confirmed' && <code className="block break-all">{key}</code>}
          {configured && eligible && ['ready', 'failed', 'busy'].includes(state) && (
            <Button type="button" disabled={state === 'busy'} className="w-full min-h-[48px]" onClick={claim}>{action}</Button>
          )}
        </section>
      </div>
    </div>
  );
}
