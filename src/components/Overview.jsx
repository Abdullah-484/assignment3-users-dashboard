import React from "react";
import { Avatar, Icon, Stat, Progress } from "./UI.jsx";

export default function Overview({ users, goals, onUsers, onTraining, onProfile })
{
    const departments = [...new Set(users.map(user => user.team))];
    const completed = goals.filter(goal => goal.progress === 100).length;
    const rate = goals.length ? Math.round(completed * 100 / goals.length) : 0;

    return (
        <>
            <section className="stats" aria-label="Workspace statistics">
                <Stat label="Total users" value={users.length} detail="Registered profiles" icon="users" tone="mint" />
                <Stat label="Departments" value={departments.length} detail="Across the workspace" icon="team" tone="blue" />
                <Stat label="Active training" value={goals.length - completed} detail="Goals in progress" icon="clock" tone="amber" />
                <Stat label="Completion rate" value={rate + "%"} detail={completed + " goals completed"} icon="check" tone="mint" />
            </section>

            <div className="overview-grid">
                <section className="panel">
                    <div className="panel-heading"><h2>Users by department</h2><button className="text-button" onClick={onUsers}>View directory <Icon name="arrow" size={16} /></button></div>
                    {departments.length ? departments.map(team =>
                    {
                        const count = users.filter(user => user.team === team).length;
                        return <div className="department-row" key={team}>
                            <div className="split"><span>{team}</span><strong>{count}</strong></div>
                            <Progress value={100 * count / users.length} label={team + " share of users"} />
                        </div>;
                    }) : <p className="muted">No departments yet.</p>}
                </section>
                <section className="panel">
                    <div className="panel-heading"><h2>Training progress</h2><button className="text-button" onClick={onTraining}>Training board <Icon name="arrow" size={16} /></button></div>
                    <div className="training-summary">
                        <div className="donut" style={{ background: `conic-gradient(#2e8a7a ${rate}%, #dcebe5 0)` }}>
                            <div><strong>{rate}%</strong><span>Completed</span></div>
                        </div>
                        <div className="legend">
                            <p><i className="legend-dot done" /> Completed <strong>{completed}</strong></p>
                            <p><i className="legend-dot active" /> In progress <strong>{goals.length - completed}</strong></p>
                            <p className="total">Total training <strong>{goals.length}</strong></p>
                        </div>
                    </div>
                </section>
            </div>

            <section className="panel latest">
                <div className="panel-heading"><h2>Latest profiles</h2><button className="text-button" onClick={onUsers}>View all users <Icon name="arrow" size={16} /></button></div>
                {users.length ? [...users].sort((a, b) => b.id - a.id).slice(0, 4).map(user =>
                    <button className="latest-user" key={user.id} onClick={() => onProfile(user)}>
                        <Avatar user={user} />
                        <div className="latest-name"><strong>{user.name}</strong><span>{user.role}</span></div>
                        <span className="department-tag">{user.team}</span>
                        <span className="small">#{user.id}</span>
                        <Icon name="arrow" size={16} />
                    </button>
                ) : <p className="muted">No profiles yet.</p>}
            </section>
        </>
    );
}
