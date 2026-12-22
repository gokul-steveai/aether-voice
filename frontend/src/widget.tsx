import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { WidgetRoot, type WidgetConfig } from './components/widget/WidgetRoot';
import { toSafeHttpUrl } from './lib/url';
import { useChatStore } from './store/chatStore';
import type { ThemeMode } from './types/api';

import globalsCss from './styles/globals.css?inline';
import katexCss from 'katex/dist/katex.min.css?inline';

declare global {
  interface Window {
    VoiceAgentWidget?: {
      open: () => void;
      close: () => void;
      toggle: () => void;
      setTheme: (theme: ThemeMode) => void;
      destroy: () => void;
    };
  }
}

function readScriptConfig(scriptEl: HTMLScriptElement | null): WidgetConfig {
  const target =
    scriptEl ??
    document.querySelector<HTMLScriptElement>(
      'script[data-site-key], script[src*="widget.js"]'
    );
  const ds = target?.dataset ?? {};
  const rawApiBase = ds.apiBase?.trim() ?? '';
  const safeApiBase =
    rawApiBase.startsWith('/') && !rawApiBase.startsWith('//')
      ? rawApiBase
      : rawApiBase
        ? (toSafeHttpUrl(rawApiBase) ?? '')
        : '';
  return {
    apiBaseUrl: safeApiBase.replace(/\/$/, ''),
    siteKey: ds.siteKey ?? 'pub_site_dev',
    theme: ds.theme === 'light' ? 'light' : 'dark',
    position: ds.position === 'bottom-left' ? 'bottom-left' : 'bottom-right',
    title: ds.title ?? 'AI Assistant',
  };
}

const initialScript = document.currentScript as HTMLScriptElement | null;

function mountWidget() {
  if (document.querySelector('voice-agent-widget')) return;

  const config = readScriptConfig(initialScript);
  const host = document.createElement('voice-agent-widget');
  const shadow = host.attachShadow({ mode: 'open' });

  const styleEl = document.createElement('style');
  styleEl.textContent = `${katexCss}\n${globalsCss}`;
  shadow.appendChild(styleEl);

  const mountPoint = document.createElement('div');
  shadow.appendChild(mountPoint);
  document.body.appendChild(host);

  const root = createRoot(mountPoint);
  root.render(
    <StrictMode>
      <WidgetRoot config={config} />
    </StrictMode>
  );

  window.VoiceAgentWidget = {
    open: () =>
      window.dispatchEvent(new CustomEvent('voice-agent-widget:open')),
    close: () =>
      window.dispatchEvent(new CustomEvent('voice-agent-widget:close')),
    toggle: () =>
      window.dispatchEvent(new CustomEvent('voice-agent-widget:toggle')),
    setTheme: (theme: ThemeMode) =>
      window.dispatchEvent(
        new CustomEvent('voice-agent-widget:theme', { detail: theme })
      ),
    destroy: () => {
      useChatStore.getState().stopGenerating();
      useChatStore.getState().resetChat();
      root.unmount();
      host.remove();
      delete window.VoiceAgentWidget;
    },
  };
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountWidget, { once: true });
} else {
  mountWidget();
}
