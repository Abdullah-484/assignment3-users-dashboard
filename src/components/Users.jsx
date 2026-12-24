import React from "react";
import { Avatar, Icon, Progress, Modal } from "./UI.jsx";
import { TrainingCard } from "./Training.jsx";

export function UserCard({ user, goals, admin, onView, onEdit, onDelete })
{
    const done = goals.filter(goal => goal.progress === 100).length;
    const percent = goals.length ? Math.round(goals.reduce((sum, goal) => sum + goal.progress, 0) / goals.length) : 0;
    return <article className="user-card">
        <div className="card-meta">
            <span className="user-id">ID #{user.id}</span>
            <span className={"visibility " + (user.is_public ? "public" : "private")}>
                <span className="status-dot" />{user.is_public ? "Public profile" : "Private"}
            </span>
        </div>
        <Avatar user={user} />
        <h3>{user.name}</h3>
        <p className="job-title">{user.role}</p>
        <span className="department-tag">{user.team}</span>
        <div className="contact-list">
            <span><Icon name="mail" size={15} />{user.email || "No email"}</span>
            <span><Icon name="phone" size={15} />{user.phone || "No phone number"}</span>
            <span><Icon name="location" size={15} />{user.location || "No location"}</span>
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
export function Profile({ user, goals, admin, onEdit, onDelete, onAssign, onGoal, onClose })
{
    return <Modal title="User profile" subtitle={"User ID #" + user.id} onClose={onClose} wide>
        <div className="profile-heading">
            <Avatar user={user} large />
            <div><h2>{user.name}</h2><p>{user.role} · {user.team}</p><span className="department-tag">{user.is_public ? "Public profile" : "Private profile"}</span></div>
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
