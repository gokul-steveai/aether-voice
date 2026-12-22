import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Markdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';

import { toSafeHttpUrl } from '@/lib/url';

function normalizeMarkdown(raw: string): string {
  const parts = raw.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) return part;
      return part
        .replace(/[\u00a0\u2009\u202f]/g, ' ')
        .replace(/\u2011/g, '-')
        .replace(/\\\[([\s\S]*?)\\\]/g, (_, expr: string) => `$$${expr}$$`)
        .replace(/\\\(([\s\S]*?)\\\)/g, (_, expr: string) => `$${expr}$`);
    })
    .join('');
}

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lang = /language-([\w-]+)/.exec(className ?? '')?.[1] ?? 'code';
  const rawCode = String(children).replace(/\n$/, '');

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(rawCode);
      setCopied(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="my-2.5 w-full max-w-full overflow-hidden rounded-xl border border-slate-700/40 bg-surface-code text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-700/40 px-3 py-1.5 font-mono-code text-[11px] text-slate-400">
        <span>{lang}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          {copied ? <Check size={12} /> : <Copy size={12} />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="m-0 overflow-x-auto p-3 font-mono-code text-[13px] leading-relaxed">
        <code>{rawCode}</code>
      </pre>
    </div>
  );
}

export function MarkdownContent({ content }: { content: string }) {
  const normalized = normalizeMarkdown(content);

  return (
    <div className="min-w-0 max-w-full space-y-2.5 text-[14.5px] leading-relaxed [&_h1]:text-base [&_h1]:font-semibold [&_h2]:text-[15px] [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-semibold [&_hr]:my-3 [&_hr]:border-border [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:m-0 [&_ul]:list-disc [&_ul]:pl-5">
      <Markdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          a: ({ href, children }) => {
            const safeUrl = toSafeHttpUrl(href);
            if (!safeUrl) return <span>{children}</span>;
            return (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-accent-ink underline underline-offset-3 hover:opacity-80"
              >
                {children}
              </a>
            );
          },
          table: ({ children }) => (
            <div className="my-3 w-full max-w-full overflow-x-auto rounded-xl border border-border bg-background/40">
              <table className="w-full border-collapse text-left text-[13px]">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-border bg-secondary/70 text-xs font-semibold text-foreground">
              {children}
            </thead>
          ),
          tr: ({ children }) => (
            <tr className="border-b border-border/60 last:border-b-0">
              {children}
            </tr>
          ),
          th: ({ children }) => (
            <th className="px-3 py-2 align-top whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-2 align-top text-muted-foreground">
              {children}
            </td>
          ),
          blockquote: ({ children }) => (
            <blockquote className="my-2 border-l-2 border-primary/60 pl-3 text-muted-foreground">
              {children}
            </blockquote>
          ),
          code: ({ className, children, ...props }) => {
            const isBlock =
              Boolean(className) || String(children).includes('\n');
            if (isBlock) {
              return <CodeBlock className={className}>{children}</CodeBlock>;
            }
            return (
              <code
                {...props}
                className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono-code text-[0.84em] break-all"
              >
                {children}
              </code>
            );
          },
          pre: ({ children }) => <>{children}</>,
        }}
      >
        {normalized}
      </Markdown>
    </div>
  );
}
