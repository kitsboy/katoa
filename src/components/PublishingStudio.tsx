import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Globe, ImagePlus, Lock, Send, Trash2, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { publishingCopy } from '../i18n/publishingStudio';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const extensions = new Map([
  ['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp'], ['video/mp4', 'mp4'],
]);
const audiences = { public: Globe, subscribers: Users, ppv: Lock };
type Audience = keyof typeof audiences;
type Failure = 'signIn' | 'mediaError' | 'captionError' | 'priceError' | 'uploadError' | 'rejected' | 'unknown';
type Props = { onPublished?: () => void };
const field = 'w-full rounded-xl border border-white/40 bg-[#12081c] p-3 text-base text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#14E6FF]';

export function PublishingStudio({ onPublished }: Props) {
  const { user, isDemoUser } = useAuth();
  const creator = !isDemoUser && isSupabaseConfigured() ? user?.id : undefined;
  return <Composer key={creator ?? 'preview'} creator={creator} onPublished={onPublished} />;
}

function Composer({ creator, onPublished }: Props & { creator?: string }) {
  const { language } = useLanguage();
  const t = publishingCopy[language];
  const id = useId();
  const [media, setMedia] = useState<{file: File; url: string; ext: string} | null>(null);
  const [ready, setReady] = useState(false);
  const [caption, setCaption] = useState('');
  const [visibility, setVisibility] = useState<Audience>('subscribers');
  const [price, setPrice] = useState('');
  const [error, setError] = useState<Failure>();
  const [phase, setPhase] = useState<'uploading' | 'saving' | 'success'>();
  const busy = phase === 'uploading' || phase === 'saving';
  const locked = useRef(false);
  const picker = useRef<HTMLInputElement>(null);
  const description = useRef<HTMLTextAreaElement>(null);
  const amount = useRef<HTMLInputElement>(null);
  useEffect(() => () => { if (media) URL.revokeObjectURL(media.url); }, [media]);

  function resetNotice() {
    setError(undefined);
    setPhase(undefined);
  }

  function select(files?: FileList | null) {
    if (locked.current) return;
    resetNotice();
    setReady(false);
    setMedia(null);
    if (picker.current) picker.current.value = '';
    if (!files) return;
    const file = files[0];
    const ext = extensions.get(file?.type);
    if (files.length !== 1 || !ext || !file.size || file.size > 25 * 1024 * 1024) {
      setError('mediaError');
      return;
    }
    setMedia({ file, ext, url: URL.createObjectURL(file) });
  }

  function invalidPreview() {
    select();
    setError('mediaError');
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (locked.current || !creator) return;
    resetNotice();
    if (!media || !ready) {
      setError('mediaError');
      picker.current?.focus();
      return;
    }
    if (!caption.trim() || caption.length > 2200) {
      setError('captionError');
      description.current?.focus();
      return;
    }
    const sats = visibility === 'ppv' ? Number(price) : 0;
    if (visibility === 'ppv' && (!/^\d+$/.test(price) || !Number.isSafeInteger(sats) || sats < 1 || sats > 2_100_000_000_000_000)) {
      setError('priceError');
      amount.current?.focus();
      return;
    }
    locked.current = true;
    setPhase('uploading');
    let failure: Failure = 'signIn';
    try {
      const { data, error: authError } = await supabase.auth.getUser();
      if (authError || data.user?.id !== creator) throw new Error();
      failure = 'uploadError';
      const storage = supabase.storage.from('post-media');
      const path = `${creator}/${crypto.randomUUID()}.${media.ext}`;
      const uploaded = await storage.upload(path, media.file, { contentType: media.file.type, upsert: false });
      if (uploaded.error) throw uploaded.error;
      setPhase('saving');
      failure = 'unknown';
      const result = await supabase.from('posts').insert({
        creator_id: creator, caption: caption.trim(), visibility, price_sats: sats, media_path: path,
      });
      // A timeout can hide a committed insert. Never delete media on an ambiguous response.
      if (result.error) {
        if ([400, 401, 403, 404, 409, 422].includes(result.status)) {
          failure = 'rejected';
          await storage.remove([path]);
        }
        throw result.error;
      }
    } catch {
      setError(failure);
      setPhase(undefined);
      return;
    } finally {
      locked.current = false;
    }
    select();
    setCaption('');
    setPrice('');
    setVisibility('subscribers');
    setPhase('success');
    onPublished?.();
  }

  return (
    <form lang={language} aria-labelledby={id} onSubmit={submit} noValidate
      className="mx-auto w-full max-w-4xl rounded-3xl border border-[#F7931A]/50 bg-white/5 p-4 text-[#f8f4ff] shadow-[inset_0_1px_0_#ffffff30] hover:border-[#a78bfa] sm:p-6">
      <h2 id={id} className="mb-5 text-2xl font-bold tracking-tight">{t.title}</h2>
      <fieldset disabled={busy} className="grid min-w-0 gap-5 md:grid-cols-2">
        <div className="min-w-0">
          {media && <figure className="mb-2 rounded-xl bg-[#080510]">
            {media.ext === 'mp4' ? (
              <video key={media.url} src={media.url} controls playsInline preload="metadata" aria-label={t.preview}
                onLoadedMetadata={() => setReady(true)} onError={invalidPreview} className="max-h-80 w-full rounded-xl" />
            ) : (
              <img key={media.url} src={media.url} alt={t.preview} onLoad={() => setReady(true)} onError={invalidPreview}
                className="max-h-80 w-full rounded-xl object-contain" />
            )}
            <figcaption className="flex items-center gap-2 px-3 text-sm">
              <span className="flex-1 truncate">{media.file.name}</span>
              <button type="button" className="flex min-h-12 items-center gap-2 text-rose-200 hover:underline" onClick={() => { select(); picker.current?.focus(); }}>
                <Trash2 aria-hidden size={16} />{t.remove}
              </button>
            </figcaption>
          </figure>}
          <label onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); select(e.dataTransfer.files); }}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#a78bfa] bg-[#160e24] p-4 text-center hover:bg-violet-950 focus-within:outline focus-within:outline-[#14E6FF] ${media ? '' : 'min-h-56 md:min-h-80'}`}>
            <input ref={picker} className="sr-only" type="file" accept={[...extensions.keys()].join(',')} aria-label={t.choose}
              aria-describedby={`${id}-formats`} onChange={e => { if (e.target.files?.length) select(e.target.files); }} />
            {!media && <ImagePlus size={36} aria-hidden className="text-[#a78bfa]" />}
            <span className="font-semibold text-[#14E6FF]">{t.choose}</span>
            <span id={`${id}-formats`} className="text-sm text-[#c4b8d4]">JPEG · PNG · WebP · MP4 ≤ 25 MiB</span>
          </label>
        </div>
        <div className="min-w-0 space-y-4">
          <div>
            <label htmlFor={`${id}-caption`} className="mb-2 block font-semibold">{t.caption}<span aria-hidden className="float-right text-sm font-normal tabular-nums text-[#c4b8d4]">{caption.length} / 2200</span></label>
            <textarea maxLength={2200} required ref={description} id={`${id}-caption`} rows={3} value={caption} className={field}
              aria-invalid={error === 'captionError'} aria-describedby={`${id}-hint`} onChange={e => { resetNotice(); setCaption(e.target.value); }} />
            <p id={`${id}-hint`} className="text-sm text-[#c4b8d4]">{t.hint}</p>
          </div>
          <fieldset className="min-w-0 space-y-2">
            <legend className="font-semibold">{t.audience}</legend>
            {(Object.keys(audiences) as Audience[]).map(key => {
              const Icon = audiences[key];
              return <label key={key} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 focus-within:outline focus-within:outline-[#14E6FF] ${visibility === key ? 'border-[#a78bfa] bg-violet-500/15' : 'border-white/25 hover:border-[#a78bfa]'}`}>
                <Icon aria-hidden size={18} className={key === 'ppv' ? 'text-[#F7931A]' : 'text-[#c4b8d4]'} />
                <span className="flex-1">{t[key]}</span>
                <input type="radio" className="h-5 w-5 accent-[#14E6FF]" name={`${id}-visibility`} value={key} checked={visibility === key}
                  onChange={() => { resetNotice(); setVisibility(key); }} />
              </label>;
            })}
          </fieldset>
          {visibility === 'ppv' && <label className="block font-semibold text-[#F7931A]">{t.price}
            <input ref={amount} required inputMode="numeric" className={`${field} mt-2 tabular-nums`} value={price}
              aria-invalid={error === 'priceError'} onChange={e => { resetNotice(); setPrice(e.target.value); }} />
          </label>}
          {!creator && <p className="text-[#c4b8d4]">{t.signIn}</p>}
          {error && <p role="alert" className="text-rose-200">{t[error]}</p>}
          <button type="submit" disabled={!creator || busy || (!!media && !ready)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#14E6FF] px-4 py-3 font-bold text-[#12081c] hover:bg-cyan-200 focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-[#14E6FF] disabled:opacity-60">
            <Send size={18} aria-hidden />{busy ? t[phase] : t.publish}
          </button>
          <p role="status" className={phase === 'success' ? 'text-emerald-300' : 'sr-only'}>{phase && t[phase]}</p>
        </div>
      </fieldset>
    </form>
  );
}
