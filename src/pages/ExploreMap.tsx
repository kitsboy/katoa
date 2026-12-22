import { BTCMapSection } from '../components/BTCMapSection';
import { type KatoaMapPin, mergeKatoaPinsWithMap } from '../lib/btcmap';
import { asRows, isSupabaseConfigured, supabase } from '../lib/supabase';
import { useFanRead } from './fanData';

const world = mergeKatoaPinsWithMap([]);

async function loadMap(signal: AbortSignal) {
  if (!isSupabaseConfigured()) return world;
  const { data, error } = await supabase.from('wishlists')
    .select('id,title,slug,latitude,longitude,total_sats_raised,creator:profiles!wishlists_creator_id_fkey!inner(posts!inner(id))')
    .eq('visibility', 'public').eq('creator.posts.visibility', 'public')
    .not('latitude', 'is', null).not('longitude', 'is', null)
    .limit(1, { referencedTable: 'creator.posts' }).abortSignal(signal);
  if (error) throw error;
  return mergeKatoaPinsWithMap(asRows<KatoaMapPin>(data));
}

export default function ExploreMap() {
  const result = useFanRead(loadMap, undefined);
  return <BTCMapSection {...(result.data ?? world)} />;
}
