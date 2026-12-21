import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { PublishingStudio } from '../ContentStudio';

const api = vi.hoisted(() => ({
  upload: vi.fn(), remove: vi.fn(), insert: vi.fn(), bucket: vi.fn(), table: vi.fn(), getUser: vi.fn(),
  id: '12345678-1234-4567-8123-123456789012', demo: false,
}));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ user: {id: api.id}, isDemoUser: api.demo }) }));
vi.mock('../../contexts/LanguageContext', () => ({ useLanguage: () => ({ language: 'en' }) }));
vi.mock('../../lib/supabase', () => ({ isSupabaseConfigured: () => true, supabase: {
  auth: { getUser: api.getUser }, storage: { from: api.bucket }, from: api.table,
} }));

beforeEach(() => {
  vi.resetAllMocks();
  api.demo = false;
  api.getUser.mockResolvedValue({ data: { user: { id: api.id } } });
  api.bucket.mockReturnValue(api);
  api.table.mockReturnValue(api);
  for (const action of [api.upload, api.remove, api.insert]) action.mockResolvedValue({ error: null, status: 201 });
  class PreviewURL extends URL {
    static createObjectURL = vi.fn(() => 'blob:test');
    static revokeObjectURL = vi.fn();
  }
  vi.stubGlobal('URL', PreviewURL);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const choose = (file: File) => fireEvent.change(screen.getByLabelText(/Choose/), {target:{files:[file]}});
const submit = () => fireEvent.click(screen.getByRole('button', {name:/Publish post/}));
function prepare() {
  const file = new File(['image'], 'personal-name.jpg', { type: 'image/png' });
  choose(file);
  fireEvent.load(screen.getByRole('img'));
  fireEvent.change(screen.getByRole('textbox', {name:/Caption/}), {target:{value:'  Evening  '}});
  return file;
}
it('previews locally and publishes one private object with an authenticated PPV row', async () => {
  const done = vi.fn();
  render(<PublishingStudio onPublished={done} />);
  const file = prepare();
  fireEvent.click(screen.getByLabelText('Pay per view'));
  const price = screen.getByLabelText(/Price/);
  for (const value of ['0','12.3','1e4','2100000000000001','9007199254740993']) {
    fireEvent.change(price, {target:{value}});
    submit();
    expect(screen.getByRole('alert')).toHaveTextContent(/whole/);
  }
  expect(api.getUser).not.toHaveBeenCalled();
  fireEvent.change(price, {target:{value:'250'}});
  submit();
  await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  expect(api.bucket).toHaveBeenCalledWith('post-media');
  const path = api.upload.mock.calls[0][0];
  expect(path).toMatch(new RegExp(`^${api.id}/[a-f0-9-]{36}[.]png$`));
  expect(api.upload).toHaveBeenCalledWith(path, file, expect.objectContaining({ upsert:false, contentType:'image/png' }));
  expect(api.table).toHaveBeenCalledWith('posts');
  expect(api.insert).toHaveBeenCalledWith({creator_id:api.id, caption:'Evening', visibility:'ppv', price_sats:250, media_path:path});
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
  expect(screen.queryByRole('img')).toBeNull();
});
it('keeps edits on rejection and cleans up only a definitely rejected upload reference', async () => {
  api.insert.mockResolvedValueOnce({status:403,error:{message:'internal'}});
  render(<PublishingStudio />);
  prepare();
  fireEvent.click(screen.getByLabelText('Subscribers'));
  submit();
  expect(await screen.findByRole('alert')).toHaveTextContent(/not published/);
  expect(api.insert).toHaveBeenCalledWith(expect.objectContaining({visibility:'subscribers',price_sats:0}));
  expect(api.remove).toHaveBeenCalledWith([api.upload.mock.calls[0][0]]);
  expect(screen.getByDisplayValue(/Evening/)).toBeInTheDocument();
});
it('does not delete potentially published media on a lost response', async () => {
  api.insert.mockResolvedValueOnce({status:0,error:{}});
  render(<PublishingStudio />);
  prepare(); submit();
  expect(await screen.findByRole('alert')).toHaveTextContent(/feed/);
  expect(api.remove).not.toHaveBeenCalled();
});
it('rejects invalid media before upload', () => {
  render(<PublishingStudio />);
  for (const file of [new File(['x'],'a.svg',{type:'image/svg+xml'}),new File([],'empty',{type:'image/png'}),{size:26214401,type:'video/mp4'} as File]) {
    choose(file);
    expect(screen.getByRole('alert')).toBeVisible();
  }
  expect(URL.createObjectURL).not.toHaveBeenCalled();
});
it('previews MP4 at the size limit and blocks duplicate submissions on upload failure', async () => {
  api.upload.mockResolvedValueOnce({error:{}});
  const { container } = render(<PublishingStudio />);
  const file = new File(['video'], 'clip.mp4', {type:'video/mp4'});
  Object.defineProperty(file, 'size', {value:26214400});
  choose(file);
  const preview = screen.getByLabelText('Media preview');
  expect(preview).toHaveAttribute('controls');
  fireEvent.loadedMetadata(preview);
  fireEvent.change(screen.getByRole('textbox'), {target:{value:'Clip'}});
  submit();
  fireEvent.submit(container.querySelector('form')!);
  expect(await screen.findByRole('alert')).toHaveTextContent(/Upload failed/);
  expect(api.upload).toHaveBeenCalledTimes(1);
  expect(api.insert).not.toHaveBeenCalled();
});
it('blocks demo submissions', () => {
  api.demo = true;
  render(<PublishingStudio />);
  expect(screen.getByRole('button',{name:/Publish post/})).toBeDisabled();
});
it('checks the current account before upload', async () => {
  api.getUser.mockResolvedValueOnce({data:{user:null}});
  render(<PublishingStudio />);
  prepare(); submit();
  await screen.findByRole('alert');
  expect(api.upload).not.toHaveBeenCalled();
});
