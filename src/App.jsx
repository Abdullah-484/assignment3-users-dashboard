import React, { useState, useEffect, useRef } from "react";
import { db, getDashboard, saveUser, saveTraining, deleteUser, deleteTraining, preparePhoto } from "./supabase.js";

const EMPTY = 
{
    users: [],
    goals: []
};
const iconPaths =
{
    dashboard: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
    users: "M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M20 21v-2a4 4 0 0 0-3-3.9 M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M17 4a4 4 0 0 1 0 7",
    training: "M4 19V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14 M4 19a2 2 0 0 1 2-2h14 M4 19a2 2 0 0 0 2 2h14 M8 7h8 M8 11h6",
    plus: "M12 5v14 M5 12h14",
    search: "M15.5 15.5 21 21 M10.5 17a6.5 6.5 0 1 1 0-13 6.5 6.5 0 0 1 0 13",
    shield: "M12 3 20 6v6c0 4.8-4.7 8.2-8 10-3.3-1.8-8-5.2-8-10V6z M8.5 12l2.5 2.5 4.5-5",
    refresh: "M20 11a8 8 0 1 0-2 6 M20 4v7h-7",
    arrow: "M5 12h14m-5-5 5 5-5 5",
    edit: "M12 20h9 M16.5 3.5l4 4L8 20H4v-4z",
    trash: "M3 6h18 M8 6V4h8v2 M5 6l1 14h12l1-14 M10 10v6 M14 10v6",
    mail: "M3 5h18v14H3z M3 6l9 7 9-7",
    location: "M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12 M12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4",
    phone: "M5 3 9 7l-2 3c2 4 4 6 7 7l3-2 4 4-2 2C10 21 3 14 3 5z",
    clock: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 7v5l4 2",
    check: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M8 12l3 3 5-6",
    team: "M3 3h18v18H3z M7 7h3 M14 7h3 M7 11h3 M14 11h3 M10 21v-6h4v6",
    upload: "M12 16V3 M7 8l5-5 5 5 M4 15v6h16v-6",
    close: "M6 6l12 12 M18 6 6 18",
    logout: "M10 17l5-5-5-5 M15 12H3 M12 3h8v18h-8"
};

function Icon({ name, size = 19 })
{
    return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
        <path d={iconPaths[name]} />
    </svg>;
}

function safePhoto(value)
{
    if (!value) return "";
    if (value.length <= 180000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value)) return value;
    try
    {
        const url = new URL(value);
        if (url.protocol === "https:" && url.hostname === "randomuser.me" && url.pathname.startsWith("/api/portraits/") && !url.username && !url.password && !url.port)
            return url.href;
    }
    catch {}
    return "";
}

function Avatar({ user, large = false })
{
    const [broken, setBroken] = useState(false);
    const url = safePhoto(user.avatar_url);
    useEffect(() => setBroken(false), [url]);
    const initials = (user.name || "?").trim().split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
    return <div className={"avatar" + (large ? " large" : "")}>
        {url && !broken ? <img src={url} alt={user.name + " profile"} onError={() => setBroken(true)} referrerPolicy="no-referrer" /> : initials}
    </div>;
}

function Progress({ value })
{
    return <div className="progress-track" role="progressbar" aria-label="Training completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Number(value)}>
        <span style={{ width: Math.max(0, Math.min(100, Number(value) || 0)) + "%" }} />
    </div>;
}

function Modal({ title, subtitle, children, onClose, busy = false, wide = false })
{
    const dialog = useRef(null);
    useEffect(() =>
    {
        dialog.current.showModal();
        return () =>
        {
            if (dialog.current?.open) dialog.current.close();
        };
    }, []);
    return <dialog ref={dialog} className={wide ? "modal wide" : "modal"} aria-label={title} onCancel={event =>
    {
        event.preventDefault();
        if (!busy) onClose();
    }}>
        <div className="modal-heading">
            <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
            <button className="icon-button" aria-label="Close dialog" disabled={busy} onClick={onClose}><Icon name="close" /></button>
        </div>
        {children}
    </dialog>;
}

