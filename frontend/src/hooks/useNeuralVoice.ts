import { useCallback, useEffect, useRef, useState } from 'react';

import { blobToBase64, buildVoiceWsUrl, playBase64Wav } from '@/lib/audio';
import { useAuthStore } from '@/store/authStore';
import type { SourceCitation, VoiceState } from '@/types/api';

interface UseNeuralVoiceOptions {
  enabled: boolean;
  onStateChange: (state: VoiceState) => void;
  onAudioLevel: (level: number) => void;
  onTranscript: (text: string) => void;
  onExchange: (
    userText: string,
    assistantText: string,
    citations: SourceCitation[]
  ) => void;
}

type WsVoiceMessage =
  | { type: 'status'; state: VoiceState }
  | { type: 'transcript'; text: string }
  | { type: 'response_chunk'; text: string; citations?: SourceCitation[] }
  | { type: 'audio_chunk'; data: string }
  | { type: 'error'; message: string };

export function useNeuralVoice({
  enabled,
  onStateChange,
  onAudioLevel,
  onTranscript,
  onExchange,
}: UseNeuralVoiceOptions) {
  const apiBaseUrl = useAuthStore(s => s.apiBaseUrl);
  const token = useAuthStore(s => s.token);

  const [isConnected, setIsConnected] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const playbackRef = useRef<{ stop: () => void } | null>(null);
  const pendingEncodesRef = useRef<Set<Promise<void>>>(new Set());
  const isListeningRef = useRef(false);
  const lastTranscriptRef = useRef('');

  const stopPlayback = useCallback(() => {
    playbackRef.current?.stop();
    playbackRef.current = null;
  }, []);

  const stopCapture = useCallback(
    (sendEndStream: boolean) => {
      cancelAnimationFrame(rafRef.current);
      onAudioLevel(0);
      isListeningRef.current = false;

      const recorder = recorderRef.current;
      recorderRef.current = null;
      if (recorder && recorder.state !== 'inactive') {
        if (sendEndStream) {
          const targetWs = wsRef.current;
          recorder.addEventListener(
            'stop',
            () => {
              void Promise.all(Array.from(pendingEncodesRef.current)).then(
                () => {
                  if (
                    targetWs &&
                    wsRef.current === targetWs &&
                    targetWs.readyState === WebSocket.OPEN
                  ) {
                    targetWs.send(JSON.stringify({ type: 'end_stream' }));
                  }
                }
              );
            },
            { once: true }
          );
        }
        recorder.stop();
      }

      streamRef.current?.getTracks().forEach(t => t.stop());
      streamRef.current = null;

      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
      }

      setIsListening(false);
      if (!sendEndStream) {
        onStateChange('idle');
      }
    },
    [onAudioLevel, onStateChange]
  );

  const stop = useCallback(() => stopCapture(false), [stopCapture]);

  useEffect(() => {
    if (!enabled) return;

    const ws = new WebSocket(buildVoiceWsUrl(apiBaseUrl, token));
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      setVoiceError(null);
    };

    ws.onmessage = ev => {
      try {
        const msg = JSON.parse(String(ev.data)) as WsVoiceMessage;
        switch (msg.type) {
          case 'status':
            onStateChange(msg.state);
            break;
          case 'transcript':
            lastTranscriptRef.current = msg.text;
            onTranscript(msg.text);
            break;
          case 'response_chunk':
            onExchange(
              lastTranscriptRef.current || 'Voice message',
              msg.text,
              msg.citations ?? []
            );
            break;
          case 'audio_chunk':
            if (isListeningRef.current) return;
            stopPlayback();
            playbackRef.current = playBase64Wav(msg.data, () => {
              playbackRef.current = null;
            });
            break;
          case 'error':
            setVoiceError(msg.message);
            break;
        }
      } catch {
        // Ignore malformed WebSocket frames
      }
    };

    ws.onerror = () => {
      setVoiceError('Unable to connect to neural voice WebSocket.');
    };

    ws.onclose = () => {
      stopCapture(false);
      setIsConnected(false);
    };

    return () => {
      stopCapture(false);
      stopPlayback();
      ws.close();
      wsRef.current = null;
      setIsConnected(false);
    };
  }, [
    apiBaseUrl,
    enabled,
    onExchange,
    onStateChange,
    onTranscript,
    stopCapture,
    stopPlayback,
    token,
  ]);

  const startListening = useCallback(async () => {
    setVoiceError(null);
    stopPlayback();

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Microphone access is not supported in this browser.');
      return;
    }
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      setVoiceError('Voice connection is not ready yet.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const audioCtx = new AudioContext();
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const freqData = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(freqData);
        let sum = 0;
        for (let i = 0; i < freqData.length; i += 1) {
          sum += freqData[i] ?? 0;
        }
        onAudioLevel(Math.min(1, (sum / freqData.length / 255) * 2.5));
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);

      const targetWs = wsRef.current;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = ev => {
        if (
          ev.data.size > 0 &&
          targetWs &&
          wsRef.current === targetWs &&
          targetWs.readyState === WebSocket.OPEN
        ) {
          const encodeTask = blobToBase64(ev.data)
            .then(encoded => {
              if (
                wsRef.current === targetWs &&
                targetWs.readyState === WebSocket.OPEN
              ) {
                targetWs.send(
                  JSON.stringify({ type: 'audio_chunk', data: encoded })
                );
              }
            })
            .finally(() => {
              pendingEncodesRef.current.delete(encodeTask);
            });
          pendingEncodesRef.current.add(encodeTask);
        }
      };
      recorder.start(250);
      isListeningRef.current = true;
      setIsListening(true);
      onStateChange('listening');
    } catch (err) {
      stopCapture(false);
      setVoiceError(
        err instanceof Error ? err.message : 'Could not start microphone.'
      );
    }
  }, [onAudioLevel, onStateChange, stopCapture, stopPlayback]);

  const toggle = useCallback(() => {
    if (isListening) {
      stopCapture(true);
    } else {
      void startListening();
    }
  }, [isListening, startListening, stopCapture]);

  return {
    isConnected,
    isListening,
    voiceError,
    clearVoiceError: () => setVoiceError(null),
    toggle,
    stop,
  };
}
