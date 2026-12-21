import { useCallback, useEffect, useState } from 'react';
import { cachedQuote, EXPIRE_MS, fetchBitcoinQuote, REFRESH_MS, STALE_MS } from '../lib/bitcoinPrice';

export function useBitcoinPrice() {
  const [snapshot, setSnapshot] = useState(cachedQuote);
  const [refreshing, setRefreshing] = useState(true);
  const [error, setError] = useState(false);
  const [now, setNow] = useState(Date.now);

  const refresh = useCallback(async () => {
    setNow(Date.now());
    setRefreshing(true);
    try {
      setSnapshot(await fetchBitcoinQuote());
      setError(false);
    } catch {
      setError(true);
    } finally {
      setNow(Date.now());
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const update = () => {
      if (!document.hidden) void refresh();
    };
    void refresh();
    const timer = window.setInterval(update, REFRESH_MS);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('online', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('online', update);
    };
  }, [refresh]);

  const age = snapshot ? now - snapshot.timestamp : Infinity;
  const quote = age >= 0 && age < EXPIRE_MS ? snapshot : null;
  const stale = !!quote && (error || age >= STALE_MS);
  useEffect(() => {
    if (!quote) return;
    const deadline = quote.timestamp + (stale ? EXPIRE_MS : STALE_MS);
    const timer = window.setTimeout(() => setNow(Date.now()), Math.max(0, deadline - Date.now()));
    return () => window.clearTimeout(timer);
  }, [quote, stale]);

  return { quote, stale, error, refreshing, loading: refreshing && !quote, refresh };
}
