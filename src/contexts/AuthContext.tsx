import { createContext, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase, asRow, isSupabaseConfigured } from '../lib/supabase';
import { nostrService } from '../lib/nostr';
import { googleRedirectTo } from '../lib/authSecurity';
import { signInWithNostrChallenge } from '../lib/nostrAuth';
import {
  canUseDemoAuth,
  DEMO_PROFILE,
  DEMO_USER_ID,
  isDemoSessionActive,
  setDemoSessionActive,
} from '../lib/demoAuth';

interface Profile {
  id: string;
  username: string;
  avatar_url: string | null;
  lightning_address: string | null;
  nostr_pubkey: string | null;
  bio: string;
  banner_url: string | null;
  preferred_currency: string | null;
  banner_video_url: string | null;
  profile_video_url: string | null;
  video_title: string | null;
  video_date: string | null;
  social_feed_url: string | null;
  social_feed_title: string | null;
  social_feed_height: string | null;
}

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  loading: boolean;
  signUp: (email: string, password: string, username: string) => Promise<{ error: Error | null; needsConfirmation?: boolean }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signInWithGoogle: () => Promise<{ error: Error | null }>;
  signInWithNostr: () => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Profile>) => Promise<{ error: Error | null }>;
  syncNostrProfile: () => Promise<{ error: Error | null }>;
  signInAsDemo: () => Promise<{ error: Error | null }>;
  isDemoUser: boolean;
  canUseDemoAuth: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function ensureProfile(user: User, current: () => boolean) {
  async function read() {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (error) throw error;
    const row = asRow<Profile>(data);
    if (row && row.id !== user.id) throw new Error('Unexpected profile');
    return row;
  }

  const existing = await read();
  if (existing) return existing;
  // Only the signup handle is public. Never infer it from an email or provider name.
  const provider = user.app_metadata?.provider;
  const requested = !provider || provider === 'email' ? user.user_metadata?.username : undefined;
  const preferred = typeof requested === 'string' && !/[@/\\]/.test(requested) ? requested.trim() : '';
  for (let attempt = 0; attempt < 3 && current(); attempt++) {
    const username = attempt === 0 && preferred ? preferred : `creator_${crypto.randomUUID().slice(0, 8)}`;
    const { error } = await supabase.from('profiles').insert({ id: user.id, username });
    if (error && error.code !== '23505') throw error;
    if (!current()) return null;
    // A unique violation may be another tab creating this same account.
    const row = await read();
    if (row || !error) return row;
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDemoUser, setIsDemoUser] = useState(false);
  const owner = useRef<string | null>(null);
  const revision = useRef(0);

  function activateDemoSession() {
    const demoUser = {
      id: DEMO_USER_ID,
      email: 'demo@katoa.org',
      app_metadata: {},
      user_metadata: { username: DEMO_PROFILE.username },
      aud: 'authenticated',
      created_at: new Date().toISOString(),
    } as User;

    setDemoSessionActive(true);
    setIsDemoUser(true);
    setUser(demoUser);
    setProfile(DEMO_PROFILE);
    setSession({ user: demoUser } as Session);
    setLoading(false);
  }

  useEffect(() => {
    if (canUseDemoAuth() && isDemoSessionActive()) {
      activateDemoSession();
      return;
    }

    // Without real Supabase env vars the placeholder client fires DNS-failing
    // requests on every load (console errors). Skip auth bootstrap entirely.
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    // Supabase emits INITIAL_SESSION too; a second getSession can race sign-out.
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!active) return;
      const account = next?.user ?? null;
      setSession(next);
      setUser(account);
      if (account && account.id === owner.current) return;
      owner.current = account?.id ?? null;
      revision.current++;
      setProfile(null);
      setLoading(!!account);
    });
    return () => {
      active = false;
      owner.current = null;
      subscription.unsubscribe();
    };
  }, []);

  // Run outside the auth callback lock. Keep drafts mounted during token refreshes.
  useEffect(() => {
    if (!user || isDemoUser || owner.current !== user.id) return;
    const ticket = ++revision.current;
    let cancelled = false;
    const current = () => !cancelled && revision.current === ticket;
    ensureProfile(user, current).then(row => {
      if (current()) setProfile(row);
    }).catch(() => {
      // Keep any previously confirmed profile on transient refresh errors.
    }).finally(() => {
      if (current()) setLoading(false);
    });
    return () => { cancelled = true; };
  }, [user, isDemoUser]);

  async function signUp(email: string, password: string, username: string) {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { username: username.trim() },
          emailRedirectTo: googleRedirectTo(window.location.origin, window.location.search),
        },
      });

      if (error) throw error;

      return { error: null, needsConfirmation: !data.session };
    } catch (error) {
      return { error: error as Error };
    }
  }

  async function signIn(email: string, password: string) {
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      return { error: null };
    } catch (error) {
      console.error('Sign in error:', error);
      return { error: error as Error };
    }
  }

  async function signInWithGoogle() {
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: googleRedirectTo(window.location.origin, window.location.search),
        },
      });

      if (error) throw error;
      return { error: null };
    } catch (error) {
      console.error('Google sign-in error:', error);
      return { error: error as Error };
    }
  }

  async function signInAsDemo() {
    if (!canUseDemoAuth()) {
      return { error: new Error('Demo mode is not available when Supabase is configured') };
    }
    activateDemoSession();
    return { error: null };
  }

  async function signOut() {
    if (isDemoUser || isDemoSessionActive()) {
      setDemoSessionActive(false);
      setIsDemoUser(false);
      setUser(null);
      setProfile(null);
      setSession(null);
      return;
    }
    await supabase.auth.signOut();
  }

  /**
   * Secure Nostr login uses a server-side challenge (NIP-07 signed event → Edge Function → session).
   * Using the public key as a password is an account-takeover risk and is intentionally disabled.
   * The function remains unavailable until the staged migration and Edge Function are deployed.
   */
  async function signInWithNostr() {
    try {
      if (!isSupabaseConfigured()) {
        throw new Error('Secure Nostr login is unavailable until the KATOA auth function is deployed.');
      }
      await signInWithNostrChallenge();
      return { error: null };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (/reject|denied|cancel/i.test(msg)) {
        return { error: new Error('Nostr extension denied permission. Approve the prompt and try again.') };
      }
      return { error: error as Error };
    }
  }

  async function syncNostrProfile() {
    if (!user) {
      return { error: new Error('Not authenticated') };
    }

    try {
      let pubkey = profile?.nostr_pubkey || '';
      if (!pubkey && typeof window !== 'undefined' && window.nostr) {
        pubkey = await window.nostr.getPublicKey();
      }
      if (!pubkey) {
        return { error: new Error('Link a Nostr public key first (Settings → Link NIP-07)') };
      }

      const hex = nostrService.normalizePubkey(pubkey);
      const nostrProfile = await nostrService.getProfile(hex);
      if (!nostrProfile) throw new Error('Nostr kind-0 profile not found on relays');

      const updates = {
        avatar_url: nostrProfile.picture || profile?.avatar_url || null,
        bio: nostrProfile.about || profile?.bio || '',
        lightning_address: nostrProfile.lud16 || nostrProfile.lud06 || profile?.lightning_address || null,
      };

      return updateProfile(updates);
    } catch (error) {
      return { error: error as Error };
    }
  }

  async function updateProfile(updates: Partial<Profile>) {
    if (!user) {
      console.error('Update profile failed: Not authenticated');
      return { error: new Error('Not authenticated') };
    }

    if (isDemoUser) {
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      return { error: null };
    }

    try {
      if (owner.current !== user.id) throw new Error('Session changed');
      const ticket = revision.current;
      const { data, error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', user.id)
        .select().single();

      if (error) throw error;
      const row = asRow<Profile>(data);
      if (owner.current !== user.id || ticket !== revision.current || row?.id !== user.id) throw new Error('Profile changed');
      revision.current++;
      setProfile(row);
      return { error: null };
    } catch (error) {
      return { error: error as Error };
    }
  }

  const value = {
    user,
    profile,
    session,
    loading,
    signUp,
    signIn,
    signInWithGoogle,
    signInWithNostr,
    signOut,
    updateProfile,
    syncNostrProfile,
    signInAsDemo,
    isDemoUser,
    canUseDemoAuth: canUseDemoAuth(),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
