import { create } from 'zustand';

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
  const initialToken =
    typeof window !== 'undefined'
      ? localStorage.getItem(TOKEN_STORAGE_KEY)
      : null;

  return {
    token: initialToken,
    principal: null,
    isLoading: Boolean(initialToken),
    apiBaseUrl: '',
    persistToken: true,
    apiClient: new ApiClient('', () => get().token),

    configure: ({ apiBaseUrl = '', persistToken = true }) => {
      const client = new ApiClient(apiBaseUrl, () => get().token);
      const token = persistToken
        ? localStorage.getItem(TOKEN_STORAGE_KEY)
        : null;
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
        set({ principal: me, isLoading: false });
      } catch {
        if (persistToken) localStorage.removeItem(TOKEN_STORAGE_KEY);
        set({ token: null, principal: null, isLoading: false });
      }
    },

    login: async (username, password) => {
      const { apiClient, persistToken } = get();
      const res = await apiClient.login(username, password);
      if (persistToken)
        localStorage.setItem(TOKEN_STORAGE_KEY, res.access_token);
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
      if (get().persistToken) localStorage.removeItem(TOKEN_STORAGE_KEY);
      set({ token: null, principal: null });
    },

    hasRole: (...roles) => {
      const { principal } = get();
      return Boolean(principal && roles.includes(principal.role));
    },
  };
});
