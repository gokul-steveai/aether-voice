import { Mic, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';

import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useNeuralVoice } from '@/hooks/useNeuralVoice';
import { useChatStore } from '@/store/chatStore';
import type { SourceCitation } from '@/types/api';

import { VoiceOrb } from './VoiceOrb';
import { VoiceStatusBadge } from './VoiceStatusBadge';

interface VoiceStageOverlayProps {
  open: boolean;
  onClose: () => void;
}

export function VoiceStageOverlay({ open, onClose }: VoiceStageOverlayProps) {
  const messages = useChatStore(s => s.messages);
  const voiceState = useChatStore(s => s.voiceState);
  const audioLevel = useChatStore(s => s.audioLevel);
  const isSending = useChatStore(s => s.isSending);
  const setVoiceState = useChatStore(s => s.setVoiceState);
  const setAudioLevel = useChatStore(s => s.setAudioLevel);
  const appendVoiceExchange = useChatStore(s => s.appendVoiceExchange);
  const loadSessions = useChatStore(s => s.loadSessions);
  const [liveTranscript, setLiveTranscript] = useState('');

  const handleTranscript = useCallback((text: string) => {
    setLiveTranscript(text);
  }, []);

  const handleExchange = useCallback(
    (userText: string, assistantText: string, citations: SourceCitation[]) => {
      appendVoiceExchange(userText, assistantText, citations);
      void loadSessions();
      setLiveTranscript('');
    },
    [appendVoiceExchange, loadSessions]
  );

  const { isConnected, isListening, voiceError, toggle, stop } = useNeuralVoice(
    {
      enabled: open,
      onStateChange: setVoiceState,
      onAudioLevel: setAudioLevel,
      onTranscript: handleTranscript,
      onExchange: handleExchange,
    }
  );

  useEffect(() => {
    if (!open) {
      stop();
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stop();
    };
  }, [onClose, open, stop]);

  const lastAssistant = [...messages]
    .reverse()
    .find(m => m.role === 'assistant');

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Voice mode"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-slate-950/92 px-6 pt-7 pb-9 text-slate-50 backdrop-blur-xl"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 42%, rgba(99, 102, 241, 0.25), transparent 55%), radial-gradient(circle at 50% 60%, rgba(34, 211, 238, 0.14), transparent 50%)',
          }}
        >
          <div className="flex w-full max-w-[720px] items-center justify-between">
            <div className="flex items-center gap-2">
              <VoiceStatusBadge
                state={voiceState}
                prefix="Voice Mode"
                className="border-white/15 bg-white/10 text-slate-200"
              />
              <Badge
                variant="outline"
                className="border-white/15 bg-white/5 text-slate-300"
              >
                {isConnected ? 'Neural Voice Ready' : 'Connecting…'}
              </Badge>
            </div>
            <Button
              variant="secondary"
              size="icon"
              onClick={onClose}
              aria-label="Exit voice mode"
              className="border-white/15 bg-white/10 text-slate-100 hover:bg-white/20"
            >
              <X size={18} />
            </Button>
          </div>

          <div className="flex max-w-[560px] flex-col items-center gap-5 text-center">
            <button
              type="button"
              onClick={toggle}
              aria-label={isListening ? 'Stop listening' : 'Start listening'}
              className="cursor-pointer rounded-full transition duration-200 hover:scale-105 focus-visible:outline-2 focus-visible:outline-ring"
            >
              <VoiceOrb state={voiceState} size={210} audioLevel={audioLevel} />
            </button>

            <div className="min-h-14 text-lg leading-relaxed font-medium text-slate-100">
              {liveTranscript ? (
                <span>“{liveTranscript}”</span>
              ) : isListening ? (
                <span className="text-slate-400">
                  Listening… speak naturally
                </span>
              ) : isSending || voiceState === 'thinking' ? (
                <span className="text-violet-300">
                  Thinking & searching knowledge base…
                </span>
              ) : lastAssistant ? (
                <span className="text-[15px] text-slate-300">
                  {lastAssistant.content.slice(0, 180)}
                  {lastAssistant.content.length > 180 ? '…' : ''}
                </span>
              ) : (
                <span className="text-slate-400">
                  Tap the orb or microphone to speak
                </span>
              )}
            </div>

            {voiceError && <AlertBanner message={voiceError} />}
          </div>

          <div className="flex items-center gap-3.5">
            <Button
              size="lg"
              variant={isListening ? 'secondary' : 'default'}
              onClick={toggle}
              disabled={!isConnected}
            >
              <Mic size={18} />
              <span>{isListening ? 'Send Voice' : 'Start Speaking'}</span>
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
