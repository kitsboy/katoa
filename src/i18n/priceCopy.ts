import type { Language } from '../contexts/LanguageContext';

export const priceCopy: Record<Language, { loading: string; stale: string; unavailable: string; refresh: string; live: string }> = {
  en: { loading: 'Updating…', stale: 'Outdated rate', unavailable: 'Rate unavailable', refresh: 'Refresh rate', live: 'Live' },
  es: { loading: 'Actualizando…', stale: 'Cotización desactualizada', unavailable: 'Cotización no disponible', refresh: 'Actualizar cotización', live: 'En vivo' },
  pt: { loading: 'Atualizando…', stale: 'Cotação desatualizada', unavailable: 'Cotação indisponível', refresh: 'Atualizar cotação', live: 'Ao vivo' },
  fr: { loading: 'Actualisation…', stale: 'Cours périmé', unavailable: 'Cours indisponible', refresh: 'Actualiser le cours', live: 'En direct' },
  de: { loading: 'Aktualisierung…', stale: 'Veralteter Kurs', unavailable: 'Kurs nicht verfügbar', refresh: 'Kurs aktualisieren', live: 'Live' },
  ja: { loading: '更新中…', stale: '古いレート', unavailable: 'レートを取得できません', refresh: 'レートを更新', live: 'リアルタイム' },
  zh: { loading: '更新中…', stale: '汇率已过期', unavailable: '汇率不可用', refresh: '刷新汇率', live: '实时' },
};