function UserCard({ user, goals, admin, onView, onEdit, onDelete })
{
    const done = goals.filter(goal => goal.progress === 100).length;
    const percent = goals.length ? Math.round(goals.reduce((sum, goal) => sum + goal.progress, 0) / goals.length) : 0;
    return <article className="user-card">
        <div className="card-meta">
            <span className="user-id">ID #{user.id}</span>
            <span className={"visibility " + (user.is_public ? "public" : "private")}>
                <span className="status-dot" />{user.is_public ? "Demo profile" : "Private"}
            </span>
        </div>
        <Avatar user={user} />
        <h3>{user.name}</h3>
        <p className="job-title">{user.role}</p>
        <span className="department-tag">{user.team}</span>
        <div className="contact-list">
            {user.email && <span><Icon name="mail" size={15} />{user.email}</span>}
            {user.phone && <span><Icon name="phone" size={15} />{user.phone}</span>}
            {user.location && <span><Icon name="location" size={15} />{user.location}</span>}
            {!user.email && !user.phone && !user.location && <span><Icon name="mail" size={15} />Contact details not added</span>}
        </div>
        <div className="card-progress">
            <div className="split"><span>Training progress</span><strong>{goals.length ? percent + "%" : "—"}</strong></div>
            <Progress value={percent} />
            <div className="split small"><span>{goals.length - done} in progress</span><span>{done} completed</span></div>
        </div>
        <div className="card-actions">
            <button className="outline-button view-button" onClick={onView}>View profile <Icon name="arrow" size={16} /></button>
            {admin && <>
                <button className="icon-button outline-button" aria-label={"Edit " + user.name} title="Edit profile" onClick={onEdit}><Icon name="edit" size={17} /></button>
                <button className="icon-button danger" aria-label={"Delete " + user.name} title="Delete user" onClick={onDelete}><Icon name="trash" size={17} /></button>
            </>}
        </div>
    </article>;
}

function UserForm({ user, onSave, onClose, busy, error })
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
            <label className="publish"><input type="checkbox" checked={form.is_public} onChange={event => update("is_public", event.target.checked)} disabled={busy} /><span>Show in public demo <small>Only fictional profiles and contact details should be made public.</small></span></label>
            {(localError || error) && <p role="alert" className="error-message">{localError || error}</p>}
            <div className="modal-actions">
                <button type="button" className="outline-button" disabled={busy || photoBusy} onClick={onClose}>Cancel</button>
                <button type="submit" className="primary" disabled={busy || photoBusy}>{busy ? "Saving…" : user ? "Save changes" : "Create user"}</button>
            </div>
        </form>
    </Modal>;
}

function Profile({ user, goals, admin, onEdit, onDelete, onAssign, onGoal, onClose })
{
    return <Modal title="User profile" subtitle={"User ID #" + user.id} onClose={onClose} wide>
        <div className="profile-heading">
            <Avatar user={user} large />
            <div><h2>{user.name}</h2><p>{user.role} · {user.team}</p><span className="department-tag">{user.is_public ? "Demo profile" : "Private profile"}</span></div>
        </div>
        <div className="profile-details">
            {[
                ["Email", user.email],
                ["Phone", user.phone],
                ["Location", user.location],
                ["Key competency", user.competency]
            ].map(([label, value]) => <div key={label}><span>{label}</span><strong>{value || "Not provided"}</strong></div>)}
        </div>
        <h3 className="section-title">Skills</h3>
        {Object.entries(user.skills || {}).length ? <div className="profile-skills">
            {Object.entries(user.skills).map(([label, value]) => <div key={label}><div className="split"><span>{label}</span><strong>{value}%</strong></div><Progress value={value} /></div>)}
        </div> : <p className="muted">No skills added.</p>}
        <div className="split section-title"><h3>Assigned training ({goals.length})</h3><button className="text-button" onClick={onAssign}>+ Assign training</button></div>
        <div className="profile-goals">
            {goals.length ? goals.map(goal => <TrainingCard key={goal.id} goal={goal} onClick={() => onGoal(goal)} />) : <p className="muted">No training assigned.</p>}
        </div>
        <div className="modal-actions">
            {admin && <><button className="danger" onClick={onDelete}><Icon name="trash" size={17} /> Delete user</button><button className="primary" onClick={onEdit}><Icon name="edit" size={17} /> Edit profile</button></>}
            <button className="outline-button" onClick={onClose}>Close</button>
        </div>
    </Modal>;
}

