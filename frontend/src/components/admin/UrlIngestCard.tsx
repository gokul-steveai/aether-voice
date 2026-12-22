import { Link2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface UrlIngestCardProps {
  busy: boolean;
  onIngestUrl: (url: string) => Promise<boolean>;
}

export function UrlIngestCard({ busy, onIngestUrl }: UrlIngestCardProps) {
  const [urlInput, setUrlInput] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    const ok = await onIngestUrl(trimmed);
    if (ok) setUrlInput('');
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Link2 size={15} className="text-accent-ink" />
          <span>Ingest Web URL</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={e => void handleSubmit(e)} className="flex gap-2">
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
  );
}
