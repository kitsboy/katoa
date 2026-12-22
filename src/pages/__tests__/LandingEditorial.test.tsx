import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { LanguageProvider } from '../../contexts/LanguageContext';
import { HomePage } from '../HomePage';

describe('editorial home', () => {
  it.each(['en', 'es', 'pt', 'fr', 'de', 'ja', 'zh'])('labels examples and exposes real actions in %s', (language) => {
    localStorage.setItem('katoa-language', language);
    render(<MemoryRouter><LanguageProvider><HomePage /></LanguageProvider></MemoryRouter>);
    const page = screen.getByRole('article');
    const hero = screen.getByRole('heading', { level: 1 }).closest('section')!;
    expect(within(hero).getAllByRole('link').map(link => link.getAttribute('href'))).toEqual([
      '/demo?creator=luna_vip', '/explore', '/demo?wishlist=paul-first-ep',
    ]);
    expect(page).not.toHaveTextContent(/195\+|100%|<3s|\b(?:home|nav|demo)\./);
    expect(page.querySelector('a[href="/roadmap"]')).toHaveTextContent('Lightning');
    expect(page.querySelector('a[href^="/wishlist/"]')).toBeNull();
    const examples = page.querySelectorAll('a[href^="/demo?wishlist="]');
    expect(Array.from(examples, link => link.getAttribute('href'))).toEqual([
      '/demo?wishlist=paul-first-ep', '/demo?wishlist=maria-codes-live', '/demo?wishlist=medellin-skate-park',
    ]);
    examples.forEach(link => {
      expect(link.querySelector('small')).toHaveTextContent(/\S/);
      expect(link.querySelector('img')?.src).toMatch(/\/reels\/(paul|skate|maria)0\.webp$/);
    });
  });
});