function TrainingCard({ goal, onClick })
{
    return <button className="training-card" onClick={onClick}>
        <div className="split"><span className={"kind " + goal.kind.toLowerCase()}>{goal.kind}</span><span className="small">{goal.due_date || "No deadline"}</span></div>
        <h3>{goal.title}</h3><p>{goal.description}</p>
        <div className="split small"><span>{goal.progress === 100 ? "Completed" : "In progress"}</span><strong>{goal.progress}%</strong></div>
        <Progress value={goal.progress} />
    </button>;
}

function TrainingForm({ goal, userId, users, busy, error, onSave, onClose })
{
    const [form, setForm] = useState(goal ? { ...goal } :
    {
        staff_id: userId ?? users[0]?.id ?? "",
        title: "",
        kind: "Course",
        description: "",
        due_date: "",
        minutes: 20,
        progress: 0,
        is_public: false
    });
    const field = (name, value) => setForm(previous => ({ ...previous, [name]: value }));
    const [localError, setLocalError] = useState("");
    function submit(event)
    {
        event.preventDefault();
        if (!form.title.trim() || !form.description.trim() || !users.some(user => user.id === Number(form.staff_id)))
        {
            setLocalError("Provide valid training details and select a user.");
            return;
        }
        onSave(goal?.id ?? null,
        {
            staff_id: Number(form.staff_id),
            title: form.title.trim(),
            kind: form.kind,
            description: form.description.trim(),
            due_date: form.due_date,
            minutes: Number(form.minutes),
            progress: Number(form.progress),
            is_public: form.is_public && Boolean(users.find(user => user.id === Number(form.staff_id))?.is_public)
        });
    }
    return <Modal title={goal ? "Edit training" : "Assign training"} onClose={onClose} busy={busy}>
        <form onSubmit={submit}>
            <label>User<select value={form.staff_id} onChange={event => field("staff_id", Number(event.target.value))} required>
                <option value="" disabled>Select user</option>
                {users.map(user => <option key={user.id} value={user.id}>{user.name} (#{user.id})</option>)}
            </select></label>
            <label>Training title<input value={form.title} onChange={event => field("title", event.target.value)} maxLength={120} required /></label>
            <div className="form-grid">
                <label>Resource type<select value={form.kind} onChange={event => field("kind", event.target.value)}><option>Course</option><option>Article</option><option>Video</option></select></label>
                <label>Due date<input type="date" value={form.due_date} onChange={event => field("due_date", event.target.value)} required /></label>
            </div>
            <label>Description<textarea rows="3" value={form.description} onChange={event => field("description", event.target.value)} maxLength={400} required /></label>
            <label>Estimated minutes<input type="number" value={form.minutes} onChange={event => field("minutes", event.target.value)} min="1" max="1000" required /></label>
            <label>Progress <strong>{form.progress}%</strong><input type="range" min="0" max="100" step="1" value={form.progress} onChange={event => field("progress", Number(event.target.value))} /></label>
            <label className="publish"><input type="checkbox" checked={form.is_public && Boolean(users.find(user => user.id === Number(form.staff_id))?.is_public)} disabled={!users.find(user => user.id === Number(form.staff_id))?.is_public} onChange={event => field("is_public", event.target.checked)} /> Share fictional training in demo</label>
            {(localError || error) && <p className="error-message" role="alert">{localError || error}</p>}
            <div className="modal-actions"><button type="button" className="outline-button" disabled={busy} onClick={onClose}>Cancel</button><button className="primary" type="submit" disabled={busy}>{busy ? "Saving…" : goal ? "Save changes" : "Assign training"}</button></div>
        </form>
    </Modal>;
}

function TrainingDetail({ goal, user, admin, onEdit, onDelete, onClose })
{
    return <Modal title={goal.title} subtitle={goal.kind + " · " + (user?.name || "User")} onClose={onClose}>
        <p className="description">{goal.description}</p>
        <div className="profile-details"><div><span>Due date</span><strong>{goal.due_date}</strong></div><div><span>Duration</span><strong>{goal.minutes} minutes</strong></div></div>
        <div className="split section-title"><strong>Completion</strong><strong>{goal.progress}%</strong></div><Progress value={goal.progress} />
        <div className="modal-actions">{admin && <><button className="danger" onClick={onDelete}><Icon name="trash" size={17} /> Delete</button><button className="primary" onClick={onEdit}><Icon name="edit" size={17} /> Edit training</button></>}<button className="outline-button" onClick={onClose}>Close</button></div>
    </Modal>;
}

function Login({ onClose, onLogin })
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
            else onLogin();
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
    return <Modal title="Administrator sign in" subtitle="Use the existing authorized Supabase account." onClose={onClose} busy={busy}>
        <form onSubmit={submit}>
            <label>Email<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} /></label>
            <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} /></label>
            {message && <p role="status" className="form-message">{message}</p>}
            <button className="primary full" type="submit" disabled={busy}>{busy ? "Please wait…" : "Sign in"}</button>
            <button className="text-button full" type="button" disabled={busy} onClick={reset}>Set or reset password</button>
        </form>
    </Modal>;
}

