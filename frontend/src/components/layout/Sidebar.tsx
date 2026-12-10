import { Moon, Plus, Shield, Sun } from 'lucide-react';

import appIcon from '@/assets/app-icon.png';
import logoDark from '@/assets/logo-dark.png';
import { Button } from '@/components/ui/button';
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
  onToggleAdminTab,
  onOpenLogin,
  onLogout,
}: SidebarProps) {
  const isAdmin = principal?.role === 'admin';

  return (
    <>
      {open && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-25 bg-slate-950/65 backdrop-blur-xs md:hidden"
        />
      )}

      <aside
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

        <Button onClick={() => onSelectSession(null)}>
          <Plus size={15} />
          <span>New Conversation</span>
        </Button>

        <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto">
          <div className="px-1.5 pt-1.5 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground">
            SESSIONS
          </div>
          {sessions.length === 0 ? (
            <div className="px-1.5 py-1 text-xs text-muted-foreground">
              No conversations yet
            </div>
          ) : (
            sessions.map(s => {
              const active =
                activeSessionId === String(s.id) || activeSessionId === s.title;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectSession(s.title)}
                  className={cn(
                    'w-full cursor-pointer truncate rounded-xl border px-2.5 py-2 text-left text-[13.5px] transition focus-visible:outline-2 focus-visible:outline-ring',
                    active
                      ? 'border-primary/40 bg-accent font-semibold text-foreground'
                      : 'border-transparent text-muted-foreground hover:bg-secondary hover:text-foreground'
                  )}
                >
                  {s.title}
                </button>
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
