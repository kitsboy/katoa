import { useState } from 'react';
import { ArrowUpRight, Globe2, Lock, RefreshCw } from 'lucide-react';
import { Link } from '../components/Link';
import { useLanguage } from '../contexts/LanguageContext';
import { safeHttpUrl } from '../lib/safeUrl';
import { fanCopy } from '../i18n/fanCopy';
import type { Creator, Entry } from './fanData';

export function ReadStatus({ failed, retry }: { failed?: boolean; retry: () => void }) {
  const { language, t } = useLanguage();
  const copy = fanCopy[language];
  return failed ? (
    <div role="alert" className="py-4 text-[#c4b8d4]">
      {copy.failed}
      <button className="fan-action ml-2" onClick={retry}><RefreshCw size={16} />{copy.retry}</button>
    </div>
  ) : <p role="status" className="py-6 text-[#c4b8d4]">{t('common.loading')}</p>;
}

export function CreatorName({ creator }: { creator: Creator }) {
  const [broken, setBroken] = useState(false);
  const url = safeHttpUrl(creator.avatar_url);
  return (
    <span className="flex items-center gap-3 min-w-0 w-full">
      {url && !broken ? (
        <img className="w-11 h-11 shrink-0 rounded-full object-cover" alt="" src={url} loading="lazy"
          referrerPolicy="no-referrer" onError={() => setBroken(true)} />
      ) : (
        <span aria-hidden="true" className="grid place-items-center rounded-full shrink-0 w-11 h-11 bg-violet-400/20 text-violet-200 font-bold text-lg">
          {Array.from(creator.username)[0]?.toUpperCase()}
        </span>
      )}
      <span className="truncate font-bold text-white">@{creator.username}</span>
      <ArrowUpRight aria-hidden="true" className="ml-auto shrink-0 text-neon-cyan-500" size={18} />
    </span>
  );
}

export function PostCard({ entry: { creator, post }, preview = false }: { entry: Entry; preview?: boolean }) {
  const { language } = useLanguage();
  const copy = fanCopy[language];
  const members = post.visibility === 'subscribers';
  const Icon = members ? Lock : Globe2;
  return (
    <Link href={`/u/${encodeURIComponent(creator.username)}`} className="fan-card flex flex-col gap-4 p-5 sm:p-6 min-w-0">
      <CreatorName creator={creator} />
      {preview && creator.bio && <p dir="auto" className="line-clamp-2 text-sm text-[#c4b8d4]">{creator.bio}</p>}
      <div className="border-t border-white/10 pt-4 flex flex-wrap gap-2 justify-between items-center text-xs text-[#c4b8d4]">
        <span className="inline-flex items-center gap-1.5 text-violet-200"><Icon size={14} />{members ? copy.members : copy.public}</span>
        <time dateTime={post.created_at}>{new Date(post.created_at).toLocaleDateString(language, { dateStyle: 'medium' })}</time>
      </div>
      <p dir="auto" className={`whitespace-pre-wrap text-white leading-relaxed ${preview ? 'line-clamp-4' : ''}`}>
        {post.caption?.trim() || copy.profile}
      </p>
    </Link>
  );
}
