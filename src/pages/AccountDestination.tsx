import { Input } from '../components/Input';
import { useLanguage } from '../contexts/LanguageContext';
import { accountCopy } from '../i18n/accountCopy';
import { destinationError } from './accountValidation';

interface Props {
  kind: 'lightning' | 'nostr';
  value: string;
  onChange: (value: string) => void;
}

export function AccountDestination({ kind, value, onChange }: Props) {
  const { language, t } = useLanguage();
  const c = accountCopy[language];
  const error = destinationError(kind, value);
  return (
    <Input id={`profile-${kind}`} label={kind === 'lightning' ? c.ln : c.npub}
      value={value} onChange={e => onChange(e.target.value)}
      autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false}
      inputMode="text" dir="ltr" className="font-mono min-h-12 scroll-mt-28"
      placeholder={t(`settings.placeholder.${kind}`)} error={error ? c[error] : undefined}
      helperText={kind === 'lightning' ? c.lnHint : c.keyError} />
  );
}
