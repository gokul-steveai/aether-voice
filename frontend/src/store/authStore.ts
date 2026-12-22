import { create } from 'zustand';

import { readStorage, removeStorage, writeStorage } from '../lib/storage';
import { ApiClient } from '../services/apiClient';
import type { Principal, Role } from '../types/api';

const TOKEN_STORAGE_KEY = 'voice_agent_auth_token';

interface AuthState {
  token: string | null;
  principal: Principal | null;
  isLoading: boolean;
  apiBaseUrl: string;
  persistToken: boolean;
  apiClient: ApiClient;
  configure: (opts: { apiBaseUrl?: string; persistToken?: boolean }) => void;
  hydrate: () => Promise<void>;
  login: (username: string, password: string) => Promise<void>;
  initWidgetSession: (siteKey: string) => Promise<void>;
  logout: () => void;
  hasRole: (...roles: Role[]) => boolean;
}

export const useAuthStore = create<AuthState>((set, get) => {
  const initialToken = readStorage(TOKEN_STORAGE_KEY);

  return {
    token: initialToken,
    principal: null,
    isLoading: Boolean(initialToken),
    apiBaseUrl: '',
    persistToken: true,
    apiClient: new ApiClient(
      '',
      () => get().token,
      () => get().logout()
    ),

    configure: ({ apiBaseUrl = '', persistToken = true }) => {
      const client = new ApiClient(
        apiBaseUrl,
        () => get().token,
        () => get().logout()
      );
      const token = persistToken ? readStorage(TOKEN_STORAGE_KEY) : null;
      set({
        apiBaseUrl,
        persistToken,
        apiClient: client,
        token,
        principal: null,
        isLoading: Boolean(token),
      });
    },

    hydrate: async () => {
      const { token, apiClient, persistToken } = get();
      if (!token) {
        set({ principal: null, isLoading: false });
        return;
      }
      set({ isLoading: true });
      try {
        const me = await apiClient.getMe();
        if (get().token !== token) return;
        set({ principal: me, isLoading: false });
      } catch {
        if (get().token !== token) return;
        if (persistToken) removeStorage(TOKEN_STORAGE_KEY);
        set({ token: null, principal: null, isLoading: false });
      }
    },

    login: async (username, password) => {
      const { apiClient, persistToken } = get();
      const res = await apiClient.login(username, password);
      if (persistToken) writeStorage(TOKEN_STORAGE_KEY, res.access_token);
      set({
        token: res.access_token,
        principal: { id: username, role: res.role },
      });
    },

    initWidgetSession: async siteKey => {
      const { apiClient } = get();
      const res = await apiClient.issueWidgetToken(siteKey);
      set({
        token: res.access_token,
        principal: { id: 'widget_guest', role: res.role },
      });
    },

    logout: () => {
      if (get().persistToken) removeStorage(TOKEN_STORAGE_KEY);
      set({ token: null, principal: null });
    },

    hasRole: (...roles) => {
      const { principal } = get();
      return Boolean(principal && roles.includes(principal.role));
    },
  };
});
