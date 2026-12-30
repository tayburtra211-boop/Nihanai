import { useMemo, useState } from 'react';
import {
  Download,
  MessageSquare,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { ActionAuditItem, ConversationSession } from '../types';
import { exportSessionsAsMarkdown, triggerFileDownload } from '../lib/storage';
import { detectBengali } from '../lib/capabilities';

interface HistoryViewProps {
  sessions: ConversationSession[];
  activeSessionId: string;
  auditLog: ActionAuditItem[];
  onSelectSession: (id: string) => void;
  onNewChat: () => void;
  onDeleteSession: (id: string) => void;
  onClearAudit: () => void;
}

export function HistoryView({
  sessions,
  activeSessionId,
  auditLog,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  onClearAudit,
}: HistoryViewProps) {
  const [query, setQuery] = useState('');
  const [subTab, setSubTab] = useState<'conversations' | 'actions'>('conversations');

  const filteredSessions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [query, sessions]);

  const totalMessages = useMemo(
    () => sessions.reduce((sum, s) => sum + s.messages.length, 0),
    [sessions]
  );

  const handleExportMarkdown = () => {
    const md = exportSessionsAsMarkdown(sessions);
    triggerFileDownload(
      `nihan-ai-history-${new Date().toISOString().slice(0, 10)}.md`,
      md,
      'text/markdown;charset=utf-8'
    );
  };

  return (
    <div className="h-full overflow-y-auto px-4 py-5 lg:px-8 lg:py-6">
      <div className="mx-auto max-w-5xl space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-indigo-950 dark:text-white">
              Command Center
            </h1>
            <p className="mt-1 text-sm text-indigo-700/80 dark:text-indigo-muted">
              Manage local conversation history and review confirmed browser actions.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportMarkdown}
              disabled={sessions.length === 0}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-white px-3.5 text-xs font-medium text-indigo-800 hover:bg-indigo-50 disabled:opacity-40 dark:border-violet-300/20 dark:bg-[#0e1530] dark:text-violet-100 dark:hover:bg-violet-500/15"
            >
              <Download className="h-4 w-4" />
              <span>Export MD</span>
            </button>
            <button
              type="button"
              onClick={onNewChat}
              className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-violet-600 px-4 text-sm font-medium text-white hover:bg-violet-500"
            >
              <Plus className="h-4 w-4" />
              <span>New chat</span>
            </button>
          </div>
        </div>

        {/* Summary strip */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none">
            <div className="text-xs text-indigo-600/80 dark:text-indigo-muted">Conversations</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-indigo-950 dark:text-white">
              {sessions.length}
            </div>
          </div>
          <div className="rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none">
            <div className="text-xs text-indigo-600/80 dark:text-indigo-muted">Messages</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-indigo-950 dark:text-white">
              {totalMessages}
            </div>
          </div>
          <div className="rounded-2xl border border-indigo-200/80 bg-white p-4 shadow-sm dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none">
            <div className="text-xs text-indigo-600/80 dark:text-indigo-muted">Actions Logged</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-indigo-950 dark:text-white">
              {auditLog.length}
            </div>
          </div>
        </div>

        {/* Sub-tab switch */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex rounded-xl border border-indigo-200/80 bg-indigo-50 p-1 dark:border-violet-300/15 dark:bg-[#0c1229]">
            <button
              type="button"
              onClick={() => setSubTab('conversations')}
              className={`min-h-[38px] rounded-lg px-4 text-xs font-medium transition-colors ${
                subTab === 'conversations'
                  ? 'bg-violet-600 text-white'
                  : 'text-indigo-700 hover:text-indigo-950 dark:text-indigo-muted dark:hover:text-white'
              }`}
            >
              Conversations
            </button>
            <button
              type="button"
              onClick={() => setSubTab('actions')}
              className={`min-h-[38px] rounded-lg px-4 text-xs font-medium transition-colors ${
                subTab === 'actions'
                  ? 'bg-violet-600 text-white'
                  : 'text-indigo-700 hover:text-indigo-950 dark:text-indigo-muted dark:hover:text-white'
              }`}
            >
              Action Audit Log
            </button>
          </div>

          {subTab === 'conversations' && (
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-500 dark:text-indigo-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search history..."
                className="min-h-[42px] w-full rounded-xl border border-indigo-200 bg-white pl-9 pr-3 text-sm text-indigo-950 placeholder:text-indigo-400 focus:border-violet-500 focus:outline-none dark:border-violet-300/18 dark:bg-[#0e1530] dark:text-white dark:placeholder:text-indigo-muted/70 dark:focus:border-violet-400/55"
              />
            </div>
          )}

          {subTab === 'actions' && auditLog.length > 0 && (
            <button
              type="button"
              onClick={onClearAudit}
              className="min-h-[38px] rounded-xl border border-rose-300 bg-rose-50 px-3 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-400/25 dark:bg-transparent dark:text-rose-200 dark:hover:bg-rose-500/10"
            >
              Clear Log
            </button>
          )}
        </div>

        {/* Conversations list */}
        {subTab === 'conversations' ? (
          filteredSessions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-indigo-200/80 bg-white px-6 py-12 text-center shadow-sm dark:border-violet-300/15 dark:bg-[#0d142c] dark:shadow-none">
              <MessageSquare className="h-8 w-8 text-violet-600/70 dark:text-violet-300/70" />
              <h2 className="mt-3 text-base font-medium text-indigo-950 dark:text-white">
                {query ? 'No matching conversations' : 'No saved conversations yet'}
              </h2>
              <p className="mt-1 max-w-sm text-xs text-indigo-700/80 dark:text-indigo-muted">
                {query
                  ? 'Try another search term or clear the filter.'
                  : 'Start chatting with NIHAN AI in English or বাংলা. History stays stored locally on your device.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-indigo-100 overflow-hidden rounded-2xl border border-indigo-200/80 bg-white shadow-sm dark:divide-violet-300/10 dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none">
              {filteredSessions.map((session) => {
                const isActive = session.id === activeSessionId;
                const lastMsg = session.messages[session.messages.length - 1];
                return (
                  <div
                    key={session.id}
                    className={`flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-indigo-50/70 dark:hover:bg-violet-500/5 ${
                      isActive ? 'bg-violet-50 dark:bg-violet-600/10' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSession(session.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`truncate text-sm font-medium text-indigo-950 dark:text-white ${
                            detectBengali(session.title) ? 'font-bengali' : ''
                          }`}
                        >
                          {session.title}
                        </span>
                        {isActive && (
                          <span className="shrink-0 text-[11px] font-medium text-violet-700 dark:text-violet-300">
                            Active
                          </span>
                        )}
                      </div>
                      {lastMsg && (
                        <p
                          className={`mt-0.5 truncate text-xs text-indigo-700/75 dark:text-indigo-muted ${
                            detectBengali(lastMsg.content) ? 'font-bengali' : ''
                          }`}
                        >
                          {lastMsg.content}
                        </p>
                      )}
                      <div className="mt-1 flex items-center gap-2 text-[11px] tabular-nums text-indigo-500 dark:text-indigo-muted/80">
                        <span>{session.messages.length} messages</span>
                        <span aria-hidden="true">·</span>
                        <span>{new Date(session.updatedAt).toLocaleString()}</span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteSession(session.id)}
                      aria-label={`Delete conversation ${session.title}`}
                      className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-indigo-500 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:text-indigo-muted dark:hover:bg-rose-500/15 dark:hover:text-rose-200"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )
        ) : auditLog.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-indigo-200/80 bg-white px-6 py-12 text-center shadow-sm dark:border-violet-300/15 dark:bg-[#0d142c] dark:shadow-none">
            <ShieldCheck className="h-8 w-8 text-violet-600/70 dark:text-violet-300/70" />
            <h2 className="mt-3 text-base font-medium text-indigo-950 dark:text-white">
              No confirmed actions logged
            </h2>
            <p className="mt-1 max-w-sm text-xs text-indigo-700/80 dark:text-indigo-muted">
              Every time you confirm or cancel a browser automation action, it is recorded here for transparency.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-indigo-100 overflow-hidden rounded-2xl border border-indigo-200/80 bg-white shadow-sm dark:divide-violet-300/10 dark:border-violet-300/15 dark:bg-[#0e1530] dark:shadow-none">
            {auditLog.map((entry) => (
              <div key={entry.id} className="flex items-start justify-between gap-3 px-4 py-3.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-indigo-950 dark:text-white">
                    {entry.label}
                  </div>
                  <p className="mt-0.5 text-xs text-indigo-700/80 dark:text-indigo-muted">
                    {entry.detail}
                  </p>
                  <div className="mt-1 text-[11px] tabular-nums text-indigo-500 dark:text-indigo-muted/80">
                    {new Date(entry.timestamp).toLocaleString()}
                  </div>
                </div>
                <span
                  className={`shrink-0 text-xs font-medium ${
                    entry.status === 'executed'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : entry.status === 'failed'
                      ? 'text-rose-700 dark:text-rose-300'
                      : 'text-amber-700 dark:text-amber-200'
                  }`}
                >
                  {entry.status === 'executed'
                    ? 'Executed'
                    : entry.status === 'failed'
                    ? 'Failed'
                    : 'Cancelled'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
