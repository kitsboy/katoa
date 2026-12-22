// Static fallback: platform only. Creator identities require verified live claims.
import { readFileSync } from 'node:fs';
import { deepStrictEqual } from 'node:assert';
import { officialRegistry } from '../src/lib/nip05Registry';

const file = new URL('../public/.well-known/nostr.json', import.meta.url);
deepStrictEqual(JSON.parse(readFileSync(file, 'utf8')), officialRegistry(),
  'Static NIP-05 identity differs from the official registry');
process.stdout.write('[nip05] Verified platform-only fallback.\n');
