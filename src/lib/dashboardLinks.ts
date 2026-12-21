export const SAMPLE_PROFILE = '/demo?creator=luna_vip';

export function dashboardProfileHref(isDemo: boolean, username?: string | null) {
  if (isDemo) return SAMPLE_PROFILE;
  return username ? `/u/${encodeURIComponent(username)}` : '/settings';
}