import React, { useState } from "react";
import { Icon, Progress, Modal } from "./UI.jsx";

export function TrainingCard({ goal, onClick })
{
    return <button className="training-card" onClick={onClick}>
        <div className="split"><span className={"kind " + goal.kind.toLowerCase()}>{goal.kind}</span><span className="small">{goal.due_date || "No deadline"}</span></div>
        <h3>{goal.title}</h3><p>{goal.description}</p>
        <div className="split small"><span>{goal.progress === 100 ? "Completed" : "In progress"}</span><strong>{goal.progress}%</strong></div>
        <Progress value={goal.progress} />
    </button>;
}

export function TrainingForm({ goal, userId, users, busy, error, onSave, onClose })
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
            <label className="publish"><input type="checkbox" checked={form.is_public && Boolean(users.find(user => user.id === Number(form.staff_id))?.is_public)} disabled={!users.find(user => user.id === Number(form.staff_id))?.is_public} onChange={event => field("is_public", event.target.checked)} /> Show training in public directory</label>
            {(localError || error) && <p className="error-message" role="alert">{localError || error}</p>}
            <div className="modal-actions"><button type="button" className="outline-button" disabled={busy} onClick={onClose}>Cancel</button><button className="primary" type="submit" disabled={busy}>{busy ? "Saving…" : goal ? "Save changes" : "Assign training"}</button></div>
        </form>
    </Modal>;
}

export function TrainingDetail({ goal, user, admin, onEdit, onDelete, onClose })
{
    return <Modal title={goal.title} subtitle={goal.kind + " · " + (user?.name || "User")} onClose={onClose}>
        <p className="description">{goal.description}</p>
        <div className="profile-details"><div><span>Due date</span><strong>{goal.due_date}</strong></div><div><span>Duration</span><strong>{goal.minutes} minutes</strong></div></div>
        <div className="split section-title"><strong>Completion</strong><strong>{goal.progress}%</strong></div><Progress value={goal.progress} />
        <div className="modal-actions">{admin && <><button className="danger" onClick={onDelete}><Icon name="trash" size={17} /> Delete</button><button className="primary" onClick={onEdit}><Icon name="edit" size={17} /> Edit training</button></>}<button className="outline-button" onClick={onClose}>Close</button></div>
    </Modal>;
}
