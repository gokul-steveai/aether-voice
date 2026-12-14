import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import 'katex/dist/katex.min.css';
import './styles/globals.css';
import { ErrorBoundary } from '@/components/ui/error-boundary';

import App from './App.tsx';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fallbackTitle="Application error">
      <App />
    </ErrorBoundary>
  </StrictMode>
);
