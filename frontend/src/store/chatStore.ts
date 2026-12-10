import { create } from 'zustand';

import type {
  ChatMessageItem,
  ChatSessionSummary,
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

interface ChatState {
  messages: ChatMessageItem[];
  sessions: ChatSessionSummary[];
  activeSessionId: string | null;
  isSending: boolean;
  isLoadingHistory: boolean;
  voiceState: VoiceState;
  audioLevel: number;
  autoSpeak: boolean;
  error: string | null;
  setVoiceState: (state: VoiceState) => void;
  setAudioLevel: (level: number) => void;
  setAutoSpeak: (enabled: boolean) => void;
  loadSessions: () => Promise<void>;
  selectSession: (sessionId: string | null) => Promise<void>;
  sendMessage: (text: string) => Promise<void>;
  speakMessage: (text: string) => Promise<void>;
  clearError: () => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  sessions: [],
  activeSessionId: null,
  isSending: false,
  isLoadingHistory: false,
  voiceState: 'idle',
  audioLevel: 0,
  autoSpeak: false,
  error: null,

  setVoiceState: voiceState => set({ voiceState }),
  setAudioLevel: audioLevel => set({ audioLevel }),
  setAutoSpeak: autoSpeak => {
    if (
      !autoSpeak &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      window.speechSynthesis.cancel();
    }
    set({ autoSpeak });
  },
  clearError: () => set({ error: null }),

  loadSessions: async () => {
    try {
      const list = await useAuthStore.getState().apiClient.listSessions();
      set({ sessions: list });
    } catch {
      // Non-fatal in guest/offline mode
    }
  },

  selectSession: async sessionId => {
    set({ activeSessionId: sessionId, error: null });
    if (!sessionId) {
      set({ messages: [] });
      return;
    }
    set({ isLoadingHistory: true });
    try {
      const rows = await useAuthStore
        .getState()
        .apiClient.getSessionMessages(sessionId);
      set({
        messages: rows.map(r => ({
          id: `db_${r.id}`,
          role: r.role,
          content: r.content,
          timestamp: r.created_at,
        })),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load session';
      set({ error: msg });
    } finally {
      set({ isLoadingHistory: false });
    }
  },

  sendMessage: async text => {
    const trimmed = text.trim();
    if (!trimmed || get().isSending) return;

    const userMsg: ChatMessageItem = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    set(state => ({
      messages: [...state.messages, userMsg],
      isSending: true,
      voiceState: 'thinking',
      error: null,
    }));

    try {
      const { activeSessionId, autoSpeak, loadSessions } = get();
      const res = await useAuthStore
        .getState()
        .apiClient.sendChat(trimmed, activeSessionId);
      const assistantMsg: ChatMessageItem = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: res.message,
        citations: res.citations,
        timestamp: res.timestamp,
      };
      set(state => ({
        activeSessionId: res.session_id,
        messages: [...state.messages, assistantMsg],
      }));
      void loadSessions();

      if (autoSpeak) {
        set({ voiceState: 'speaking' });
        await speakText(res.message);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to send message';
      set({ error: msg });
    } finally {
      set({ isSending: false, voiceState: 'idle' });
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
}));
