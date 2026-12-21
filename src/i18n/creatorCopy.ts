import type { Language } from '../contexts/LanguageContext';

function labels(follow: string, device: string, empty: string, failed: string, retry: string, tip: string, settle: string) {
  return { follow, device, empty, failed, retry, tip, settle };
}

export const creatorCopy: Record<Language, ReturnType<typeof labels>> = {
  en: labels('Follow', 'This device', 'No public wishlists yet.', 'Something went wrong.', 'Try again', 'Choose the amount in your wallet. Tips don’t unlock posts.', 'Access starts after payment is confirmed.'),
  es: labels('Seguir', 'Este dispositivo', 'Todavía no hay listas públicas.', 'Algo salió mal.', 'Reintentar', 'Elige el importe en tu cartera. Las propinas no desbloquean publicaciones.', 'El acceso comienza al confirmarse el pago.'),
  pt: labels('Seguir', 'Neste dispositivo', 'Ainda não há listas públicas.', 'Algo deu errado.', 'Tentar novamente', 'Escolha o valor na carteira. Gorjetas não liberam publicações.', 'O acesso começa após a confirmação do pagamento.'),
  fr: labels('Suivre', 'Cet appareil', 'Aucune liste publique pour le moment.', 'Une erreur est survenue.', 'Réessayer', 'Choisissez le montant dans votre portefeuille. Les pourboires ne débloquent pas les publications.', 'Accès après confirmation du paiement.'),
  de: labels('Folgen', 'Dieses Gerät', 'Noch keine öffentlichen Wunschlisten.', 'Etwas ist schiefgelaufen.', 'Erneut versuchen', 'Wähle den Betrag in deiner Wallet. Trinkgeld schaltet keine Beiträge frei.', 'Zugriff nach Zahlungsbestätigung.'),
  ja: labels('フォロー', 'この端末', '公開中のリストはまだありません。', 'エラーが発生しました。', '再試行', 'ウォレットで金額を選択してください。チップで投稿は解除されません。', '決済確認後に閲覧できます。'),
  zh: labels('关注', '此设备', '暂无公开心愿单。', '操作失败。', '重试', '请在钱包中选择金额。打赏不会解锁帖子。', '付款确认后即可访问。'),
};
