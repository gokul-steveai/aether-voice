import { Mic, Send, Square } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';

import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { VoiceWaveform } from '@/components/voice/VoiceWaveform';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { cn } from '@/lib/utils';
import { useChatStore } from '@/store/chatStore';

export function InputComposer() {
  const sendMessage = useChatStore(s => s.sendMessage);
  const stopGenerating = useChatStore(s => s.stopGenerating);
  const isSending = useChatStore(s => s.isSending);
  const audioLevel = useChatStore(s => s.audioLevel);
  const setVoiceState = useChatStore(s => s.setVoiceState);
  const setAudioLevel = useChatStore(s => s.setAudioLevel);
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const handleTranscript = useCallback((transcript: string) => {
    setText(transcript);
  }, []);

  const handleStateChange = useCallback(
    (listening: boolean) => {
      setVoiceState(listening ? 'listening' : 'idle');
    },
    [setVoiceState]
  );

  const { isListening, voiceError, clearVoiceError, toggle, stop } =
    useVoiceInput({
      onTranscript: handleTranscript,
      onAudioLevel: setAudioLevel,
      onStateChange: handleStateChange,
    });

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [text]);

  const submit = async () => {
    if (!text.trim() || isSending) return;
    if (isListening) stop();
    const payload = text;
    setText('');
    await sendMessage(payload);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <div className="shrink-0 bg-gradient-to-t from-background via-background/85 to-transparent px-5 pt-2.5 pb-4">
      {voiceError && (
        <AlertBanner
          message={voiceError}
          onDismiss={clearVoiceError}
          className="mx-auto mb-2 max-w-[820px]"
        />
      )}

      <div className="mx-auto flex max-w-[820px] items-end gap-2 rounded-2xl border border-input bg-card p-2.5 shadow-lg backdrop-blur-md transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
        <Button
          variant="secondary"
          size="icon"
          onClick={toggle}
          title={isListening ? 'Stop voice dictation' : 'Start voice dictation'}
          aria-label={
            isListening ? 'Stop voice dictation' : 'Start voice dictation'
          }
          className={cn(
            isListening &&
              'border-success-border bg-success-surface text-success ring-4 ring-success-surface'
          )}
        >
          <Mic size={17} />
        </Button>

        {isListening && <VoiceWaveform level={audioLevel} />}

        <Textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            isListening
              ? 'Listening… speak naturally'
              : 'Ask anything… (Enter to send, Shift+Enter for newline)'
          }
          disabled={isSending}
          className="max-h-36 flex-1 px-1 py-1.5 text-[14.5px]"
        />

        {isSending ? (
          <Button
            size="icon"
            variant="destructive"
            onClick={stopGenerating}
            aria-label="Stop generating"
            title="Stop generating"
          >
            <Square size={14} />
          </Button>
        ) : (
          <Button
            size="icon"
            onClick={() => void submit()}
            disabled={!text.trim()}
            aria-label="Send message"
          >
            <Send size={16} />
          </Button>
        )}
      </div>
    </div>
  );
}
