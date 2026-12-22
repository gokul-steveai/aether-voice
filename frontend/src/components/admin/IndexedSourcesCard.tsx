import { Database, RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toSafeHttpUrl } from '@/lib/url';
import { cn } from '@/lib/utils';
import type { RAGDocumentInfo } from '@/types/api';

interface IndexedSourcesCardProps {
  documents: RAGDocumentInfo[];
  loading: boolean;
  busy: boolean;
  deletingSource: string | null;
  onRefresh: () => void;
  onDelete: (source: string) => void;
}

export function IndexedSourcesCard({
  documents,
  loading,
  busy,
  deletingSource,
  onRefresh,
  onDelete,
}: IndexedSourcesCardProps) {
  const [confirmSource, setConfirmSource] = useState<string | null>(null);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Database size={15} className="text-accent-ink" />
          <span>Indexed Sources ({documents.length})</span>
        </CardTitle>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onRefresh}
          disabled={loading}
        >
          <RefreshCw size={14} className={cn(loading && 'animate-spin')} />
          <span>Refresh</span>
        </Button>
      </CardHeader>
      <CardContent>
        {documents.length === 0 ? (
          <p className="m-0 text-xs text-muted-foreground">
            {loading
              ? 'Loading indexed sources…'
              : 'No documents or web URLs indexed yet.'}
          </p>
        ) : (
          <div className="grid gap-2">
            {documents.map(doc => (
              <div
                key={doc.source}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/60 bg-background/50 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">
                      {doc.source}
                    </span>
                    <Badge variant="outline" className="shrink-0 uppercase">
                      {doc.file_type}
                    </Badge>
                    <Badge variant="secondary" className="shrink-0">
                      {doc.chunks} {doc.chunks === 1 ? 'chunk' : 'chunks'}
                    </Badge>
                  </div>
                  {(() => {
                    const safeUrl = toSafeHttpUrl(doc.url);
                    if (!safeUrl) return null;
                    return (
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-0.5 block truncate text-xs text-accent-ink hover:underline"
                      >
                        {doc.url}
                      </a>
                    );
                  })()}
                </div>
                {confirmSource === doc.source ? (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={deletingSource === doc.source || busy}
                      onClick={() => {
                        setConfirmSource(null);
                        onDelete(doc.source);
                      }}
                    >
                      Confirm
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setConfirmSource(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${doc.source}`}
                    disabled={deletingSource === doc.source || busy}
                    onClick={() => setConfirmSource(doc.source)}
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 size={15} />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
