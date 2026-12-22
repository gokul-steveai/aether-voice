import { useCallback, useEffect, useState } from 'react';

import { getErrorMessage } from '@/lib/errors';
import { useAuthStore } from '@/store/authStore';
import type { RAGDocumentInfo, RAGSearchResult } from '@/types/api';

export function useKnowledgeBase() {
  const apiClient = useAuthStore(s => s.apiClient);
  const [searchResults, setSearchResults] = useState<RAGSearchResult[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [documents, setDocuments] = useState<RAGDocumentInfo[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);
  const [deletingSource, setDeletingSource] = useState<string | null>(null);

  const loadDocuments = useCallback(
    async (signal?: AbortSignal) => {
      setLoadingDocs(true);
      try {
        const docs = await apiClient.listRagDocuments(signal);
        setDocuments(docs);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setErrorMsg(getErrorMessage(err, 'Failed to load indexed documents'));
      } finally {
        if (!signal?.aborted) {
          setLoadingDocs(false);
        }
      }
    },
    [apiClient]
  );

  useEffect(() => {
    const controller = new AbortController();
    apiClient
      .listRagDocuments(controller.signal)
      .then(docs => setDocuments(docs))
      .catch(err => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setErrorMsg(getErrorMessage(err, 'Failed to load indexed documents'));
      });
    return () => controller.abort();
  }, [apiClient]);

  const runBusyAction = useCallback(
    async <T>(
      action: () => Promise<T>,
      fallbackError: string,
      { clearStatus = true }: { clearStatus?: boolean } = {}
    ): Promise<T | null> => {
      setBusy(true);
      if (clearStatus) setStatusMsg(null);
      setErrorMsg(null);
      try {
        return await action();
      } catch (err) {
        setErrorMsg(getErrorMessage(err, fallbackError));
        return null;
      } finally {
        setBusy(false);
      }
    },
    []
  );

  const uploadFile = useCallback(
    async (file: File) => {
      const res = await runBusyAction(
        () => apiClient.uploadDocument(file),
        'Upload failed'
      );
      if (!res) return;
      setStatusMsg(`Indexed "${res.filename}" (${res.chunks} chunks)`);
      await loadDocuments();
    },
    [apiClient, loadDocuments, runBusyAction]
  );

  const ingestUrl = useCallback(
    async (url: string): Promise<boolean> => {
      const res = await runBusyAction(
        () => apiClient.ingestUrl(url),
        'URL ingestion failed'
      );
      if (!res) return false;
      setStatusMsg(`Indexed URL "${res.filename}" (${res.chunks} chunks)`);
      await loadDocuments();
      return true;
    },
    [apiClient, loadDocuments, runBusyAction]
  );

  const search = useCallback(
    async (query: string) => {
      setHasSearched(false);
      const results = await runBusyAction(
        () => apiClient.searchRag(query, 4),
        'Search failed',
        { clearStatus: false }
      );
      if (results) {
        setSearchResults(results);
        setHasSearched(true);
      }
    },
    [apiClient, runBusyAction]
  );

  const deleteDocument = useCallback(
    async (source: string) => {
      setDeletingSource(source);
      setStatusMsg(null);
      setErrorMsg(null);
      try {
        const res = await apiClient.deleteRagDocument(source);
        setDocuments(prev => prev.filter(doc => doc.source !== source));
        setStatusMsg(
          `Removed "${res.source}" (${res.deleted_chunks} chunks deleted)`
        );
      } catch (err) {
        setErrorMsg(getErrorMessage(err, 'Delete failed'));
      } finally {
        setDeletingSource(null);
      }
    },
    [apiClient]
  );

  return {
    documents,
    searchResults,
    hasSearched,
    statusMsg,
    errorMsg,
    busy,
    loadingDocs,
    deletingSource,
    clearStatus: () => setStatusMsg(null),
    clearError: () => setErrorMsg(null),
    setError: (msg: string) => setErrorMsg(msg),
    refreshDocuments: () => void loadDocuments(),
    uploadFile,
    ingestUrl,
    search,
    deleteDocument,
  };
}
