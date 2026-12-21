export function buildVoiceWsUrl(
  apiBaseUrl: string,
  token: string | null
): string {
  const base = apiBaseUrl.trim().replace(/\/$/, '');
  let wsBase: string;
  if (base.startsWith('https://')) {
    wsBase = `wss://${base.slice('https://'.length)}`;
  } else if (base.startsWith('http://')) {
    wsBase = `ws://${base.slice('http://'.length)}`;
  } else if (typeof window !== 'undefined') {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    wsBase = `${proto}//${window.location.host}`;
  } else {
    wsBase = 'ws://localhost:8000';
  }
  const query = token ? `?token=${encodeURIComponent(token)}` : '';
  return `${wsBase}/api/ws/voice${query}`;
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () =>
      reject(reader.error ?? new Error('Failed to encode audio chunk'));
    reader.readAsDataURL(blob);
  });
}

export function playBase64Wav(
  base64: string,
  onEnded?: () => void
): { stop: () => void } {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: 'audio/wav' });
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);

  const cleanup = () => {
    URL.revokeObjectURL(url);
    onEnded?.();
  };
  audio.addEventListener('ended', cleanup, { once: true });
  audio.addEventListener('error', cleanup, { once: true });
  void audio.play().catch(cleanup);

  return {
    stop: () => {
      audio.pause();
      audio.src = '';
      URL.revokeObjectURL(url);
    },
  };
}
