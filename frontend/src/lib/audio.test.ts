import { describe, expect, it } from 'vitest';

import { blobToBase64, buildVoiceWsUrl } from '@/lib/audio';

describe('audio helpers', () => {
  it('builds WebSocket URLs for http, https, and relative origins', () => {
    expect(buildVoiceWsUrl('http://localhost:8000', null)).toBe(
      'ws://localhost:8000/api/ws/voice'
    );
    expect(buildVoiceWsUrl('https://api.example.com/', 'tok+1/2')).toBe(
      'wss://api.example.com/api/ws/voice?token=tok%2B1%2F2'
    );
  });

  it('encodes audio Blob to base64 payload without data URI prefix', async () => {
    const blob = new Blob(['hello'], { type: 'audio/wav' });
    const b64 = await blobToBase64(blob);
    expect(b64).toBe(btoa('hello'));
  });
});