function ResetPassword({ onClose })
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

function Stat({ label, value, detail, icon, tone })
{
    return <article className="stat-card"><div className="split"><span>{label}</span><span className={"stat-icon " + tone}><Icon name={icon} size={21} /></span></div><strong>{value}</strong><p>{detail}</p></article>;
}

export default function App()
{
    const [access, setAccess] = useState("checking");
    const [data, setData] = useState(EMPTY);
    const [status, setStatus] = useState("loading");
    const [realtime, setRealtime] = useState(false);
    const [section, setSection] = useState("overview");
    const [search, setSearch] = useState("");
    const [team, setTeam] = useState("all");
    const [visibility, setVisibility] = useState("all");
    const [sort, setSort] = useState("id");
    const [modal, setModal] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [reload, setReload] = useState(0);
    const accessRef = useRef("checking");
    const sessionRef = useRef(null);
    const requestRef = useRef(0);
    const pending = useRef(null);
    const recovery = useRef(new URLSearchParams(location.hash.slice(1)).get("type") === "recovery");
    const admin = access === "admin";

    // useEffect observes authentication and checks the server-side allowlist.
    useEffect(() =>
    {
        let alive = true, version = 0;
        const { data: listener } = db.auth.onAuthStateChange((event, session) =>
        {
            if (event === "PASSWORD_RECOVERY") recovery.current = true;
            const userId = session?.user?.id ?? null;
            if (event !== "PASSWORD_RECOVERY" && sessionRef.current === userId && accessRef.current !== "checking") return;
            sessionRef.current = userId;
            const current = ++version;
            accessRef.current = "checking";
            requestRef.current++;
            setAccess("checking");
            setData(EMPTY);
            setStatus("loading");
            setTimeout(async () =>
            {
                let next = "guest";
                if (session)
                {
                    try
                    {
                        const check = await db.from("dashboard_admins").select("user_id").eq("user_id", userId).maybeSingle();
                        if (!check.error && check.data) next = "admin";
                    }
                    catch {}
                }
                if (!alive || current !== version) return;
                accessRef.current = next;
                setAccess(next);
                if (next === "admin" && recovery.current)
                {
                    recovery.current = false;
                    pending.current = null;
                    setModal({ type: "reset" });
                }
                else if (next === "admin")
                {
                    const nextModal = pending.current;
                    pending.current = null;
                    setModal(previous => nextModal || (previous?.type === "login" ? null : previous));
                }
                else
                {
                    setModal(previous => previous?.type === "login" ? previous : null);
                }
            }, 0);
        });
        return () =>
        {
            alive = false;
            listener.subscription.unsubscribe();
        };
    }, []);

    // READ and Realtime: subscribe to the existing database and refresh on changes.
    useEffect(() =>
    {
        if (access === "checking") return;
        let alive = true;
        async function load()
        {
            const current = ++requestRef.current;
            try
            {
                const result = await getDashboard(admin);
                if (alive && current === requestRef.current)
                {
                    setData(result);
                    setStatus("ready");
                }
            }
            catch
            {
                if (alive && current === requestRef.current)
                {
                    setStatus("error");
                }
            }
        }
        load();
        const channel = db.channel("skilltrack-users-" + access + "-" + Math.random().toString(36).slice(2))
            .on("postgres_changes", { event: "*", schema: "public", table: "education_staff" }, load)
            .on("postgres_changes", { event: "*", schema: "public", table: "education_goals" }, load)
            .subscribe(state =>
            {
                if (alive) setRealtime(state === "SUBSCRIBED");
                if (alive && state === "SUBSCRIBED") load();
            });
        const timer = setInterval(load, 20000);
        window.addEventListener("focus", load);
        return () =>
        {
            alive = false;
            clearInterval(timer);
            window.removeEventListener("focus", load);
            db.removeChannel(channel);
            setRealtime(false);
        };
    }, [access, reload]);

    useEffect(() =>
    {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(""), 4500);
        return () => clearTimeout(timer);
    }, [notice]);

    // Guest users only see explicitly published demonstration data.
    const users = access === "checking" ? [] : data.users.filter(user => admin || user.is_public);
    const ids = new Set(users.map(user => user.id));
    const goals = data.goals.filter(goal => ids.has(goal.staff_id) && (admin || goal.is_public));
    const teams = [...new Set(users.map(user => user.team))].sort();
    const done = goals.filter(goal => goal.progress === 100).length;
    const completion = goals.length ? Math.round(done / goals.length * 100) : 0;
    const query = search.trim().toLowerCase();
    const filtered = users.filter(user =>
        (team === "all" || user.team === team) &&
        (visibility === "all" || (visibility === "public" ? user.is_public : !user.is_public)) &&
        [user.id, user.name, user.role, user.team, user.email, user.location].some(value => String(value ?? "").toLowerCase().includes(query))
    ).sort((a, b) => sort === "name" ? a.name.localeCompare(b.name) : sort === "team" ? a.team.localeCompare(b.team) || a.name.localeCompare(b.name) : a.id - b.id);
    const userGoals = id => goals.filter(goal => goal.staff_id === id);

    function open(next, requiresAdmin = false)
    {
        if (busy) return;
        setError("");
        if (requiresAdmin && !admin)
        {
            pending.current = next;
            setModal({ type: "login" });
        }
        else setModal(next);
    }
    function close()
    {
        if (busy) return;
        pending.current = null;
        setError("");
        setModal(null);
    }
    function go(next)
    {
        setSection(next);
        setSearch("");
        setTeam("all");
        setVisibility("all");
    }
    function refresh()
    {
        setReload(value => value + 1);
    }
    async function mutation(action, success)
    {
        if (!admin || busy) return;
        setBusy(true);
        setError("");
        try
        {
            await action();
            // Only show the success state while the administrator session remains active.
            if (accessRef.current === "admin")
            {
                setModal(null);
                setNotice(success);
                setSearch("");
                setTeam("all");
                setVisibility("all");
                refresh();
            }
        }
        catch
        {
            if (accessRef.current === "admin") setError("Unable to save this change. Refresh the data and try again.");
        }
        finally
        {
            setBusy(false);
        }
    }
    async function signOut()
    {
        if (busy) return;
        accessRef.current = "checking";
        requestRef.current++;
        setAccess("checking");
        setData(EMPTY);
        setModal(null);
        pending.current = null;
        const result = await db.auth.signOut({ scope: "local" });
        if (result.error)
        {
            setNotice("Sign out failed. Reload to retry.");
            setAccess("guest");
            accessRef.current = "guest";
        }
    }

    const selectedUser = modal?.userId != null ? users.find(user => user.id === modal.userId) : null;
    const selectedGoal = modal?.goalId != null ? goals.find(goal => goal.id === modal.goalId) : null;
    const statsReady = status === "ready";
    return <div className="shell">
        <aside className="sidebar">
            <a className="brand" href="#overview" onClick={() => go("overview")}><span className="logo"><i /><i /><i /></span>SkillTrack<span className="brand-dot">.</span></a>
            <p className="menu-label">WORKSPACE</p>
            <nav className="side-nav" aria-label="Dashboard navigation">
                {[
                    ["overview", "dashboard", "Overview"],
                    ["users", "users", "User directory"],
                    ["training", "training", "Training board"]
                ].map(([name, icon, label]) => <button key={name} className={section === name ? "nav-active" : ""} onClick={() => go(name)} aria-current={section === name ? "page" : undefined}><Icon name={icon} />{label}</button>)}
            </nav>
            <div className="side-divider" />
            <p className="menu-label">MANAGEMENT</p>
            <button className="side-action" onClick={() => open({ type: "user-form" }, true)}><Icon name="plus" /> Add user</button>
            <button className="side-action" onClick={() => open({ type: "training-form" }, true)}><Icon name="training" /> Assign training</button>
            <div className="sidebar-bottom"><span className="workspace-icon"><Icon name="shield" /></span><div><strong>User workspace</strong><small>{admin ? "Administrator access" : "Guest preview"}</small></div></div>
        </aside>
        <div className="main-shell">
            <header className="topbar">
                <span className="breadcrumb">Workspace <span>/</span> <strong>{section === "training" ? "Training" : section === "users" ? "Users" : "Dashboard"}</strong></span>
                <label className="search"><Icon name="search" /><input type="search" aria-label="Search users" placeholder="Search by name, ID or department…" value={search} onChange={event => setSearch(event.target.value)} /></label>
                <div className="header-right"><span className={"connection " + (status === "error" ? "offline" : "")}><i />{status === "error" ? "Offline" : realtime ? "Live sync" : status === "loading" ? "Connecting" : "Connected"}</span><span className="account-mark">{admin ? "A" : "G"}</span><button className="outline-button" disabled={access === "checking" || busy} onClick={() => admin ? signOut() : open({ type: "login" })}>{admin ? "Sign out" : "Admin sign in"}</button></div>
            </header>
            <main className="workspace" id="overview">
                <section className="page-intro">
                    <div><p className="eyebrow">PEOPLE & DEVELOPMENT</p><h1>{section === "training" ? "Training management" : "User management"}</h1><p>Manage profiles, update user details and keep your team’s development in view.</p></div>
                    <div className="hero-actions"><button className="outline-button" onClick={() => open({ type: "training-form" }, true)}><Icon name="plus" size={17} /> Assign training</button><button className="primary" onClick={() => open({ type: "user-form" }, true)}><Icon name="plus" size={17} /> Add user</button></div>
                </section>
                <section className="stats" aria-label="Dashboard statistics">
                    <Stat label="Total users" value={statsReady ? users.length : "—"} detail="Registered profiles" icon="users" tone="mint" />
                    <Stat label="Departments" value={statsReady ? teams.length : "—"} detail="Across the workspace" icon="team" tone="blue" />
                    <Stat label="Active training" value={statsReady ? goals.length - done : "—"} detail="Goals in progress" icon="clock" tone="amber" />
                    <Stat label="Completion rate" value={statsReady ? completion + "%" : "—"} detail={done + " training goals completed"} icon="check" tone="mint" />
                </section>
                <section className="board" aria-label={section === "training" ? "Training board" : "User directory"}>
                    <div className="board-heading"><div><h2>{section === "training" ? "Training board" : "User directory"}</h2><p>{statsReady ? filtered.length + " of " + users.length + " users" : "Loading workspace…"}</p></div><button className="outline-button" onClick={refresh}><Icon name="refresh" size={17} /> Refresh</button></div>
                    <div className="filters">
                        <div className="team-tabs" aria-label="Department filters">
                            <button className={team === "all" ? "selected" : ""} onClick={() => setTeam("all")}>All departments <span>{users.length}</span></button>
                            {teams.map(name => <button key={name} className={team === name ? "selected" : ""} onClick={() => setTeam(name)}>{name} <span>{users.filter(user => user.team === name).length}</span></button>)}
                        </div>
                        <div className="filter-selects">
                            {admin && <label><span className="sr-only">Visibility</span><select value={visibility} onChange={event => setVisibility(event.target.value)}><option value="all">All profiles</option><option value="public">Public demo</option><option value="private">Private</option></select></label>}
                            <label><span className="sr-only">Sort users</span><select value={sort} onChange={event => setSort(event.target.value)}><option value="id">Sort by ID</option><option value="name">Name A–Z</option><option value="team">Department</option></select></label>
                        </div>
                    </div>
                    {status === "error" ? <div className="empty-state"><Icon name="refresh" size={30} /><h3>Unable to connect</h3><p>Check your internet connection and refresh the dashboard.</p><button className="primary" onClick={refresh}>Try again</button></div> : status === "loading" ? <div className="empty-state"><div className="spinner" /><p>Loading profiles from the database…</p></div> : filtered.length === 0 ? <div className="empty-state"><Icon name="users" size={32} /><h3>No matching users</h3><p>Try another search or department.</p><button className="outline-button" onClick={() => { setSearch(""); setTeam("all"); setVisibility("all"); }}>Clear filters</button></div> : section === "training" ? <div className="training-board">
                        {filtered.map(user => <article className="training-row" key={user.id}>
                            <div className="training-person"><Avatar user={user} /><div><h3>{user.name}</h3><p>{user.role}</p><span className="small">ID #{user.id}</span><button className="text-button" onClick={() => open({ type: "profile", userId: user.id })}>View profile</button></div></div>
                            <div><h4>In progress</h4>{userGoals(user.id).filter(goal => goal.progress < 100).map(goal => <TrainingCard key={goal.id} goal={goal} onClick={() => open({ type: "training", goalId: goal.id })} />)}{!userGoals(user.id).some(goal => goal.progress < 100) && <p className="muted">No active training</p>}</div>
                            <div><h4>Completed</h4>{userGoals(user.id).filter(goal => goal.progress === 100).map(goal => <TrainingCard key={goal.id} goal={goal} onClick={() => open({ type: "training", goalId: goal.id })} />)}{!userGoals(user.id).some(goal => goal.progress === 100) && <p className="muted">No completed training</p>}</div>
                        </article>)}
                    </div> : <div className="user-grid">
                        {/* A unique database ID is the stable React key for each rendered user. */}
                        {filtered.map(user => <UserCard key={user.id} user={user} goals={userGoals(user.id)} admin={admin}
                            onView={() => open({ type: "profile", userId: user.id })}
                            onEdit={() => open({ type: "user-form", userId: user.id }, true)}
                            onDelete={() => open({ type: "delete-user", userId: user.id }, true)} />)}
                    </div>}
                    <footer className="board-footer"><span><Icon name="shield" size={16} /> {admin ? "Administrator access · manage user records" : "Guest preview · read-only demo profiles"}</span><span>{realtime ? "Realtime synchronization enabled" : "Automatic refresh enabled"}</span></footer>
                </section>
            </main>
        </div>
        {modal?.type === "login" && <Login onClose={close} onLogin={() => { /* Auth listener opens pending form after verification. */ }} />}
        {modal?.type === "reset" && admin && <ResetPassword onClose={close} />}
        {modal?.type === "user-form" && admin && (modal.userId == null || selectedUser) && <UserForm key={modal.userId ?? "new"} user={selectedUser} busy={busy} error={error} onClose={close} onSave={(id, values) => mutation(() => saveUser(id, values), id == null ? "User created successfully." : "Profile updated successfully.")} />}
        {modal?.type === "profile" && selectedUser && <Profile user={selectedUser} goals={userGoals(selectedUser.id)} admin={admin} onClose={close}
            onEdit={() => open({ type: "user-form", userId: selectedUser.id }, true)} onDelete={() => open({ type: "delete-user", userId: selectedUser.id }, true)}
            onAssign={() => open({ type: "training-form", userId: selectedUser.id }, true)} onGoal={goal => open({ type: "training", goalId: goal.id })} />}
        {modal?.type === "training-form" && admin && (modal.goalId == null || selectedGoal) && <TrainingForm key={modal.goalId ?? "new"} goal={selectedGoal} userId={modal.userId} users={users} busy={busy} error={error} onClose={close} onSave={(id, values) => mutation(() => saveTraining(id, values), id == null ? "Training assigned." : "Training updated.")} />}
        {modal?.type === "training" && selectedGoal && <TrainingDetail goal={selectedGoal} user={users.find(user => user.id === selectedGoal.staff_id)} admin={admin} onClose={close}
            onEdit={() => open({ type: "training-form", goalId: selectedGoal.id }, true)} onDelete={() => open({ type: "delete-training", goalId: selectedGoal.id }, true)} />}
        {modal?.type === "delete-user" && admin && selectedUser && <Modal title="Delete user?" subtitle="This action cannot be undone." onClose={close} busy={busy}>
            <p>Delete <strong>{selectedUser.name}</strong> (ID #{selectedUser.id}) and {userGoals(selectedUser.id).length} assigned training record(s)? This removes the profile, picture and linked training.</p>
            {error && <p className="error-message" role="alert">{error}</p>}
            <div className="modal-actions"><button className="outline-button" disabled={busy} onClick={close}>Cancel</button><button className="danger solid" disabled={busy} onClick={() => mutation(() => deleteUser(selectedUser.id, userGoals(selectedUser.id).length), "User deleted.")}>{busy ? "Deleting…" : "Delete permanently"}</button></div>
        </Modal>}
        {modal?.type === "delete-training" && admin && selectedGoal && <Modal title="Delete training?" onClose={close} busy={busy}>
            <p>Delete <strong>{selectedGoal.title}</strong> and its progress permanently?</p>
            {error && <p className="error-message" role="alert">{error}</p>}
            <div className="modal-actions"><button className="outline-button" disabled={busy} onClick={close}>Cancel</button><button className="danger solid" disabled={busy} onClick={() => mutation(() => deleteTraining(selectedGoal.id), "Training deleted.")}>{busy ? "Deleting…" : "Delete permanently"}</button></div>
        </Modal>}
        {modal && ((["profile", "delete-user", "user-form"].includes(modal.type) && modal.userId != null && !selectedUser) || (["training", "delete-training", "training-form"].includes(modal.type) && modal.goalId != null && !selectedGoal)) && status === "ready" && <Modal title="Record no longer available" onClose={close}><p>It may have been removed or changed by another administrator.</p><button className="primary full" onClick={close}>Close</button></Modal>}
        {notice && <div className="toast" role="status"><Icon name="check" />{notice}</div>}
    </div>;
}
