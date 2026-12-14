import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useAuthStore } from '@/store/authStore';
import { useChatStore } from '@/store/chatStore';

describe('useChatStore', () => {
  beforeEach(() => {
    useChatStore.getState().resetChat();
  });

  it('aborts stale session history requests when switching sessions rapidly', async () => {
    let abortCount = 0;
    const getSessionMessages = vi.fn(
      (sessionId: string, signal?: AbortSignal) =>
        new Promise<
          {
            id: number;
            session_id: number;
            role: 'user' | 'assistant';
            content: string;
            created_at: string;
          }[]
        >((resolve, reject) => {
          if (sessionId === 'first') {
            signal?.addEventListener('abort', () => {
              abortCount += 1;
              reject(new DOMException('Aborted', 'AbortError'));
            });
          } else {
            resolve([
              {
                id: 1,
                session_id: 2,
                role: 'user',
                content: 'from second',
                created_at: '2026-01-01T00:00:00Z',
              },
            ]);
          }
        })
    );

    useAuthStore.setState({
      apiClient: {
        getSessionMessages,
      } as unknown as ReturnType<typeof useAuthStore.getState>['apiClient'],
    });

    const p1 = useChatStore.getState().selectSession('first');
    const p2 = useChatStore.getState().selectSession('second');
    await Promise.all([p1, p2]);

    expect(abortCount).toBe(1);
    expect(useChatStore.getState().activeSessionId).toBe('second');
    expect(useChatStore.getState().messages.map(m => m.content)).toEqual([
      'from second',
    ]);
    expect(useChatStore.getState().error).toBeNull();
  });

  it('persists autoSpeak preference in localStorage', () => {
    useChatStore.getState().setAutoSpeak(true);
    expect(localStorage.getItem('voice_agent_auto_speak')).toBe('true');
    useChatStore.getState().setAutoSpeak(false);
    expect(localStorage.getItem('voice_agent_auto_speak')).toBe('false');
  });
});
