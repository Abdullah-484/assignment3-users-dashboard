import React, { useState } from "react";
import { Avatar, Icon, Modal } from "./UI.jsx";
import { preparePhoto } from "../supabase.js";

const fields = [
    ["name", "Full name", "text", 100, true],
    ["role", "Job title", "text", 100, true],
    ["team", "Department", "text", 80, true],
    ["competency", "Key competency", "text", 120, true],
    ["email", "Email address", "email", 160, false],
    ["phone", "Phone number", "tel", 40, false],
    ["location", "Location", "text", 120, false]
];

export function UserForm({ user, onSave, onClose, busy, error })
{
    const [form, setForm] = useState({ ...user, is_public: user?.is_public || false });
    const [skills, setSkills] = useState(Object.entries(user?.skills || {}).map(([name, score], id) => ({ id, name, score })));
    const [photoBusy, setPhotoBusy] = useState(false);
    const [message, setMessage] = useState("");

    function change(name, value)
    {
        setForm(old => ({ ...old, [name]: value, ...(name === "is_public" ? {} : { is_public: false }) }));
    }

    async function photo(event)
    {
        const file = event.target.files[0];
        if (!file) return;
        setPhotoBusy(true);
        setMessage("");
        try { change("avatar_url", await preparePhoto(file)); }
        catch (err) { setMessage(err.message); }
        finally { setPhotoBusy(false); }
    }

    function submit(event)
    {
        event.preventDefault();
        const values = { avatar_url: form.avatar_url || null, is_public: form.is_public };
        for (const [name, label,,, required] of fields)
        {
            values[name] = String(form[name] || "").trim() || null;
            if (required && !values[name]) { setMessage(label + " is required."); return; }
        }
        const names = skills.map(skill => skill.name.trim().toLowerCase());
        if (names.some(name => !name) || new Set(names).size !== names.length)
        {
            setMessage("Use unique skill names.");
            return;
        }
        values.skills = Object.fromEntries(skills.map(skill => [skill.name.trim(), Number(skill.score)]));
        onSave(user?.id ?? null, values);
    }

    return <Modal title={user ? "Edit user profile" : "Add new user"} onClose={onClose} busy={busy || photoBusy} wide>
        <form onSubmit={submit}>
            <div className="photo-editor">
                <Avatar user={form} large />
                <div><label className="upload-button"><Icon name="upload" />{photoBusy ? "Preparing…" : "Change profile picture"}<input type="file" aria-label="Upload profile picture" accept="image/jpeg,image/png,image/webp" onChange={photo} disabled={busy || photoBusy} /></label>
                    {form.avatar_url && <button type="button" className="text-button" onClick={() => change("avatar_url", null)}>Remove photo</button>}</div>
            </div>
            <div className="form-grid">
                {fields.map(([name, label, type, maxLength, required]) => <label key={name}>{label}<input name={name} type={type} value={form[name] || ""} onChange={e => change(name, e.target.value)} maxLength={maxLength} required={required} /></label>)}
            </div>
            <div className="split skill-header"><strong>Skills</strong><button type="button" className="outline-button" disabled={skills.length >= 20} onClick={() => setSkills(old => [...old, { id: Math.max(-1, ...old.map(s => s.id)) + 1, name: "", score: 0 }])}>+ Add skill</button></div>
            {skills.map(skill => <div className="skill-row" key={skill.id}>
                <input aria-label="Skill name" placeholder="Skill" maxLength={60} value={skill.name} onChange={e => setSkills(old => old.map(s => s.id === skill.id ? { ...s, name: e.target.value } : s))} required />
                <input aria-label="Skill score" type="number" min="0" max="100" step="1" value={skill.score} onChange={e => setSkills(old => old.map(s => s.id === skill.id ? { ...s, score: e.target.value } : s))} required />
                <button type="button" className="icon-button danger" aria-label="Remove skill" onClick={() => setSkills(old => old.filter(s => s.id !== skill.id))}><Icon name="trash" /></button>
            </div>)}
            <label className="publish"><input type="checkbox" checked={form.is_public} onChange={e => change("is_public", e.target.checked)} /><span>Show in public directory<small>Only publish fictional profiles or information you have permission to share.</small></span></label>
            {(message || error) && <p role="alert" className="error-message">{message || error}</p>}
            <div className="modal-actions"><button className="outline-button" type="button" onClick={onClose} disabled={busy || photoBusy}>Cancel</button><button className="primary" disabled={busy || photoBusy}>{busy ? "Saving…" : user ? "Save changes" : "Create user"}</button></div>
        </form>
    </Modal>;
}
