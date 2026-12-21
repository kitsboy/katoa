import { useEffect, useState } from 'react';
import { isActiveSubscriptionRow } from '../lib/subscriptions';
import { asRows, supabase } from '../lib/supabase';
import type { Profile } from '../types/database';

export type Creator = Pick<Profile, 'id' | 'username' | 'avatar_url' | 'bio'>;
type Post = { id: string; visibility: string; caption: string | null; created_at: string };
type Channel = Creator & { posts: Post[] };
type Membership = { status: string; active_until: string | null; creator: Creator | null };
export type Entry = { creator: Creator; post: Post };
const newest = (a: Entry, b: Entry) => Date.parse(b.post.created_at) - Date.parse(a.post.created_at);

export function discover(rows: Channel[], search: string) {
  const query = search.trim().replace(/^@/, '').toLowerCase();
  return rows.flatMap(({ posts, ...creator }) => {
    const post = posts?.find(p => p.visibility === 'public');
    if (!post || !creator.username?.trim()) return [];
    const match = [creator.username, creator.bio, post.caption].some(value => value?.toLowerCase().includes(query));
    return match ? [{ creator, post }] : [];
  }).sort(newest);
}

export function activeCreators(rows: Membership[]) {
  const creators = new Map<string, Creator>();
  for (const row of rows) {
    if (row.creator?.username && isActiveSubscriptionRow(row)) creators.set(row.creator.id, row.creator);
  }
  return [...creators.values()];
}

export function fanFeed(rows: Channel[], creators: Creator[]) {
  const allowed = new Set(creators.map(c => c.id));
  return rows.flatMap(({ posts, ...creator }) => allowed.has(creator.id)
    ? posts.filter(p => p.visibility === 'public' || p.visibility === 'subscribers').map(post => ({ creator, post }))
    : []).sort(newest);
}

// One result per creator, regardless of publishing frequency. The inner embed
// excludes empty profiles before pagination, even for authenticated subscribers.
export async function loadDiscovery(signal: AbortSignal, videosOnly = false) {
  const rows: Channel[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const query = supabase.from('profiles')
      .select('id,username,bio,avatar_url,posts!inner(id,caption,visibility,created_at)')
      .eq('posts.visibility', 'public');
    if (videosOnly) query.eq('posts.is_video', true);
    const { data, error } = await query
      .order('created_at', { referencedTable: 'posts', ascending: false })
      .limit(1, { referencedTable: 'posts' })
      .order('id').range(offset, offset + size - 1).abortSignal(signal);
    if (error || !data) throw error;
    rows.push(...asRows<Channel>(data));
    if (data.length < size) return rows;
  }
}

export async function loadMemberships(signal: AbortSignal, userId: string) {
  const { data, error } = await supabase.from('subscriptions')
    .select('status,active_until,creator:profiles!subscriptions_creator_id_fkey(id,username,bio,avatar_url)')
    .eq('subscriber_id', userId).eq('status', 'active').order('created_at', { ascending: false }).abortSignal(signal);
  if (error || !data) throw error;
  return activeCreators(asRows<Membership>(data));
}

export async function loadFeed(signal: AbortSignal, creators: Creator[]) {
  const { data, error } = await supabase.from('profiles')
    .select('id,username,bio,avatar_url,posts!inner(id,caption,visibility,created_at)')
    .in('id', creators.map(c => c.id)).in('posts.visibility', ['public', 'subscribers'])
    .order('created_at', { referencedTable: 'posts', ascending: false })
    .limit(5, { referencedTable: 'posts' }).abortSignal(signal);
  if (error || !data) throw error;
  return fanFeed(asRows<Channel>(data), creators);
}

export async function loadInvoices(signal: AbortSignal, userId: string) {
  const fields = 'invoice_id,price_sats,created_at';
  const results = await Promise.all([
    supabase.from('subscriptions').select(fields).eq('subscriber_id', userId).not('invoice_id', 'is', null)
      .order('created_at', { ascending: false }).limit(5).abortSignal(signal),
    supabase.from('post_unlocks').select(fields).eq('user_id', userId).not('invoice_id', 'is', null)
      .order('created_at', { ascending: false }).limit(5).abortSignal(signal),
  ]);
  type Invoice = { invoice_id: string; price_sats: number; created_at: string };
  if (results.every(result => result.error)) throw new Error('Invoices unavailable');
  return results.flatMap(result => asRows<Invoice>(result.data))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 5);
}

export function useFanRead<T, P>(read: (signal: AbortSignal, param: P) => Promise<T>, param: P) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ param: P; attempt: number; data?: T; failed?: boolean }>();
  useEffect(() => {
    const controller = new AbortController();
    read(controller.signal, param).then(data => {
      if (!controller.signal.aborted) setState({ param, attempt, data });
    }).catch(() => {
      if (!controller.signal.aborted) setState({ param, attempt, failed: true });
    });
    return () => controller.abort();
  }, [read, param, attempt]);
  const current = state && state.param === param && state.attempt === attempt ? state : undefined;
  return { data: current?.data, failed: current?.failed, retry: () => setAttempt(n => n + 1) };
}
