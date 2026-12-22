import { create } from 'zustand';

import { getErrorMessage } from '../lib/errors';
import { readStorage, writeStorage } from '../lib/storage';
import type {
  ChatMessageItem,
  ChatSessionSummary,
  SourceCitation,
  VoiceState,
} from '../types/api';
import { useAuthStore } from './authStore';

function speakText(text: string): Promise<void> {
  return new Promise(resolve => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    window.speechSynthesis.cancel();
    const clean = text
      .replace(/https?:\/\/\S+/g, 'source link')
      .replace(/[`*_#]/g, '');
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.rate = 1.03;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

const AUTO_SPEAK_STORAGE_KEY = 'voice_agent_auto_speak';

function readStoredAutoSpeak(): boolean {
  return readStorage(AUTO_SPEAK_STORAGE_KEY) === 'true';
}

let historyAbortController: AbortController | null = null;
let chatAbortController: AbortController | null = null;

interface ChatState {
  messages: ChatMessageItem[];
  sessions: ChatSessionSummary[];
  activeSessionId: string | null;
  isSending: boolean;
  isLoadingHistory: boolean;
  activeTool: string | null;
  voiceState: VoiceState;
  audioLevel: number;
  autoSpeak: boolean;
  error: string | null;
  lastFailedPrompt: string | null;
  lastFailedMessageId: string | null;
  lastFailedAssistantId: string | null;
  setVoiceState: (state: VoiceState) => void;
  setAudioLevel: (level: number) => void;
  setAutoSpeak: (enabled: boolean) => void;
  loadSessions: () => Promise<void>;
  selectSession: (sessionId: string | null) => Promise<void>;
  renameSession: (sessionId: string, title: string) => Promise<void>;
  deleteSession: (sessionId: string) => Promise<void>;
  appendVoiceExchange: (
    userText: string,
    assistantText: string,
    citations?: SourceCitation[]
  ) => void;
  sendMessage: (text: string) => Promise<void>;
  stopGenerating: () => void;
  retryLastMessage: () => Promise<void>;
  speakMessage: (text: string) => Promise<void>;
  resetChat: () => void;
  clearError: () => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  sessions: [],
  activeSessionId: null,
  isSending: false,
  isLoadingHistory: false,
  activeTool: null,
  voiceState: 'idle',
  audioLevel: 0,
  autoSpeak: readStoredAutoSpeak(),
  error: null,
  lastFailedPrompt: null,
  lastFailedMessageId: null,
  lastFailedAssistantId: null,

  setVoiceState: voiceState => set({ voiceState }),
  setAudioLevel: audioLevel => set({ audioLevel }),
  setAutoSpeak: autoSpeak => {
    writeStorage(AUTO_SPEAK_STORAGE_KEY, String(autoSpeak));
    if (
      !autoSpeak &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      window.speechSynthesis.cancel();
    }
    set({ autoSpeak });
  },
  resetChat: () => {
    historyAbortController?.abort();
    historyAbortController = null;
    chatAbortController?.abort();
    chatAbortController = null;
    set({
      messages: [],
      sessions: [],
      activeSessionId: null,
      isSending: false,
      isLoadingHistory: false,
      activeTool: null,
      voiceState: 'idle',
      error: null,
      lastFailedPrompt: null,
      lastFailedMessageId: null,
      lastFailedAssistantId: null,
    });
  },
  clearError: () =>
    set({
      error: null,
      lastFailedPrompt: null,
      lastFailedMessageId: null,
      lastFailedAssistantId: null,
    }),
  stopGenerating: () => {
    chatAbortController?.abort();
    chatAbortController = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    set({ isSending: false, activeTool: null, voiceState: 'idle' });
  },
  retryLastMessage: async () => {
    const {
      lastFailedPrompt,
      lastFailedMessageId,
      lastFailedAssistantId,
      isSending,
    } = get();
    if (!lastFailedPrompt || isSending) return;
    set(state => ({
      messages: state.messages.filter(
        m => m.id !== lastFailedMessageId && m.id !== lastFailedAssistantId
      ),
      error: null,
      lastFailedPrompt: null,
      lastFailedMessageId: null,
      lastFailedAssistantId: null,
    }));
    await get().sendMessage(lastFailedPrompt);
  },

  loadSessions: async () => {
    try {
      const list = await useAuthStore.getState().apiClient.listSessions();
      set({ sessions: list });
    } catch {
      // Non-fatal in guest/offline mode
    }
  },

  selectSession: async sessionId => {
    historyAbortController?.abort();
    historyAbortController = null;

    set({ activeSessionId: sessionId, error: null });
    if (!sessionId) {
      set({ messages: [], isLoadingHistory: false });
      return;
    }

    const controller = new AbortController();
    historyAbortController = controller;
    set({ isLoadingHistory: true });
    try {
      const rows = await useAuthStore
        .getState()
        .apiClient.getSessionMessages(sessionId, controller.signal);
      if (historyAbortController !== controller) return;
      set({
        messages: rows.map(r => ({
          id: `db_${r.id}`,
          role: r.role,
          content: r.content,
          timestamp: r.created_at,
        })),
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      set({ error: getErrorMessage(err, 'Failed to load session') });
    } finally {
      if (historyAbortController === controller) {
        historyAbortController = null;
        set({ isLoadingHistory: false });
      }
    }
  },

  renameSession: async (sessionId, title) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    try {
      const updated = await useAuthStore
        .getState()
        .apiClient.renameSession(sessionId, trimmed);
      set(state => ({
        sessions: state.sessions.map(s =>
          s.id === updated.id || s.title === sessionId ? updated : s
        ),
        activeSessionId:
          state.activeSessionId === sessionId ||
          state.activeSessionId === String(updated.id)
            ? String(updated.id)
            : state.activeSessionId,
      }));
    } catch (err) {
      set({ error: getErrorMessage(err, 'Failed to rename session') });
    }
  },

  deleteSession: async sessionId => {
    try {
      await useAuthStore.getState().apiClient.deleteSession(sessionId);
      set(state => {
        const remaining = state.sessions.filter(
          s => s.title !== sessionId && String(s.id) !== sessionId
        );
        const deletedActive =
          state.activeSessionId === sessionId ||
          state.sessions.some(
            s =>
              (s.title === sessionId || String(s.id) === sessionId) &&
              (state.activeSessionId === s.title ||
                state.activeSessionId === String(s.id))
          );
        return {
          sessions: remaining,
          activeSessionId: deletedActive ? null : state.activeSessionId,
          messages: deletedActive ? [] : state.messages,
        };
      });
    } catch (err) {
      set({ error: getErrorMessage(err, 'Failed to delete session') });
    }
  },

  sendMessage: async text => {
    const trimmed = text.trim();
    if (!trimmed || get().isSending) return;

    const now = Date.now();
    const userMsgId = `u_${now}`;
    const userMsg: ChatMessageItem = {
      id: userMsgId,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };
    const assistantId = `a_${now}`;
    const placeholderMsg: ChatMessageItem = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: new Date().toISOString(),
    };

    set(state => ({
      messages: [...state.messages, userMsg, placeholderMsg],
      isSending: true,
      activeTool: null,
      voiceState: 'thinking',
      error: null,
      lastFailedPrompt: null,
      lastFailedMessageId: null,
      lastFailedAssistantId: null,
    }));

    chatAbortController?.abort();
    const controller = new AbortController();
    chatAbortController = controller;
    let streamedText = '';

    try {
      const { activeSessionId, autoSpeak, loadSessions } = get();
      await useAuthStore.getState().apiClient.streamChat(
        trimmed,
        activeSessionId,
        {
          onToken: text => {
            streamedText += text;
            set(state => ({
              messages: state.messages.map(m =>
                m.id === assistantId ? { ...m, content: m.content + text } : m
              ),
            }));
          },
          onToolStart: tool => set({ activeTool: tool }),
          onToolEnd: () => set({ activeTool: null }),
          onDone: payload => {
            set(state => ({
              activeSessionId: payload.session_id,
              activeTool: null,
              messages: state.messages.map(m =>
                m.id === assistantId
                  ? {
                      ...m,
                      citations: payload.citations,
                      timestamp: payload.timestamp,
                    }
                  : m
              ),
            }));
            void loadSessions();
          },
        },
        controller.signal
      );
      if (chatAbortController !== controller) return;

      if (autoSpeak && streamedText) {
        set({ voiceState: 'speaking' });
        await speakText(streamedText);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (!streamedText) {
          set(state => ({
            messages: state.messages.filter(m => m.id !== assistantId),
          }));
        }
        return;
      }
      set(state => ({
        messages: streamedText
          ? state.messages
          : state.messages.filter(m => m.id !== assistantId),
        error: getErrorMessage(err, 'Failed to send message'),
        lastFailedPrompt: trimmed,
        lastFailedMessageId: userMsgId,
        lastFailedAssistantId: streamedText ? assistantId : null,
      }));
    } finally {
      if (chatAbortController === controller) {
        chatAbortController = null;
        set({ isSending: false, activeTool: null, voiceState: 'idle' });
      }
    }
  },

  speakMessage: async text => {
    set({ voiceState: 'speaking' });
    try {
      await speakText(text);
    } finally {
      set({ voiceState: 'idle' });
    }
  },

  appendVoiceExchange: (userText, assistantText, citations = []) => {
    const now = Date.now();
    const ts = new Date().toISOString();
    set(state => ({
      messages: [
        ...state.messages,
        { id: `vu_${now}`, role: 'user', content: userText, timestamp: ts },
        {
          id: `va_${now}`,
          role: 'assistant',
          content: assistantText,
          citations,
          timestamp: ts,
        },
      ],
    }));
  },
}));
