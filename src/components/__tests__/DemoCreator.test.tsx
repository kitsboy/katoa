import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { mockCreatorPosts } from '../../data/mockCreatorPosts';
import { mockWishlists } from '../../data/mockWishlists';
import { DemoCreator } from '../DemoCreator';

const locale = vi.hoisted(() => ({ language: 'en' }));
vi.mock('../../contexts/LanguageContext', () => ({ useLanguage: () => locale }));
vi.mock('../../contexts/CurrencyContext', () => ({ useCurrency: () => ({ satsToDisplay: String }) }));
const luna = mockWishlists.find(item => item.slug === 'luna-exclusive-videos')!;
const posts = mockCreatorPosts[luna.slug];
const member = posts.find(post => post.isLocked && !post.priceSats)!;
const single = posts.find(post => post.priceSats)!;
const view = (profile = false) => <MemoryRouter><DemoCreator sample={luna} profile={profile} /></MemoryRouter>;
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

it('keeps originals and captions out of the DOM until the corresponding action', () => {
  locale.language = 'en';
  const { container } = render(view());
  const locked = (post: typeof single) => {
    expect(container.innerHTML).not.toContain(post.mediaUrl);
    expect(screen.queryByText(post.caption)).toBeNull();
  };
  locked(member);
  locked(single);
  click('21k');
  click('Subscribe');
  expect(screen.getByText(member.caption)).toBeTruthy();
  locked(single);
  click('Try Patron free');
  locked(single);
  click('Unlock free');
  expect(container.innerHTML).toContain(single.mediaUrl);
  click('Cancel demo subscription');
  locked(member);
  expect(screen.getByText(single.caption)).toBeTruthy();
});

it('opens a standalone preview without showing member media or sending anything', () => {
  locale.language = 'en';
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  try {
    const { container } = render(view(true));
    click('Support @luna_vip');
    click('21k');
    expect(screen.getByText(/No money sent/)).toBeTruthy();
    click('Message');
    fireEvent.change(screen.getByLabelText('Practice message'), { target: { value: 'Hello!' } });
    click('Preview message');
    expect(screen.getByText(/Not sent:/).textContent).toBe('Not sent: Hello!');
    fireEvent.click(screen.getByRole('tab', { name: 'Media' }));
    click('Unlock free');
    expect(screen.getByText(single.caption)).toBeTruthy();
    expect(container.innerHTML).not.toContain(member.mediaUrl);
    expect(fetch).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it.each([
  ['en', 'Follow', 'Media'], ['es', 'Seguir', 'Multimedia'], ['pt', 'Seguir', 'Mídia'],
  ['fr', 'Suivre', 'Médias'], ['de', 'Folgen', 'Medien'], ['ja', '\u30d5\u30a9\u30ed\u30fc', '\u30e1\u30c7\u30a3\u30a2'], ['zh', '\u5173\u6ce8', '\u5a92\u4f53'],
])('renders localized controls and navigates tabs by keyboard in %s', (language, follow, media) => {
  locale.language = language;
  render(view(true));
  click(follow);
  fireEvent.keyDown(screen.getAllByRole('tab')[0], { key: 'ArrowRight' });
  expect(document.activeElement).toBe(screen.getByRole('tab', { name: media, selected: true }));
  expect(screen.getByText(posts[0].caption)).toBeTruthy();
});
