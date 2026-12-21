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

    vi.spyOn(
      useAuthStore.getState().apiClient,
      'getSessionMessages'
    ).mockImplementation(getSessionMessages);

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

  it('records lastFailedPrompt on error and retries cleanly', async () => {
    const streamChat = vi
      .spyOn(useAuthStore.getState().apiClient, 'streamChat')
      .mockRejectedValueOnce(new Error('Network down'))
      .mockImplementationOnce(async (_msg, _sid, callbacks) => {
        callbacks.onToolStart?.('rag_search_tool');
        callbacks.onToken('Recovered ');
        callbacks.onToken('reply');
        callbacks.onToolEnd?.('rag_search_tool');
        callbacks.onDone({
          session_id: 'default',
          citations: [],
          timestamp: '2026-01-01T00:00:00Z',
        });
      });
    vi.spyOn(
      useAuthStore.getState().apiClient,
      'listSessions'
    ).mockResolvedValue([]);

    await useChatStore.getState().sendMessage('hello');
    expect(useChatStore.getState().error).toBe('Network down');
    expect(useChatStore.getState().lastFailedPrompt).toBe('hello');

    await useChatStore.getState().retryLastMessage();
    expect(streamChat).toHaveBeenCalledTimes(2);
    expect(useChatStore.getState().error).toBeNull();
    expect(useChatStore.getState().lastFailedPrompt).toBeNull();
    expect(
      useChatStore
        .getState()
        .messages.filter(m => m.role === 'user' && m.content === 'hello')
    ).toHaveLength(1);
    expect(
      useChatStore
        .getState()
        .messages.some(m => m.content === 'Recovered reply')
    ).toBe(true);
  });

  it('renames and deletes active session cleanly', async () => {
    useChatStore.setState({
      sessions: [
        { id: 1, title: 'old-title', created_at: '2026-01-01T00:00:00Z' },
      ],
      activeSessionId: 'old-title',
      messages: [
        {
          id: 'm1',
          role: 'user',
          content: 'hi',
          timestamp: '2026-01-01T00:00:00Z',
        },
      ],
    });

    vi.spyOn(
      useAuthStore.getState().apiClient,
      'renameSession'
    ).mockResolvedValue({
      id: 1,
      title: 'new-title',
      created_at: '2026-01-01T00:00:00Z',
    });
    vi.spyOn(
      useAuthStore.getState().apiClient,
      'deleteSession'
    ).mockResolvedValue(undefined);

    await useChatStore.getState().renameSession('old-title', 'new-title');
    expect(useChatStore.getState().activeSessionId).toBe('new-title');
    expect(useChatStore.getState().sessions[0]?.title).toBe('new-title');

    await useChatStore.getState().deleteSession('new-title');
    expect(useChatStore.getState().sessions).toEqual([]);
    expect(useChatStore.getState().activeSessionId).toBeNull();
    expect(useChatStore.getState().messages).toEqual([]);
  });
});
