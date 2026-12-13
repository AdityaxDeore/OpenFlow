"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { auth, useAccount } from "@/lib/account";

export default function AccountPage() {
  const { user, loading } = useAccount();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!auth || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } = await auth.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin + "/account" },
      });
      setMessage(error ? error.message : "Check your inbox and open the sign-in link in this browser.");
    } catch {
      setMessage("We couldn’t send the sign-in link. Please try again.");
    } finally { setBusy(false); }
  }
  async function provider(action: "github" | "logout") {
    if (!auth || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const { error } = action === "logout"
        ? await auth.auth.signOut({ scope: "local" })
        : await auth.auth.signInWithOAuth({ provider: "github", options: { redirectTo: window.location.origin + "/account" } });
      setMessage(error?.message ?? "");
    } catch {
      setMessage(action === "logout"
        ? "We couldn’t sign you out. Please try again."
        : "We couldn’t start GitHub sign-in. Please try again.");
    } finally { setBusy(false); }
  }
  return <main className="wrap narrow"><h1>{user ? "Your account" : "Sign in to OpenFlow"}</h1>
    {loading ? <p>Checking session…</p> : !auth ? <p>Account sign-in is awaiting setup. <Link href="/dashboard">Continue with guest practice</Link>.</p> : user ? <>
      <p>Signed in as <strong>{user.email ?? user.user_metadata.user_name}</strong>.</p>
      <p><Link href="/dashboard">Open my dashboard →</Link></p>
      <button disabled={busy} onClick={() => provider("logout")}>Sign out of this browser</button>
    </> : <><p>Save your exercises across devices and pick up where you left off.</p>
      <form className="signin" onSubmit={submit}><label htmlFor="email">Email address</label>
        <input id="email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
        <button disabled={busy}>Email me a sign-in link</button>
      </form>
      {process.env.NEXT_PUBLIC_GITHUB_SIGN_IN === "true" && <button className="secondary" disabled={busy} onClick={() => provider("github")}>Continue with GitHub</button>}
      <p><Link href="/dashboard">Practice as a guest</Link></p>
    </>}<p role="status" aria-atomic="true">{message}</p></main>;
}
