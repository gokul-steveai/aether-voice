import { Link2, Search, Upload } from 'lucide-react';
import {
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
} from 'react';

import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/authStore';
import type { RAGSearchResult } from '@/types/api';

export default function KnowledgeBasePanel() {
  const apiClient = useAuthStore(s => s.apiClient);
  const [urlInput, setUrlInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<RAGSearchResult[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const uploadFile = async (file: File) => {
    setBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiClient.uploadDocument(file);
      setStatusMsg(`Indexed "${res.filename}" (${res.chunks} chunks)`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void uploadFile(file);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && !busy) void uploadFile(file);
  };

  const handleUrlIngest = async (e: FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    setBusy(true);
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await apiClient.ingestUrl(urlInput.trim());
      setStatusMsg(`Indexed URL "${res.filename}" (${res.chunks} chunks)`);
      setUrlInput('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'URL ingestion failed');
    } finally {
      setBusy(false);
    }
  };

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const results = await apiClient.searchRag(searchQuery.trim(), 4);
      setSearchResults(results);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Search failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto px-5 py-6">
      <div className="mx-auto grid max-w-[780px] gap-5">
        <div>
          <h2 className="m-0 mb-1.5 text-xl font-semibold">
            Knowledge Base Management
          </h2>
          <p className="m-0 text-[13.5px] text-muted-foreground">
            Index documents or web pages into ChromaDB. Accessible exclusively
            to authenticated admins.
          </p>
        </div>

        {statusMsg && (
          <AlertBanner
            variant="success"
            message={statusMsg}
            onDismiss={() => setStatusMsg(null)}
          />
        )}
        {errorMsg && (
          <AlertBanner
            variant="error"
            message={errorMsg}
            onDismiss={() => setErrorMsg(null)}
          />
        )}

        <label
          onDragOver={e => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          className={cn(
            'flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-[1.5px] border-dashed px-5 py-8 text-center transition',
            isDragOver
              ? 'border-cyan-400 bg-accent'
              : 'border-input bg-card hover:border-cyan-400/70 hover:bg-secondary'
          )}
        >
          <Upload size={24} className="text-cyan-400" />
          <div className="text-[14.5px] font-semibold">
            {busy
              ? 'Indexing document…'
              : 'Drop a file here or click to browse'}
          </div>
          <div className="text-xs text-muted-foreground">
            Supports PDF, DOCX, TXT, and Markdown up to 10 MB
          </div>
          <input
            type="file"
            accept=".pdf,.docx,.txt,.md"
            onChange={handleFileChange}
            disabled={busy}
            className="hidden"
          />
        </label>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Link2 size={15} className="text-cyan-400" />
              <span>Ingest Web URL</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={e => void handleUrlIngest(e)}
              className="flex gap-2"
            >
              <Input
                type="url"
                value={urlInput}
                onChange={e => setUrlInput(e.target.value)}
                placeholder="https://docs.example.com/guide"
                required
              />
              <Button type="submit" disabled={busy}>
                Index URL
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="grid gap-3">
          <form onSubmit={e => void handleSearch(e)} className="flex gap-2">
            <Input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Test vector similarity search across indexed sources…"
            />
            <Button type="submit" variant="secondary" disabled={busy}>
              <Search size={14} />
              <span>Search</span>
            </Button>
          </form>

          {searchResults.length > 0 && (
            <div className="grid gap-2.5">
              {searchResults.map((res, idx) => (
                <Card
                  key={`${idx}-${String(res.metadata.source ?? '')}`}
                  className="p-4 text-[13.5px]"
                >
                  <div className="mb-1.5 font-semibold text-cyan-400">
                    {String(res.metadata.source ?? 'Unknown')}
                  </div>
                  <div className="leading-relaxed whitespace-pre-wrap text-muted-foreground">
                    {res.content}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
