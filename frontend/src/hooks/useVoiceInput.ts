import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface UseVoiceInputOptions {
  onTranscript: (text: string) => void;
  onAudioLevel: (level: number) => void;
  onStateChange: (listening: boolean) => void;
}

export function useVoiceInput({
  onTranscript,
  onAudioLevel,
  onStateChange,
}: UseVoiceInputOptions) {
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const stop = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    onAudioLevel(0);
    recognitionRef.current?.stop();
    recognitionRef.current = null;

    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;

    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setIsListening(false);
    onStateChange(false);
  }, [onAudioLevel, onStateChange]);

  useEffect(() => stop, [stop]);

  const start = useCallback(async () => {
    setVoiceError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Microphone access is not supported in this browser.');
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

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          sum += data[i] ?? 0;
        }
        const avg = sum / data.length / 255;
        onAudioLevel(Math.min(1, avg * 2.5));
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);

      const win = window as unknown as {
        SpeechRecognition?: SpeechRecognitionCtor;
        webkitSpeechRecognition?: SpeechRecognitionCtor;
      };
      const Ctor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
      if (Ctor) {
        const rec = new Ctor();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = 'en-US';
        rec.onresult = ev => {
          let combined = '';
          for (let i = 0; i < ev.results.length; i += 1) {
            combined += ev.results[i]?.[0]?.transcript ?? '';
          }
          onTranscript(combined.trim());
        };
        rec.onerror = ev => {
          if (ev.error && ev.error !== 'no-speech' && ev.error !== 'aborted') {
            setVoiceError(`Voice recognition error: ${ev.error}`);
          }
        };
        rec.onend = () => {
          stop();
        };
        recognitionRef.current = rec;
        rec.start();
      }

      setIsListening(true);
      onStateChange(true);
    } catch {
      setVoiceError('Microphone permission denied or unavailable.');
      stop();
    }
  }, [onAudioLevel, onStateChange, onTranscript, stop]);

  const toggle = useCallback(() => {
    if (isListening) {
      stop();
    } else {
      void start();
    }
  }, [isListening, start, stop]);

  return {
    isListening,
    voiceError,
    clearVoiceError: () => setVoiceError(null),
    toggle,
    stop,
  };
}
