import { decode } from 'nostr-tools/nip19';
import { decodePaymentUri, validateLightningAddress, validateNpub } from '../lib/validateAddress';

export function destinationError(kind: 'lightning' | 'nostr', value: string) {
  if (!value.trim()) return null;
  if (kind === 'lightning') {
    const address = decodePaymentUri(value);
    if (validateLightningAddress(address) || /\s/.test(address)) return 'lnError';
    return null;
  }
  try {
    if (!validateNpub(value) && decode(value.trim()).type === 'npub') return null;
  } catch { /* An incomplete paste is not a public key. */ }
  return 'keyError';
}
