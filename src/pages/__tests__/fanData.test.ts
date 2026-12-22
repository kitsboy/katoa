import { describe, expect, it } from 'vitest';
import { discover, activeCreators, fanFeed } from '../fanData';

const creator = { id: 'a', username: 'Test_User', bio: 'Ceramics', avatar_url: null };
const post = { id: '1', caption: 'Kiln', visibility: 'public', created_at: '2026-10-20T00:00:00Z' };
const member = { ...post, id: '2', visibility: 'subscribers', created_at: '2026-11-20T00:00:00Z' };
const locked = { ...post, id: '3', visibility: 'ppv' };
const row = { ...creator, posts: [locked, member, post] };

describe('fan discovery', () => {
  it('requires a public post, not just a profile, subscription or PPV', () => {
    expect(discover([{ ...creator, posts: [] }, { ...creator, posts: [member, locked] }], '')).toEqual([]);
    expect(discover([row], ' @test_user ')[0].post).toEqual(post);
    expect(discover([row], 'CERAMICS')).toHaveLength(1);
    expect(discover([row], 'missing')).toEqual([]);
  });
  it('accepts only active, unexpired memberships, once per creator', () => {
    const current = { creator, status: 'active', active_until: null };
    expect(activeCreators([current, current, { ...current, creator: { ...creator, id: 'b' }, status: 'pending' },
      { ...current, creator: { ...creator, id: 'c' }, active_until: '2001-01-01' }])).toEqual([creator]);
  });
  it('restricts the feed to subscriptions, newest first, without PPV captions', () => {
    expect(fanFeed([row, { ...row, id: 'b' }], [creator]).map(item => item.post.id)).toEqual(['2','1']);
  });
});
