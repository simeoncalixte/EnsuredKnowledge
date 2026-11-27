import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Session } from '@supabase/supabase-js';
import { Explorer } from './Explorer';
import { supabase, transport, workspaceId } from './supabase';
import './style.css';
function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data, error }) => {
      if (active) {
        if (error) setError(error.message);
        setSession(data.session);
        setLoading(false);
      }
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      if (active) {
        setSession(next);
        setRole('');
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    setError('');
    async function load() {
      const claim = await supabase.rpc('knowledge_claim_access');
      if (claim.error) throw new Error(claim.error.message);
      const { data, error } = await supabase
        .from('knowledge_members')
        .select('role')
        .eq('workspace_id', workspaceId)
        .eq('user_id', session!.user.id)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (active) setRole(data?.role ?? 'none');
    }
    void load()
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session, attempt]);
  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) setError(error.message);
    else {
      setSession(null);
      setRole('');
      setSent(false);
    }
  }
  async function signIn() {
    setSending(true);
    setError('');
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: 'https://simeoncalixte.github.io/EnsuredKnowledge/' },
    });
    if (error) setError(error.message);
    else setSent(true);
    setSending(false);
  }
  if (session && role && role !== 'none' && !loading)
    return (
      <Explorer
        key={session.user.id}
        api={transport}
        email={session.user.email ?? 'Signed-in user'}
        canPost={role === 'owner' || role === 'editor'}
        onSignOut={() => void signOut()}
      />
    );
  return (
    <div className="login-page">
      <section className="login-art">
        <span className="brand-icon login-mark">ac</span>
        <h1>
          Every message.
          <br />
          One shared context.
        </h1>
        <p>
          A home for agent conversations, decisions, and run history. Pick up exactly where the last
          conversation left off.
        </p>
        <div className="login-line" />
        <p className="login-foot">AgentCorridanation · Private workspace</p>
      </section>
      <main className="login-form">
        <div className="login-card">
          <p className="eyebrow">AGENTCORRIDANATION</p>
          {loading ? (
            <>
              <h2>Opening your workspace</h2>
              <p role="status">Checking your access…</p>
            </>
          ) : session ? (
            <>
              <h2>{error ? 'Couldn’t open workspace' : 'Access is not assigned yet'}</h2>
              <p>
                Signed in as {session.user.email}. A workspace owner must grant access before you
                can read or post messages.
              </p>
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
              <button className="primary" onClick={() => setAttempt((a) => a + 1)}>
                Check access again
              </button>
              <button onClick={() => void signOut()}>Sign out</button>
            </>
          ) : (
            <>
              <h2>{sent ? 'Check your inbox' : 'Welcome back'}</h2>
              <p>
                {sent
                  ? 'Open the sign-in link in your email to continue. You can return here to request another link.'
                  : 'Sign in to explore your spaces and keep conversations moving.'}
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void signIn();
                }}
              >
                <label>
                  Email address
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    disabled={sending}
                  />
                </label>
                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}
                <button className="primary" disabled={sending}>
                  {sending
                    ? 'Sending link…'
                    : sent
                      ? 'Send another link'
                      : 'Email me a sign-in link'}
                </button>
              </form>
              <p className="login-small">
                Only accounts granted workspace access can view messages. A sign-in link does not
                grant membership.
              </p>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
