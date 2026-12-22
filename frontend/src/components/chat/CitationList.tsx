import { ExternalLink, Link2 } from 'lucide-react';

import { toSafeHttpUrl } from '@/lib/url';
import type { SourceCitation } from '@/types/api';

function formatHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function CitationList({ citations }: { citations: SourceCitation[] }) {
  if (!citations.length) return null;

  return (
    <div
      className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3"
      aria-label="Sources"
    >
      {citations.map(item => {
        const safeUrl = toSafeHttpUrl(item.url);
        if (!safeUrl) return null;
        const domain = formatHostname(safeUrl);
        const label =
          item.title && item.title !== item.url ? item.title : domain;
        return (
          <a
            key={safeUrl}
            href={safeUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={item.url}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-secondary px-2.5 py-1.5 text-xs text-foreground no-underline transition hover:-translate-y-0.5 hover:border-ring hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Link2 size={12} className="text-accent-ink" />
            <span className="font-semibold text-accent-ink">{domain}</span>
            {label !== domain && (
              <span className="text-muted-foreground">{label}</span>
            )}
            <ExternalLink size={11} className="text-muted-foreground" />
          </a>
        );
      })}
    </div>
  );
}
