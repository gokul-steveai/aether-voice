import {
  Check,
  Moon,
  Pencil,
  Plus,
  Search,
  Shield,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import appIcon from '@/assets/app-icon.png';
import logoDark from '@/assets/logo-dark.png';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { RequireRole } from '@/guards/RequireRole';
import { cn } from '@/lib/utils';
import type { ChatSessionSummary, Principal, ThemeMode } from '@/types/api';

interface SidebarProps {
  open: boolean;
  theme: ThemeMode;
  principal: Principal | null;
  sessions: ChatSessionSummary[];
  activeSessionId: string | null;
  activeTab: 'chat' | 'admin';
  onClose: () => void;
  onToggleTheme: () => void;
  onSelectSession: (sessionId: string | null) => void;
  onRenameSession: (sessionId: string, title: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onToggleAdminTab: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
}

export function Sidebar({
  open,
  theme,
  principal,
  sessions,
  activeSessionId,
  activeTab,
  onClose,
  onToggleTheme,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
  onToggleAdminTab,
  onOpenLogin,
  onLogout,
}: SidebarProps) {
  const isAdmin = principal?.role === 'admin';
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const newChatBtnRef = useRef<HTMLButtonElement | null>(null);

  const filteredSessions = searchQuery.trim()
    ? sessions.filter(s =>
        s.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : sessions;

  useEffect(() => {
    if (open) newChatBtnRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <>
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-25 bg-slate-950/65 backdrop-blur-xs md:hidden"
        />
      )}

      <aside
        role={open ? 'dialog' : undefined}
        aria-modal={open ? true : undefined}
        aria-label="Sidebar navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-30 flex w-72 flex-col gap-4 border-r border-border bg-[var(--bg-sidebar)] p-4 transition-transform duration-200 md:static md:w-auto md:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-0.5">
            {theme === 'dark' ? (
              <img
                src={logoDark}
                alt="Aether Voice"
                className="h-8 w-auto rounded-md object-contain"
              />
            ) : (
              <div className="flex items-center gap-2.5">
                <img
                  src={appIcon}
                  alt="Aether Voice"
                  className="h-8 w-8 rounded-lg object-cover"
                />
                <span className="text-[15px] font-bold tracking-tight">
                  Aether Voice
                </span>
              </div>
            )}
            <div className="text-[11px] text-muted-foreground">
              Role: {principal?.role ?? 'guest'}
            </div>
          </div>

          <Button
            variant="secondary"
            size="icon"
            onClick={onToggleTheme}
            aria-label="Toggle color theme"
            title="Toggle color theme"
            className="h-8 w-8 rounded-lg"
          >
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </Button>
        </div>

        <Button ref={newChatBtnRef} onClick={() => onSelectSession(null)}>
          <Plus size={15} />
          <span>New Conversation</span>
        </Button>

        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
          <div className="px-1.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground">
            SESSIONS
          </div>
          {sessions.length > 0 && (
            <div className="relative mb-1.5 px-0.5">
              <Search
                size={13}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Filter conversations…"
                aria-label="Filter conversations"
                className="h-8 pl-7 text-xs"
              />
            </div>
          )}
          {filteredSessions.length === 0 ? (
            <div className="px-1.5 py-1 text-xs text-muted-foreground">
              {sessions.length === 0
                ? 'No conversations yet'
                : 'No matching conversations'}
            </div>
          ) : (
            filteredSessions.map(s => {
              const active =
                activeSessionId === String(s.id) || activeSessionId === s.title;
              if (editingId === s.id) {
                return (
                  <form
                    key={s.id}
                    onSubmit={e => {
                      e.preventDefault();
                      if (editingTitle.trim()) {
                        onRenameSession(String(s.id), editingTitle.trim());
                      }
                      setEditingId(null);
                    }}
                    className="flex items-center gap-1 px-0.5 py-0.5"
                  >
                    <Input
                      autoFocus
                      value={editingTitle}
                      onChange={e => setEditingTitle(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      aria-label="Rename session"
                      className="h-8 flex-1 text-xs"
                    />
                    <Button
                      type="submit"
                      variant="ghost"
                      size="icon"
                      aria-label="Save session name"
                      className="h-7 w-7"
                    >
                      <Check size={13} />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Cancel rename"
                      onClick={() => setEditingId(null)}
                      className="h-7 w-7"
                    >
                      <X size={13} />
                    </Button>
                  </form>
                );
              }
              return (
                <div
                  key={s.id}
                  className={cn(
                    'group flex items-center gap-1 rounded-xl border pr-1 transition',
                    active
                      ? 'border-primary/40 bg-accent text-foreground'
                      : 'border-transparent text-muted-foreground hover:bg-secondary hover:text-foreground'
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSession(String(s.id))}
                    className={cn(
                      'min-w-0 flex-1 cursor-pointer truncate px-2.5 py-2 text-left text-[13.5px] focus-visible:outline-2 focus-visible:outline-ring',
                      active && 'font-semibold'
                    )}
                  >
                    {s.title}
                  </button>
                  {confirmDeleteId === s.id ? (
                    <div className="flex shrink-0 items-center gap-0.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Confirm delete ${s.title}`}
                        onClick={() => {
                          setConfirmDeleteId(null);
                          onDeleteSession(String(s.id));
                        }}
                        className="h-6 w-6 text-destructive hover:text-destructive"
                      >
                        <Check size={12} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label="Cancel delete"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-6 w-6"
                      >
                        <X size={12} />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Rename ${s.title}`}
                        onClick={() => {
                          setConfirmDeleteId(null);
                          setEditingId(s.id);
                          setEditingTitle(s.title);
                        }}
                        className="h-6 w-6"
                      >
                        <Pencil size={12} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${s.title}`}
                        onClick={() => setConfirmDeleteId(s.id)}
                        className="h-6 w-6 hover:text-destructive"
                      >
                        <Trash2 size={12} />
                      </Button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="grid gap-2 border-t border-border pt-3">
          <RequireRole role="admin">
            <Button
              variant={activeTab === 'admin' ? 'default' : 'secondary'}
              onClick={onToggleAdminTab}
            >
              {activeTab === 'admin' ? 'Back to Chat' : 'Knowledge Base'}
            </Button>
          </RequireRole>

          {isAdmin ? (
            <Button variant="ghost" size="sm" onClick={onLogout}>
              Sign Out ({principal?.id})
            </Button>
          ) : (
            <Button variant="secondary" onClick={onOpenLogin}>
              <Shield size={14} />
              <span>Admin Sign In</span>
            </Button>
          )}
        </div>
      </aside>
    </>
  );
}
