import React, { useState } from "react";
import { Modal } from "./UI.jsx";
import { db } from "../supabase.js";

export function Login({ onClose })
{
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    async function submit(event)
    {
        event.preventDefault();
        setBusy(true);
        setMessage("");
        try
        {
            const response = await db.auth.signInWithPassword({ email: email.trim(), password });
            if (response.error) throw response.error;
            const check = await db.from("dashboard_admins").select("user_id").eq("user_id", response.data.user.id).maybeSingle();
            if (check.error || !check.data)
            {
                await db.auth.signOut();
                setMessage("This account does not have administrator permission.");
            }
        }
        catch
        {
            setMessage("Unable to sign in. Check email and password.");
        }
        finally
        {
            setPassword("");
            setBusy(false);
        }
    }
    async function reset()
    {
        if (!email.trim()) { setMessage("Enter your account email first."); return; }
        setBusy(true);
        const result = await db.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname });
        setMessage(result.error ? "Unable to send reset link. Please retry later." : "If registered, a reset link has been sent to your email.");
        setBusy(false);
    }
    return <Modal title="Administrator sign in" subtitle="Sign in to manage users and training." onClose={onClose} busy={busy}>
        <form onSubmit={submit}>
            <label>Email<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} /></label>
            <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
            {message && <p role="status" className="form-message">{message}</p>}
            <button className="primary full" type="submit" disabled={busy}>{busy ? "Please wait…" : "Sign in"}</button>
            <button className="text-button full" type="button" disabled={busy} onClick={reset}>Set or reset password</button>
        </form>
    </Modal>;
}

export function ResetPassword({ onClose })
{
    const [password, setPassword] = useState("");
    const [confirmation, setConfirmation] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    async function submit(event)
    {
        event.preventDefault();
        if (password !== confirmation) { setMessage("Passwords do not match."); return; }
        setBusy(true);
        const result = await db.auth.updateUser({ password });
        setPassword("");
        setConfirmation("");
        setBusy(false);
        if (result.error) setMessage("Unable to save the password. Request a new reset link.");
        else onClose();
    }
    return <Modal title="Set your password" subtitle="Use at least 12 characters." onClose={onClose} busy={busy}>
        <form onSubmit={submit}>
            <label>New password<input type="password" minLength={12} required autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} /></label>
            <label>Confirm password<input type="password" minLength={12} required autoComplete="new-password" value={confirmation} onChange={event => setConfirmation(event.target.value)} /></label>
            {message && <p className="error-message">{message}</p>}<button type="submit" className="primary full" disabled={busy}>Save password</button>
        </form>
    </Modal>;
}
