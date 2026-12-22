import { asRow, asRows, isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  escapeIlikePattern, fetchCreatorReceiveDestinations, sanitizeUsername,
  type LiveProfileRow, type ProfileWishlist,
} from '../lib/creatorProfile';
import { decodePaymentUri, validateBitcoinAddress, validateLightningAddress } from '../lib/validateAddress';

// The legacy loader includes unlisted lists and falls back to demo data. Neither
// belongs on a public profile, including when the viewer is the creator.
export async function readPublicCreator(raw: string) {
  const username = sanitizeUsername(raw);
  if (!isSupabaseConfigured() || !username) return null;
  const result = await supabase.from('profiles')
    .select('id, username, avatar_url, lightning_address, nostr_pubkey, bio, banner_url')
    .ilike('username', escapeIlikePattern(username)).limit(1).maybeSingle();
  if (result.error) throw result.error;
  const row = asRow<LiveProfileRow>(result.data);
  if (!row?.id || !row.username) return null;

  const [lists, destinations] = await Promise.all([
    supabase.from('wishlists')
      .select('id, slug, title, description, cover_image, total_sats_goal, total_sats_raised, visibility')
      .eq('creator_id', row.id).eq('visibility', 'public'),
    fetchCreatorReceiveDestinations(row.id, row.lightning_address),
  ]);
  const wishlists = asRows<ProfileWishlist & { visibility: string }>(lists.data)
    .filter(list => list.visibility === 'public' && list.slug);
  const ln = decodePaymentUri(destinations.lightning ?? '');
  const btc = decodePaymentUri(destinations.onchain ?? '');
  return {
    ...row, wishlists, listError: Boolean(lists.error), silent: destinations.silent,
    lightning: validateLightningAddress(ln) ? null : ln,
    bitcoin: validateBitcoinAddress(btc) ? null : btc,
  };
}

export type PublicCreator = NonNullable<Awaited<ReturnType<typeof readPublicCreator>>>;
