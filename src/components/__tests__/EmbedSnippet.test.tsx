import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { EmbedSnippet } from '../EmbedSnippet';
import { LanguageProvider } from '../../contexts/LanguageContext';

it.each(['/project/public', '/dashboard', '/settings', '/u/..', '/wishlist/../dashboard'])('rejects %s as a public embed', path => {
  expect(render(<EmbedSnippet path={path} />, { wrapper: LanguageProvider }).container).toBeEmptyDOMElement();
});

it.each(['/u/cam', '/wishlist/test-list'])('keeps %s public and renders the title as text', path => {
  const { container } = render(<EmbedSnippet path={path} title="A & <B>" />, { wrapper: LanguageProvider });
  const html = container.querySelector('pre')!.textContent!;
  const link = new DOMParser().parseFromString(html, 'text/html').querySelector('a')!;
  expect(link.href).toBe(window.location.origin + path);
  expect(link.textContent).toBe('A & <B>');
});