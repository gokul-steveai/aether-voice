import type {
  ApiErrorEnvelope,
  ChatHistoryMessageDTO,
  ChatResponse,
  ChatSessionSummary,
  Principal,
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

export class ApiClient {
  private baseUrl: string;
  private getToken: () => string | null;

  constructor(baseUrl = '', getToken: () => string | null = () => null) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.getToken = getToken;
  }

  setBaseUrl(baseUrl: string): void {
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers = new Headers(init.headers);
    const token = this.getToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(`${this.baseUrl}${path}`, { ...init, headers });
    if (!res.ok) {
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
      throw new ApiError(message, res.status, code);
    }
    return (await res.json()) as T;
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

  sendChat(message: string, sessionId?: string | null): Promise<ChatResponse> {
    return this.request<ChatResponse>('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ message, session_id: sessionId ?? null }),
    });
  }

  listSessions(): Promise<ChatSessionSummary[]> {
    return this.request<ChatSessionSummary[]>('/api/chat/sessions');
  }

  getSessionMessages(sessionId: string): Promise<ChatHistoryMessageDTO[]> {
    const encoded = encodeURIComponent(sessionId);
    return this.request<ChatHistoryMessageDTO[]>(
      `/api/chat/sessions/${encoded}/messages`
    );
  }

  uploadDocument(file: File): Promise<UploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return this.request<UploadResponse>('/api/rag/upload', {
      method: 'POST',
      body: formData,
    });
  }

  ingestUrl(url: string): Promise<UploadResponse> {
    return this.request<UploadResponse>('/api/rag/ingest-url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    });
  }

  searchRag(query: string, k = 4): Promise<RAGSearchResult[]> {
    const params = new URLSearchParams({ query, k: String(k) });
    return this.request<RAGSearchResult[]>(
      `/api/rag/search?${params.toString()}`
    );
  }
}
