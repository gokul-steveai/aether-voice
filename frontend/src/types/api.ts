export type Role = 'guest' | 'user' | 'admin';

export interface Principal {
  id: string;
  role: Role;
  scope?: string | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  role: Role;
  expires_in: number;
}

export interface SourceCitation {
  source: string;
  url: string;
  title?: string | null;
}

export interface ChatResponse {
  message: string;
  session_id: string;
  citations: SourceCitation[];
  timestamp: string;
}

export interface ChatStreamDoneEvent {
  session_id: string;
  citations: SourceCitation[];
  timestamp: string;
}

export interface ChatStreamCallbacks {
  onToken: (text: string) => void;
  onToolStart?: (tool: string) => void;
  onToolEnd?: (tool: string) => void;
  onDone: (payload: ChatStreamDoneEvent) => void;
}

export interface ChatSessionSummary {
  id: number;
  title: string;
  created_at: string;
}

export interface ChatHistoryMessageDTO {
  id: number;
  session_id: number;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: SourceCitation[];
  timestamp: string;
}

export interface UploadResponse {
  filename: string;
  status: string;
  chunks: number;
}

export interface RAGSearchResult {
  content: string;
  metadata: Record<string, unknown>;
}

export interface RAGDocumentInfo {
  source: string;
  file_type: string;
  url?: string | null;
  chunks: number;
}

export interface RAGDeleteResponse {
  source: string;
  deleted_chunks: number;
}

export interface ApiErrorEnvelope {
  error?: {
    code: string;
    message: string;
    request_id?: string;
  };
  detail?: string;
}

export type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking';
export type ThemeMode = 'dark' | 'light';
