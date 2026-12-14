import { afterEach, describe, expect, it, vi } from 'vitest';

import { ApiClient, ApiError } from '@/services/apiClient';

describe('ApiClient', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('attaches Authorization header when token is present', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const client = new ApiClient('http://localhost:8000', () => 'jwt-123');
    await client.listSessions();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('http://localhost:8000/api/chat/sessions');
    const headers = init?.headers as Headers;
    expect(headers.get('Authorization')).toBe('Bearer jwt-123');
  });

  it('parses structured error envelopes and invokes onUnauthorized on 401', async () => {
    const onUnauthorized = vi.fn();
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: 'UNAUTHORIZED', message: 'Token expired' },
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const client = new ApiClient('', () => 'bad-token', onUnauthorized);
    await expect(client.getMe()).rejects.toMatchObject({
      name: 'ApiError',
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Token expired',
    });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('encodes query parameters when deleting a RAG document', async () => {
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        new Response(
          JSON.stringify({ source: 'https://a.com?x=1', deleted_chunks: 3 }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const client = new ApiClient('', () => 'admin-jwt');
    const res = await client.deleteRagDocument('https://a.com?x=1');
    expect(res.deleted_chunks).toBe(3);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/rag/documents?source=https%3A%2F%2Fa.com%3Fx%3D1');
    expect(init?.method).toBe('DELETE');
  });

  it('throws ApiError 408 on request timeout', async () => {
    vi.useFakeTimers();
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new DOMException('Aborted', 'AbortError'));
          });
        })
    );

    const client = new ApiClient();
    const promise = client.listSessions();
    const assertion = expect(promise).rejects.toBeInstanceOf(ApiError);
    await vi.advanceTimersByTimeAsync(30_005);
    await assertion;
    vi.useRealTimers();
  });
});
