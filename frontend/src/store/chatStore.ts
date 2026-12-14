import { create } from 'zustand';

import { getErrorMessage } from '../lib/errors';
import { readStorage, writeStorage } from '../lib/storage';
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

const AUTO_SPEAK_STORAGE_KEY = 'voice_agent_auto_speak';

function readStoredAutoSpeak(): boolean {
  return readStorage(AUTO_SPEAK_STORAGE_KEY) === 'true';
}

let historyAbortController: AbortController | null = null;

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
  resetChat: () => void;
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
  autoSpeak: readStoredAutoSpeak(),
  error: null,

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
    set({
      messages: [],
      sessions: [],
      activeSessionId: null,
      isLoadingHistory: false,
      error: null,
    });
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
      set({ error: getErrorMessage(err, 'Failed to send message') });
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
