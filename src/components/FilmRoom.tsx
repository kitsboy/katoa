import { useState } from 'react';
import { ArrowUpRight, Film, Play } from 'lucide-react';
import { collection, type Edition } from '../data/demoFilms';
import { useCurrency } from '../contexts/CurrencyContext';
import { useLanguage } from '../contexts/LanguageContext';
import { filmLabels } from '../i18n/filmLabels';
import { Link } from './Link';
import './filmRoom.css';

export function DemoPrice({ sats }: { sats: number }) {
  const { satsToDisplay, displayCurrency } = useCurrency();
  const { language } = useLanguage();
  const amount = satsToDisplay(sats);
  return (
    <span className="kr-price">
      {amount}
      {displayCurrency && displayCurrency !== 'SATS' && !/sats?/i.test(amount) && (
        <small>{sats.toLocaleString(language)} sats</small>
      )}
    </span>
  );
}

export function FilmRoom({ item }: { item: Edition }) {
  const l = filmLabels[useLanguage().language];
  const [frame, setFrame] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const url = `/reels/${item.reel}`;
  return (
    <section className="kr-room" aria-label={`${l[8]} · ${item.title}`}>
      <div className="kr-stage">
        {playing ? (
          <video
            controls
            playsInline
            autoPlay
            muted
            poster={`${url}0.webp`}
            src={`${url}.mp4`}
            aria-label={`${item.title} · ${l[2]}`}
            onError={() => {
              setFailed(true);
              setPlaying(false);
            }}
          />
        ) : (
          <button
            type="button"
            aria-label={`${failed ? l[12] : l[1]} · ${item.title}`}
            onClick={() => setPlaying(true)}
          >
            <img src={`${url}${frame}.webp`} alt={item.frames[frame]} />
            <span className="kr-pill">
              <Play size={18} fill="currentColor" aria-hidden />
              {failed ? l[12] : l[1]}
            </span>
            <span className="kr-stamp">
              {l[2]} · {item.reel === 'maria' ? '00:10' : '00:12'}
            </span>
          </button>
        )}
      </div>
      <div className="kr-strip">
        {item.frames.map((alt, i) => (
          <button
            type="button"
            key={alt}
            aria-pressed={frame === i && !playing}
            aria-label={`${l[8]} ${i + 1} · ${alt}`}
            onClick={() => {
              setFrame(i);
              setPlaying(false);
            }}
          >
            <img loading="lazy" alt="" src={`${url}${i}.webp`} />
            <span>0{i + 1}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function FilmShelf() {
  const { language } = useLanguage();
  const l = filmLabels[language];
  const [index, setIndex] = useState(0);
  const current = collection[index];
  return (
    <section aria-label={l[0]} className="kr-shelf">
      <div className="kr-heading">
        <h1>{l[0]}</h1>
        <span>
          <Film size={16} aria-hidden /> {String(index + 1).padStart(2, '0')} /{' '}
          {String(collection.length).padStart(2, '0')}
        </span>
      </div>
      <div className="kr-feature">
        <FilmRoom key={current.slug} item={current} />
        <div className="kr-copy" aria-live="polite">
          <small>
            {current.city} · @{current.creator.username}
          </small>
          <h3 lang="en">{current.title}</h3>
          <p lang="en">{current.description}</p>
          <div>
            {l[3]} <DemoPrice sats={current.total_sats_goal} />
          </div>
          <Link to={`/demo?wishlist=${current.slug}`}>
            {l[13]} <ArrowUpRight size={18} aria-hidden />
          </Link>
        </div>
      </div>
      <div className="kr-picker" role="group" aria-label={l[9]}>
        {collection.map((entry, i) => (
          <button type="button" key={entry.slug} aria-pressed={i === index} onClick={() => setIndex(i)}>
            {entry.city}
          </button>
        ))}
      </div>
      <p className="text-sm text-stone-300">{l[11]}</p>
    </section>
  );
}

export function FilmCard({ item }: { item: Edition }) {
  const { language } = useLanguage();
  const l = filmLabels[language];
  return (
    <Link className="kr-card" to={`/demo?wishlist=${item.slug}`}>
      <div>
        <img loading="lazy" decoding="async" width="1280" height="720" src={item.cover_image} alt="" />
        <span>
          <Play size={12} aria-hidden fill="currentColor" />
          {item.reel === 'maria' ? '00:10' : '00:12'}
        </span>
      </div>
      <small>
        {item.city} · @{item.creator.username}
      </small>
      <strong lang="en">
        {item.title} <ArrowUpRight size={18} aria-hidden />
      </strong>
      <p lang="en">{item.description}</p>
      <progress aria-label={l[3]} value={item.raised} max={item.total_sats_goal} />
      <footer>
        <span>{l[3]}</span> <DemoPrice sats={item.total_sats_goal} />
      </footer>
    </Link>
  );
}
