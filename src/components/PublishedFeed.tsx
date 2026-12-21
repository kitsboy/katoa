import { useEffect, useState } from 'react';
import { Flag, Heart, LockKeyhole, Play, Send } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { published } from '../i18n/published';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useCreatorEngagement } from '../lib/useCreatorEngagement';
import type { PublishedPost } from '../types/database';

function Original({ path, caption }: { path: string; caption: string }) {
  const { language } = useLanguage();
  const labels = published[language];
  const [url, setUrl] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const video = path.endsWith('.mp4');
  useEffect(() => {
    if (!attempt) return;
    let cancelled = false;
    let objectUrl = '';
    void supabase.storage.from('post-media').download(path).then(({ data, error }) => {
      if (cancelled) return;
      if (error || !data) return setFailed(true);
      objectUrl = URL.createObjectURL(data);
      setUrl(objectUrl);
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [attempt, path]);
  if (url && !failed) return video
    ? <video controls playsInline className="w-full max-h-[65svh]" src={url} aria-label={caption} onError={() => setFailed(true)} />
    : <img className="w-full max-h-[65svh] object-contain" src={url} alt={caption} onError={() => setFailed(true)} />;
  return <button type="button" className="w-full min-h-44 flex justify-center items-center gap-3 bg-violet-400/10" disabled={!!attempt && !failed} onClick={() => { setFailed(false); setUrl(''); setAttempt(a => a + 1); }}>
    <Play size={20} aria-hidden />{failed ? labels[2] : attempt ? labels[14] : labels[4]}
  </button>;
}

function Report({ creatorId, postId }: { creatorId: string; postId?: string }) {
  const { language } = useLanguage();
  const labels = published[language];
  const [state, setState] = useState<'ready' | 'busy' | 'sent' | 'failed'>('ready');
  async function report() {
    setState('busy');
    try {
      const { error } = await supabase.from('content_reports').insert({ creator_id: creatorId, post_id: postId ?? null });
      setState(!error || error.code === '23505' ? 'sent' : 'failed');
    } catch { setState('failed'); }
  }
  return <button type="button" className="inline-flex min-h-11 items-center gap-2 text-sm" disabled={state === 'busy' || state === 'sent'} onClick={report} aria-live="polite">
    <Flag size={15} aria-hidden />{state === 'sent' ? labels[12] : state === 'failed' ? labels[2] : state === 'busy' ? labels[14] : labels[9]}
  </button>;
}

export function PublishedFeed({ creatorId }: { creatorId: string }) {
  const { user, isDemoUser, loading } = useAuth();
  const { language } = useLanguage();
  if (loading || !isSupabaseConfigured() || isDemoUser) return <p role="status" className="p-6 text-center">{published[language][loading ? 14 : 1]}</p>;
  return <Feed key={`${creatorId}:${user?.id}`} creatorId={creatorId} viewer={user?.id} />;
}

function Feed({ creatorId, viewer }: { creatorId: string; viewer?: string }) {
  const { language } = useLanguage();
  const labels = published[language];
  const [posts, setPosts] = useState<PublishedPost[]>([]);
  const [page, setPage] = useState<{ before?: string; id?: string }>({});
  const [state, setState] = useState<'loading' | 'error' | 'more' | 'end'>('loading');
  const [commentError, setCommentError] = useState('');
  const hiddenKey = `katoa:hide:${viewer}:${creatorId}`;
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(hiddenKey) === '1'; } catch { return false; } });
  const engagement = useCreatorEngagement(posts);
  const canReport = viewer && viewer !== creatorId;
  useEffect(() => {
    if (hidden) return;
    let cancelled = false;
    const run = async () => {
      try {
        const { data, error } = await supabase.rpc('published_feed', { p_creator: creatorId, p_before: page.before, p_before_id: page.id });
        if (cancelled) return;
        if (error || !data) return setState('error');
        setPosts(previous => page.before ? [...previous, ...data] : data);
        setState(data.length === 24 ? 'more' : 'end');
      } catch { if (!cancelled) setState('error'); }
    };
    void run();
    return () => { cancelled = true; };
  }, [creatorId, page, hidden]);
  return <section className="space-y-5">
    {canReport && <div className="flex items-center justify-end gap-5 text-sm">
      <Report creatorId={creatorId} />
      <button type="button" className="min-h-11" onClick={() => {
        try { localStorage.setItem(hiddenKey, hidden ? '0' : '1'); } catch { /* In-memory only */ }
        setHidden(!hidden); setPosts([]); setPage({}); setState('loading');
      }}>{labels[hidden ? 11 : 10]}</button>
    </div>}
    {!hidden && <>
      <div className="grid gap-5 sm:grid-cols-2 items-start">
        {posts.map(post => <article key={post.id} className="min-w-0 overflow-hidden rounded-3xl border border-violet-300/20 bg-violet-400/5">
          {post.media_path ? <Original key={post.media_path} path={post.media_path} caption={post.caption} /> :
            <div className="grid min-h-44 place-content-center justify-items-center gap-2 bg-gradient-to-br from-violet-500/20 to-orange-400/10 p-5 text-center">
              <LockKeyhole aria-hidden size={26} />
              <strong>{post.visibility === 'ppv' ? `${post.price_sats.toLocaleString(language)} sats` : labels[3]}</strong>
              <small>{labels[13]}</small>
            </div>}
          <div className="p-5 space-y-3 [overflow-wrap:anywhere]">
            <time className="text-sm opacity-80" dateTime={post.created_at}>{new Date(post.created_at).toLocaleDateString(language, { dateStyle: 'medium' })}</time>
            <p className="whitespace-pre-wrap">{post.caption}</p>
            {viewer && engagement.mode === 'db' && <>
              <div className="flex justify-between gap-3">
                <button type="button" className="min-h-11 flex gap-2 items-center" disabled={engagement.saving} aria-pressed={!!engagement.liked[post.id]} onClick={() => void engagement.toggleLike(post)}><Heart size={18} fill={engagement.liked[post.id] ? 'currentColor' : 'none'} />{labels[5]}</button>
                {canReport && <Report creatorId={creatorId} postId={post.id} />}
              </div>
              {engagement.comments[post.id]?.map((c, i) => <p key={i} className="text-sm"><strong>{c.user}</strong> {c.text}</p>)}
              <form className="flex gap-2" onSubmit={async event => {
                event.preventDefault();
                const form = event.currentTarget;
                const text = String(new FormData(form).get('body') ?? '').trim();
                if (!text) return;
                setCommentError('');
                if (await engagement.postComment(post, text).catch(() => false)) form.reset();
                else setCommentError(post.id);
              }}>
                <input name="body" required maxLength={2000} disabled={engagement.saving} placeholder={labels[6]} aria-label={labels[6]} className="min-w-0 flex-1 rounded-xl border border-violet-300/30 bg-transparent px-3" />
                <button type="submit" aria-label={labels[7]} disabled={engagement.saving} className="min-h-11 min-w-11 grid place-items-center"><Send size={18} /></button>
              </form>
              {commentError === post.id && <p role="alert">{labels[1]}</p>}
            </>}
          </div>
        </article>)}
      </div>
      <div className="text-center py-4" role="status">
        {state === 'loading' ? labels[14] : state === 'end' ? (!posts.length && labels[0]) :
          <button type="button" className="min-h-12 px-6 rounded-full border border-violet-400/40" onClick={() => { setState('loading'); setPage({ before: posts[posts.length - 1]?.created_at, id: posts[posts.length - 1]?.id }); }}>{state === 'more' ? labels[8] : labels[2]}</button>}
      </div>
    </>}
  </section>;
}