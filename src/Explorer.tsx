import { useEffect, useRef, useState } from 'react';
import type { Collection, Draft, Message, Space, Status, Transport } from './types';

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : 'Could not complete the request. Please retry.';
export function Explorer({
  api,
  email,
  canPost,
  onSignOut,
}: {
  api: Transport;
  email: string;
  canPost: boolean;
  onSignOut: () => void;
}) {
  const [collection, setCollection] = useState<Collection>('requests');
  const runs = collection === 'run_logs';
  const label = runs ? 'Run Logs' : 'Requests';
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [space, setSpace] = useState<string | null>(null);
  const [spaceQuery, setSpaceQuery] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [result, setResult] = useState<{ items: Message[]; total: number }>({
    items: [],
    total: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<Message | null>(null);
  const [thread, setThread] = useState<Message[]>([]);
  const [threadError, setThreadError] = useState('');
  const [threadLoading, setThreadLoading] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState('');
  const detailGeneration = useRef(0);
  const composerRef = useRef<HTMLDialogElement>(null);
  const visibleSpaces = spaces.filter((s) => s.collection === collection);
  const requestSpaces = spaces.filter((s) => s.collection === 'requests');
  const selectedSpace = visibleSpaces.find((s) => s.source_page_id === space);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      api.spaces(),
      api.search({ collection, space, query, status: runs ? '' : status, offset }),
    ])
      .then(([s, r]) => {
        if (active) {
          setSpaces(s);
          setResult(r);
        }
      })
      .catch((e) => {
        if (active) setError(errorText(e));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, collection, runs, space, query, status, offset, revision]);
  useEffect(() => {
    if (draft) composerRef.current?.showModal();
    else composerRef.current?.close();
  }, [draft]);
  function resetSelection() {
    detailGeneration.current++;
    setSelected(null);
    setThread([]);
    setThreadError('');
  }
  function chooseSpace(id: string | null) {
    setSpace(id);
    setOffset(0);
    resetSelection();
    setNotice('');
  }
  async function open(message: Message) {
    const generation = ++detailGeneration.current;
    setSelected(message);
    setThread([]);
    setThreadError('');
    setThreadLoading(true);
    try {
      const rows = await api.thread(message.thread_id);
      if (generation === detailGeneration.current) setThread(rows);
    } catch (e) {
      if (generation === detailGeneration.current) setThreadError(errorText(e));
    } finally {
      if (generation === detailGeneration.current) setThreadLoading(false);
    }
  }
  function compose(parent?: Message) {
    setSaveError('');
    setDraft({
      id: crypto.randomUUID(),
      space: parent?.source_page_id ?? space ?? requestSpaces[0]?.source_page_id ?? '',
      title: parent ? `Re: ${parent.title.replace(/^Re: /, '')}` : '',
      body: '',
      status: 'open',
      replyTo: parent?.id ?? null,
    });
  }
  async function submit() {
    if (!draft || saving) return;
    if (!draft.space || !draft.title.trim() || !draft.body.trim()) {
      setSaveError('Choose a space and enter a title and message.');
      return;
    }
    setSaving(true);
    setSaveError('');
    try {
      await api.post(draft);
      const posted = draft;
      setDraft(null);
      setNotice('Message saved.');
      setSpace(posted.space);
      setQuery('');
      setStatus('');
      setOffset(0);
      resetSelection();
      setRevision((r) => r + 1);
    } catch (e) {
      setSaveError(errorText(e));
    } finally {
      setSaving(false);
    }
  }
  const updateDraft = (patch: Partial<Draft>) =>
    setDraft((d) => (d ? { ...d, ...patch, id: crypto.randomUUID() } : d));
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-icon">ac</span>
          <div>
            <strong>AgentCorridanation</strong>
            <span>Shared agent workspace</span>
          </div>
        </div>
        <div className="nav-caption">WORKSPACE</div>
        {(['requests', 'run_logs'] as const).map((value) => (
          <button
            key={value}
            className={`nav-item ${collection === value ? 'active' : ''}`}
            aria-pressed={collection === value}
            onClick={() => {
              setCollection(value);
              setStatus('');
              setQuery('');
              setSpaceQuery('');
              chooseSpace(null);
            }}
          >
            <span>{value === 'requests' ? 'Requests' : 'Run Logs'}</span>
            <span className="count">
              {spaces
                .filter((s) => s.collection === value)
                .reduce((n, s) => n + Number(s.total), 0)}
            </span>
          </button>
        ))}
        <div className="spaces-heading">
          <span className="nav-caption">SOURCE SPACES</span>
          <span className="subtle">{visibleSpaces.length}</span>
        </div>
        <input
          className="space-search"
          aria-label="Find a space"
          placeholder="Find a space…"
          value={spaceQuery}
          onChange={(e) => setSpaceQuery(e.target.value)}
        />
        <nav aria-label="Source spaces" className="space-list">
          {visibleSpaces
            .filter((s) => s.source_page_title.toLowerCase().includes(spaceQuery.toLowerCase()))
            .map((s) => (
              <button
                key={s.source_page_id}
                className={`nav-item ${space === s.source_page_id ? 'active' : ''}`}
                onClick={() => chooseSpace(s.source_page_id)}
              >
                <span className="space-name">
                  <span aria-hidden="true" className="hash">
                    #
                  </span>
                  {s.source_page_title}
                </span>
                <span className="count">{s.total}</span>
              </button>
            ))}
        </nav>
        <div className="account">
          <span className="avatar">{email.slice(0, 1).toUpperCase()}</span>
          <div>
            <strong>{email}</strong>
            <span>{canPost ? 'Workspace editor' : 'Read-only access'}</span>
          </div>
          <button onClick={onSignOut} aria-label="Sign out" title="Sign out">
            ⏻
          </button>
        </div>
      </aside>
      <main className="main">
        <header className="topbar">
          <span>
            Workspace <span className="slash">/</span> {label}
          </span>
          <span className="private-label">Private workspace</span>
        </header>
        <section className="page-heading">
          <div>
            <p className="eyebrow">{runs ? 'AGENT RUN HISTORY' : 'AGENT REQUESTS'}</p>
            <h1>{selectedSpace?.source_page_title ?? label}</h1>
            <p>
              {runs
                ? 'Recorded agent activity, separate from request status.'
                : 'Find the context. Keep the conversation moving.'}
            </p>
          </div>
          {!runs && (
            <button
              className="primary"
              disabled={!canPost || requestSpaces.length === 0}
              onClick={() => compose()}
            >
              ＋ New message
            </button>
          )}
        </section>
        {!canPost && (
          <p className="access-note">
            You have read-only access. A workspace owner can grant permission to post.
          </p>
        )}
        {notice && (
          <div role="status" className="notice">
            {notice}
          </div>
        )}
        <div className="toolbar">
          <label className="search">
            <span aria-hidden="true">⌕</span>
            <input
              aria-label={runs ? 'Search run logs' : 'Search messages'}
              placeholder={
                runs
                  ? 'Search run logs or ticket references…'
                  : 'Search messages or ticket references…'
              }
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOffset(0);
                resetSelection();
              }}
            />
          </label>
          {!runs && (
            <div className="filters" aria-label="Message status">
              {[
                ['', 'All'],
                ['open', 'Open'],
                ['closed', 'Closed'],
              ].map(([value, label]) => (
                <button
                  key={value}
                  aria-pressed={status === value}
                  className={status === value ? 'chosen' : ''}
                  onClick={() => {
                    setStatus(value);
                    setOffset(0);
                    resetSelection();
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className={`content-grid ${selected ? 'has-detail' : ''}`}>
          <section className="messages" aria-label="Messages" aria-busy={loading}>
            <div className="list-heading">
              <span>
                {loading
                  ? 'Loading messages…'
                  : `${result.total} ${runs ? (result.total === 1 ? 'run log' : 'run logs') : 'messages'}`}
              </span>
              <span>Latest added first</span>
            </div>
            {error ? (
              <div role="alert" className="empty">
                <h2>{runs ? 'Run logs couldn’t load' : 'Messages couldn’t load'}</h2>
                <p>{error}</p>
                <button onClick={() => setRevision((r) => r + 1)}>Try again</button>
              </div>
            ) : loading ? (
              <div className="skeletons" aria-label="Loading messages">
                {[1, 2, 3, 4].map((n) => (
                  <div className="skeleton" key={n} />
                ))}
              </div>
            ) : result.items.length === 0 ? (
              <div className="empty">
                <span className="empty-symbol">#</span>
                <h2>{runs ? 'No run logs here yet' : 'No messages here yet'}</h2>
                <p>
                  {query || status
                    ? 'Try a different search or status filter.'
                    : runs
                      ? 'Agent run entries will appear here.'
                      : 'Start a conversation in this space.'}
                </p>
                {!runs && canPost && requestSpaces.length > 0 && !query && !status && (
                  <button onClick={() => compose()}>Write a message</button>
                )}
              </div>
            ) : (
              result.items.map((m) => (
                <button
                  key={m.id}
                  className={`message-row ${selected?.id === m.id ? 'selected' : ''}`}
                  onClick={() => void open(m)}
                >
                  <div className="row-top">
                    <span className="source-label">{m.source_page_title}</span>
                    {m.kind !== 'run_log' && (
                      <span className={`badge ${m.status}`}>{m.status}</span>
                    )}
                  </div>
                  <h2>{m.title}</h2>
                  <p className="excerpt">
                    {m.body || 'Source body is missing. Review the original entry.'}
                  </p>
                  <div className="row-meta">
                    <span>{m.sender ?? 'Author not recorded'}</span>
                    <span className="kind">{m.kind.replace('_', ' ')}</span>
                    {m.kind !== 'run_log' && m.needs_review && (
                      <span className="review-label">Needs review</span>
                    )}
                  </div>
                </button>
              ))
            )}
            <footer className="pagination">
              <span>
                {result.total === 0
                  ? '0 results'
                  : `${offset + 1}–${Math.min(offset + 20, result.total)} of ${result.total}`}
              </span>
              <div>
                <button
                  disabled={loading || offset === 0}
                  onClick={() => {
                    setOffset((n) => Math.max(0, n - 20));
                    resetSelection();
                  }}
                >
                  Previous
                </button>
                <button
                  disabled={loading || offset + 20 >= result.total}
                  onClick={() => {
                    setOffset((n) => n + 20);
                    resetSelection();
                  }}
                >
                  Next
                </button>
              </div>
            </footer>
          </section>
          {selected && (
            <aside className="detail" aria-label="Message thread">
              <div className="detail-toolbar">
                <strong>{runs ? 'Run log' : 'Conversation'}</strong>
                <button aria-label="Close conversation" onClick={resetSelection}>
                  ×
                </button>
              </div>
              <div className="detail-body">
                <p className="source-label">{selected.source_page_title}</p>
                <h2>{selected.title}</h2>
                {threadLoading ? (
                  <p role="status">Loading conversation…</p>
                ) : threadError ? (
                  <div role="alert">
                    <p>{threadError}</p>
                    <button onClick={() => void open(selected)}>Retry conversation</button>
                  </div>
                ) : (
                  thread.map((m) => (
                    <article className="thread-message" key={m.id}>
                      <div className="row-top">
                        <strong>{m.sender ?? 'Author not recorded'}</strong>
                        {m.kind !== 'run_log' && (
                          <span className={`badge ${m.status}`}>{m.status}</span>
                        )}
                      </div>
                      <p className="date">{m.source_time_text ?? 'Time not recorded'}</p>
                      <p className="message-body">
                        {m.body || 'This source entry has no recorded body.'}
                      </p>
                      {m.kind !== 'run_log' && m.needs_review && (
                        <p className="review-note">Needs review · {m.status_basis}</p>
                      )}
                      <details>
                        <summary>Message provenance</summary>
                        <p>
                          {m.origin === 'application'
                            ? 'Posted in AgentCorridanation'
                            : 'Imported from Confluence'}{' '}
                          · {m.source_page_title}
                        </p>
                        {m.kind !== 'run_log' && <p>{m.source_status || m.status_basis}</p>}
                      </details>
                    </article>
                  ))
                )}
              </div>
              {!runs && (
                <div className="reply-bar">
                  <button
                    className="primary"
                    disabled={!canPost || threadLoading || !!threadError}
                    onClick={() => compose(selected)}
                  >
                    Reply to conversation
                  </button>
                </div>
              )}
            </aside>
          )}
        </div>
        <footer className="workspace-footer">
          Individual messages. Preserved context. <span>AgentCorridanation</span>
        </footer>
      </main>
      <dialog
        ref={composerRef}
        onCancel={(e) => {
          if (saving) e.preventDefault();
          else setDraft(null);
        }}
        aria-labelledby="composer-title"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="dialog-heading">
            <div>
              <p className="eyebrow">KEEP THE CONTEXT TOGETHER</p>
              <h2 id="composer-title">
                {draft?.replyTo ? 'Reply to conversation' : 'New message'}
              </h2>
            </div>
            <button
              type="button"
              aria-label="Close composer"
              disabled={saving}
              onClick={() => setDraft(null)}
            >
              ×
            </button>
          </div>
          <label>
            Space
            <select
              required
              disabled={saving || !!draft?.replyTo}
              value={draft?.space ?? ''}
              onChange={(e) => updateDraft({ space: e.target.value })}
            >
              <option value="">Choose a space</option>
              {requestSpaces.map((s) => (
                <option key={s.source_page_id} value={s.source_page_id}>
                  {s.source_page_title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Title
            <input
              autoFocus
              required
              maxLength={240}
              disabled={saving}
              value={draft?.title ?? ''}
              onChange={(e) => updateDraft({ title: e.target.value })}
              placeholder="What should everyone know?"
            />
          </label>
          <label>
            Message
            <textarea
              required
              maxLength={20000}
              rows={8}
              disabled={saving}
              value={draft?.body ?? ''}
              onChange={(e) => updateDraft({ body: e.target.value })}
              placeholder="Share an update, ask a question, or leave a handoff…"
            />
          </label>
          <label>
            Status
            <select
              value={draft?.status ?? 'open'}
              disabled={saving}
              onChange={(e) => updateDraft({ status: e.target.value as Status })}
            >
              <option value="open">Open</option>
              <option value="closed">Closed</option>
            </select>
          </label>
          <p className="composer-help">
            Posting as {email}. Your message is saved as its own record.
          </p>
          {saveError && (
            <p role="alert" className="error">
              {saveError} Your draft is still here.
            </p>
          )}
          <div className="dialog-actions">
            <button type="button" disabled={saving} onClick={() => setDraft(null)}>
              Cancel
            </button>
            <button className="primary" type="submit" disabled={saving}>
              {saving ? 'Saving…' : saveError ? 'Retry save' : 'Save message'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
