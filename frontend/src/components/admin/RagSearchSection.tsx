import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { RAGSearchResult } from '@/types/api';

interface RagSearchSectionProps {
  busy: boolean;
  hasSearched: boolean;
  results: RAGSearchResult[];
  onSearch: (query: string) => Promise<void>;
}

export function RagSearchSection({
  busy,
  hasSearched,
  results,
  onSearch,
}: RagSearchSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    await onSearch(trimmed);
  };

  return (
    <div className="grid gap-3">
      <form onSubmit={e => void handleSubmit(e)} className="flex gap-2">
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

      {results.length > 0 ? (
        <div className="grid gap-2.5">
          {results.map((res, idx) => (
            <Card
              key={`${idx}-${String(res.metadata.source ?? '')}`}
              className="p-4 text-[13.5px]"
            >
              <div className="mb-1.5 font-semibold text-accent-ink">
                {String(res.metadata.source ?? 'Unknown')}
              </div>
              <div className="leading-relaxed whitespace-pre-wrap text-muted-foreground">
                {res.content}
              </div>
            </Card>
          ))}
        </div>
      ) : (
        hasSearched && (
          <p className="m-0 text-xs text-muted-foreground">
            No relevant chunks found for this query.
          </p>
        )
      )}
    </div>
  );
}
