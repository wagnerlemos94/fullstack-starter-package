import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { signOut } from 'next-auth/react';
import { apiGet, apiPost, apiPut, apiDelete, apiPostLogin, apiUpload, apiBlob } from './api';
vi.mock('next-auth/react', () => ({ signOut: vi.fn() }));
beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('usa o cookie de mesma origem e preserva o sinal sem enviar Bearer', async () => {
  const fetch = vi.fn().mockImplementation(async () => new Response('{}'));
  vi.stubGlobal('fetch', fetch);
  await apiGet('/usuario');
  const [url, init] = fetch.mock.calls[0];
  expect(url).toBe('/api/backend/usuario');
  expect(init.signal).toBeInstanceOf(AbortSignal);
  expect(new Headers(init.headers).has('Authorization')).toBe(false);
});

it('cancela antes do fetch e mantém o contrato de erro', async () => {
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const controller = new AbortController();
  controller.abort();
  const result = await apiGet('/usuario', true, { signal: controller.signal });
  expect(result).toMatchObject({ success: false, status: 0, message: 'Solicitação cancelada.' });
  expect(fetch).not.toHaveBeenCalled();
});
it('upload e download recebem sinais e preservam erros de timeout', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('timeout', 'TimeoutError')));
  expect(await apiUpload('/imagem', new FormData())).toMatchObject({
    success: false,
    message: 'A solicitação demorou demais. Tente novamente.',
  });
  expect(await apiBlob('/imagem/id')).toMatchObject({
    success: false,
    message: 'A solicitação demorou demais. Tente novamente.',
  });
  expect(signOut).not.toHaveBeenCalled();
});

it('chamadas públicas usam sinais sem enviar Bearer', async () => {
  const fetch = vi.fn().mockImplementation(async () => new Response('{}'));
  vi.stubGlobal('fetch', fetch);
  await apiGet('/publico', false);
  await apiPost('/publico', { nome: 'Ana' }, false);
  expect(signOut).not.toHaveBeenCalled();
  for (const [, init] of fetch.mock.calls) {
    expect(new Headers(init.headers).has('Authorization')).toBe(false);
    expect(init.signal).toBeInstanceOf(AbortSignal);
  }
});

it('upload deixa o browser definir multipart e download retorna os bytes', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response('{"id":"arquivo"}'))
    .mockResolvedValueOnce(new Response('conteudo', { headers: { 'Content-Type': 'text/plain' } }));
  vi.stubGlobal('fetch', fetch);
  const form = new FormData();
  form.append('arquivo', new Blob(['conteudo']), 'arquivo.txt');
  expect(await apiUpload('/arquivos', form)).toEqual({ success: true, data: { id: 'arquivo' } });
  const upload = fetch.mock.calls[0][1];
  expect(upload.body).toBe(form);
  expect(upload.headers.get('Content-Type')).toBeNull();
  expect(upload.headers.get('Authorization')).toBeNull();
  const download = await apiBlob('/arquivos/id');
  expect(download.success).toBe(true);
  if (download.success) expect(await download.data.text()).toBe('conteudo');
});

it('preserva status, errorId e erros por campo da API', async () => {
  const body = {
    status: 400, error: 'BAD_REQUEST', message: 'Dados inválidos.', errorId: 'erro-123',
    errors: [{ field: 'nome', message: 'Nome é obrigatório.' }],
  };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 400 })));
  expect(await apiPost('/usuario', {})).toEqual({
    success: false, status: 400, message: 'Nome é obrigatório.', errors: body.errors, body,
  });
});

it('usa a rota local por padrão e permite URL de servidor e headers opcionais no login', async () => {
  const fetchMock = vi.fn().mockImplementation(async () => new Response('{}'));
  vi.stubGlobal('fetch', fetchMock);
  await apiGet('usuario');
  expect(fetchMock.mock.calls[0][0]).toBe('/api/backend/usuario');
  await apiPostLogin('auth/login', { cpf: 'cpf' }, { baseUrl: 'http://interno/api', headers: { 'X-Trace': '123' } });
  expect(fetchMock.mock.calls[1][0]).toBe('http://interno/api/auth/login');
  expect(fetchMock.mock.calls[1][1].headers['X-Trace']).toBe('123');
});

it('permite PUT e DELETE públicos', async () => {
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => new Response(null, { status: 204 })));
  expect(await apiPut('/publico', {}, { authenticated: false })).toEqual({ success: true, data: undefined });
  expect(await apiDelete('/publico', { authenticated: false })).toEqual({ success: true, data: undefined });
  expect(signOut).not.toHaveBeenCalled();
});

it('mostra o código de diagnóstico em falhas internas sem alterar o corpo original', async () => {
  const body = { status: 500, error: 'INTERNAL_SERVER_ERROR', message: 'Erro interno.', errorId: 'erro-123', errors: [] };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 500 })));
  expect(await apiGet('/usuario')).toEqual({ success: false, status: 500,
    message: 'Erro interno. Código do erro: erro-123', errors: [], body });
});
