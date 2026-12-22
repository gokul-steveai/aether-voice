import type {
  ApiErrorEnvelope,
  ChatHistoryMessageDTO,
  ChatResponse,
  ChatSessionSummary,
  ChatStreamCallbacks,
  ChatStreamDoneEvent,
  Principal,
  RAGDeleteResponse,
  RAGDocumentInfo,
  RAGSearchResult,
  TokenResponse,
  UploadResponse,
} from '../types/api';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const DEFAULT_TIMEOUT_MS = 30_000;
const LONG_TIMEOUT_MS = 60_000;

export class ApiClient {
  private baseUrl: string;
  private getToken: () => string | null;
  private onUnauthorized?: () => void;

  constructor(
    baseUrl = '',
    getToken: () => string | null = () => null,
    onUnauthorized?: () => void
  ) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.getToken = getToken;
    this.onUnauthorized = onUnauthorized;
  }

  setBaseUrl(baseUrl: string): void {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  private buildHeaders(init: RequestInit): Headers {
    const headers = new Headers(init.headers);
    const token = this.getToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return headers;
  }

  private async toApiError(res: Response): Promise<ApiError> {
    if (res.status === 401) {
      this.onUnauthorized?.();
    }
    let message = `Request failed (${res.status})`;
    let code = 'HTTP_ERROR';
    try {
      const body = (await res.json()) as ApiErrorEnvelope;
      if (body.error) {
        message = body.error.message;
        code = body.error.code;
      } else if (body.detail) {
        message = body.detail;
      }
    } catch {
      // Ignore JSON parse errors on non-JSON error bodies
    }
    return new ApiError(message, res.status, code);
  }

  private createTimeoutSignal(
    externalSignal: AbortSignal | undefined,
    timeoutMs: number
  ): {
    signal: AbortSignal;
    didTimeout: () => boolean;
    cleanup: () => void;
  } {
    const controller = new AbortController();
    let timedOut = false;

    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        controller.abort();
      } else {
        externalSignal.addEventListener('abort', onExternalAbort, {
          once: true,
        });
      }
    }

    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    return {
      signal: controller.signal,
      didTimeout: () => timedOut,
      cleanup: () => {
        clearTimeout(timer);
        externalSignal?.removeEventListener('abort', onExternalAbort);
      },
    };
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    timeoutMs = DEFAULT_TIMEOUT_MS
  ): Promise<T> {
    const headers = this.buildHeaders(init);
    const { signal, didTimeout, cleanup } = this.createTimeoutSignal(
      init.signal ?? undefined,
      timeoutMs
    );

    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        headers,
        signal,
      });

      if (!res.ok) {
        throw await this.toApiError(res);
      }
      if (res.status === 204) {
        return undefined as T;
      }
      const text = await res.text();
      return (text ? JSON.parse(text) : undefined) as T;
    } catch (err) {
      if (didTimeout()) {
        throw new ApiError(
          'Request timed out. Please try again.',
          408,
          'TIMEOUT'
        );
      }
      throw err;
    } finally {
      cleanup();
    }
  }

  login(username: string, password: string): Promise<TokenResponse> {
    return this.request<TokenResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  }

  issueWidgetToken(siteKey: string): Promise<TokenResponse> {
    return this.request<TokenResponse>('/api/auth/widget-token', {
      method: 'POST',
      body: JSON.stringify({ site_key: siteKey }),
    });
  }

  getMe(): Promise<Principal> {
    return this.request<Principal>('/api/auth/me');
  }

  sendChat(
    message: string,
    sessionId?: string | null,
    signal?: AbortSignal
  ): Promise<ChatResponse> {
    return this.request<ChatResponse>(
      '/api/chat',
      {
        method: 'POST',
        body: JSON.stringify({ message, session_id: sessionId ?? null }),
        signal,
      },
      LONG_TIMEOUT_MS
    );
  }

  async streamChat(
    message: string,
    sessionId: string | null | undefined,
    callbacks: ChatStreamCallbacks,
    signal?: AbortSignal
  ): Promise<void> {
    const {
      signal: streamSignal,
      didTimeout,
      cleanup,
    } = this.createTimeoutSignal(signal, LONG_TIMEOUT_MS);

    const init: RequestInit = {
      method: 'POST',
      body: JSON.stringify({ message, session_id: sessionId ?? null }),
      signal: streamSignal,
    };

    try {
      const res = await fetch(`${this.baseUrl}/api/chat/stream`, {
        ...init,
        headers: this.buildHeaders(init),
      });
      if (!res.ok) {
        throw await this.toApiError(res);
      }
      if (!res.body) {
        throw new ApiError(
          'Streaming response body unavailable',
          502,
          'NO_BODY'
        );
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let receivedTerminal = false;

      const processFrame = (frame: string) => {
        let eventName = 'message';
        const dataLines: string[] = [];
        for (const line of frame.split('\n')) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trim());
          }
        }
        if (dataLines.length === 0) return;
        const payload = JSON.parse(dataLines.join('\n')) as Record<
          string,
          unknown
        >;
        if (eventName === 'token' && typeof payload.text === 'string') {
          callbacks.onToken(payload.text);
        } else if (
          eventName === 'tool_start' &&
          typeof payload.tool === 'string'
        ) {
          callbacks.onToolStart?.(payload.tool);
        } else if (
          eventName === 'tool_end' &&
          typeof payload.tool === 'string'
        ) {
          callbacks.onToolEnd?.(payload.tool);
        } else if (eventName === 'done') {
          receivedTerminal = true;
          callbacks.onDone(payload as unknown as ChatStreamDoneEvent);
        } else if (eventName === 'error') {
          receivedTerminal = true;
          throw new ApiError(
            typeof payload.message === 'string'
              ? payload.message
              : 'Streaming error',
            502,
            'STREAM_ERROR'
          );
        }
      };

      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder
            .decode(value, { stream: true })
            .replace(/\r\n/g, '\n');
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? '';
          for (const frame of frames) {
            if (frame.trim()) processFrame(frame);
          }
        }
        if (buffer.trim()) processFrame(buffer);
        if (!receivedTerminal) {
          throw new ApiError(
            'Stream ended unexpectedly before completion',
            502,
            'STREAM_INCOMPLETE'
          );
        }
      } finally {
        reader.releaseLock();
      }
    } catch (err) {
      if (didTimeout()) {
        throw new ApiError(
          'Request timed out. Please try again.',
          408,
          'TIMEOUT'
        );
      }
      throw err;
    } finally {
      cleanup();
    }
  }

  listSessions(signal?: AbortSignal): Promise<ChatSessionSummary[]> {
    return this.request<ChatSessionSummary[]>('/api/chat/sessions', { signal });
  }

  getSessionMessages(
    sessionId: string,
    signal?: AbortSignal
  ): Promise<ChatHistoryMessageDTO[]> {
    const encoded = encodeURIComponent(sessionId);
    return this.request<ChatHistoryMessageDTO[]>(
      `/api/chat/sessions/${encoded}/messages`,
      { signal }
    );
  }

  renameSession(sessionId: string, title: string): Promise<ChatSessionSummary> {
    const encoded = encodeURIComponent(sessionId);
    return this.request<ChatSessionSummary>(`/api/chat/sessions/${encoded}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    });
  }

  deleteSession(sessionId: string): Promise<void> {
    const encoded = encodeURIComponent(sessionId);
    return this.request<void>(`/api/chat/sessions/${encoded}`, {
      method: 'DELETE',
    });
  }

  uploadDocument(file: File): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return this.request<UploadResponse>(
      '/api/rag/upload',
      {
        method: 'POST',
        body: formData,
      },
      LONG_TIMEOUT_MS
    );
  }

  ingestUrl(url: string): Promise<UploadResponse> {
    return this.request<UploadResponse>(
      '/api/rag/ingest-url',
      {
        method: 'POST',
        body: JSON.stringify({ url }),
      },
      LONG_TIMEOUT_MS
    );
  }

  searchRag(
    query: string,
    k = 4,
    signal?: AbortSignal
  ): Promise<RAGSearchResult[]> {
    const params = new URLSearchParams({ query, k: String(k) });
    return this.request<RAGSearchResult[]>(
      `/api/rag/search?${params.toString()}`,
      { signal }
    );
  }

  listRagDocuments(signal?: AbortSignal): Promise<RAGDocumentInfo[]> {
    return this.request<RAGDocumentInfo[]>('/api/rag/documents', { signal });
  }

  deleteRagDocument(source: string): Promise<RAGDeleteResponse> {
    const params = new URLSearchParams({ source });
    return this.request<RAGDeleteResponse>(
      `/api/rag/documents?${params.toString()}`,
      { method: 'DELETE' }
    );
  }
}
