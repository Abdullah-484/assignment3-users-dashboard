import React, { useState, useRef } from "react";
import { Avatar, Icon, Modal } from "./UI.jsx";
import { preparePhoto } from "../supabase.js";

export function UserForm({ user, onSave, onClose, busy, error })
{
    const [form, setForm] = useState(user ? { ...user } :
    {
        name: "",
        role: "",
        team: "",
        competency: "",
        email: "",
        phone: "",
        location: "",
        avatar_url: null,
        skills: {},
        is_public: false
    });
    const [skills, setSkills] = useState(() => Object.entries(form.skills || {}).map(([name, score], index) => (
    {
        id: index + 1,
        name,
        score
    })));
    const nextSkill = useRef(skills.length + 1);
    const [photoBusy, setPhotoBusy] = useState(false);
    const [localError, setLocalError] = useState("");
    const [photoName, setPhotoName] = useState("");
    const update = (field, value) =>
    {
        setForm(previous => (
        {
            ...previous,
            [field]: value,
            ...(["name", "email", "phone", "location", "avatar_url"].includes(field) && value !== previous[field] ? { is_public: false } : {})
        }));
    };

    async function changePhoto(event)
    {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        setPhotoBusy(true);
        setLocalError("");
        try
        {
            const photo = await preparePhoto(file);
            update("avatar_url", photo);
            setPhotoName(file.name);
        }
        catch (error)
        {
            setLocalError(error.message || "The picture could not be prepared.");
        }
        finally
        {
            setPhotoBusy(false);
        }
    }

    function submit(event)
    {
        event.preventDefault();
        setLocalError("");
        const name = form.name.trim(), role = form.role.trim(), team = form.team.trim(), competency = form.competency.trim();
        if (!name || !role || !team || !competency)
        {
            setLocalError("Fill all required profile details.");
            return;
        }
        const seen = new Set();
        const entries = [];
        for (const skill of skills)
        {
            const label = skill.name.trim();
            const score = Number(skill.score);
            if (!label || seen.has(label.toLowerCase()) || String(skill.score).trim() === "" || !Number.isInteger(score) || score < 0 || score > 100)
            {
                setLocalError("Use unique skill names and whole numbers from 0 to 100.");
                return;
            }
            seen.add(label.toLowerCase());
            entries.push([label, score]);
        }
        onSave(user?.id ?? null,
        {
            name, role, team, competency,
            email: form.email?.trim() || null,
            phone: form.phone?.trim() || null,
            location: form.location?.trim() || null,
            avatar_url: form.avatar_url || null,
            skills: Object.fromEntries(entries),
            is_public: form.is_public
        });
    }

    const fields = [
        ["name", "Full name", "text", 100, true],
        ["role", "Job title", "text", 100, true],
        ["team", "Department", "text", 80, true],
        ["competency", "Key competency", "text", 120, true],
        ["email", "Email address", "email", 160, false],
        ["phone", "Phone number", "tel", 40, false],
        ["location", "Location", "text", 120, false]
    ];
    return <Modal title={user ? "Edit user profile" : "Add new user"} subtitle={user ? "Update user #" + user.id : "A unique user ID is generated automatically."} busy={busy || photoBusy} onClose={onClose} wide>
        <form onSubmit={submit}>
            <div className="photo-editor">
                <Avatar user={form} large />
                <div>
                    <label className="upload-button"><Icon name="upload" size={17} /> {photoBusy ? "Preparing photo…" : "Change profile picture"}
                        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={changePhoto} disabled={busy || photoBusy} aria-label="Upload profile picture" />
                    </label>
                    <p className="small">{photoName || "JPG, PNG or WebP · up to 8 MB"}</p>
                    {form.avatar_url && <button className="text-button" type="button" disabled={busy || photoBusy} onClick={() => { update("avatar_url", null); setPhotoName(""); }}>Remove picture</button>}
                </div>
            </div>
            <div className="form-grid">
                {fields.map(([field, label, type, maxLength, required]) => <label key={field}>{label}{required && <span className="required"> *</span>}
                    <input name={field} type={type} maxLength={maxLength} required={required} value={form[field] ?? ""} onChange={event => update(field, event.target.value)} disabled={busy} />
                </label>)}
            </div>
            <div className="split skill-header">
                <strong>Skills</strong>
                <button type="button" className="outline-button" disabled={busy || skills.length >= 20} onClick={() => setSkills(previous => [...previous, { id: nextSkill.current++, name: "", score: "" }])}><Icon name="plus" size={15} /> Add skill</button>
            </div>
            {skills.map(skill => <div className="skill-row" key={skill.id}>
                <input aria-label="Skill name" placeholder="Skill name" required maxLength={60} value={skill.name} onChange={event => setSkills(previous => previous.map(item => item.id === skill.id ? { ...item, name: event.target.value } : item))} disabled={busy} />
                <input aria-label="Skill score" placeholder="0–100" type="number" min="0" max="100" step="1" required value={skill.score} onChange={event => setSkills(previous => previous.map(item => item.id === skill.id ? { ...item, score: event.target.value } : item))} disabled={busy} />
                <button type="button" className="icon-button danger" aria-label={"Remove " + (skill.name || "skill")} disabled={busy} onClick={() => setSkills(previous => previous.filter(item => item.id !== skill.id))}><Icon name="trash" size={17} /></button>
            </div>)}
            <label className="publish"><input type="checkbox" checked={form.is_public} onChange={event => update("is_public", event.target.checked)} disabled={busy} /><span>Show in public directory <small>Only fictional profiles and contact details should be made public.</small></span></label>
            {(localError || error) && <p role="alert" className="error-message">{localError || error}</p>}
            <div className="modal-actions">
                <button type="button" className="outline-button" disabled={busy || photoBusy} onClick={onClose}>Cancel</button>
                <button type="submit" className="primary" disabled={busy || photoBusy}>{busy ? "Saving…" : user ? "Save changes" : "Create user"}</button>
            </div>
        </form>
    </Modal>;
}
