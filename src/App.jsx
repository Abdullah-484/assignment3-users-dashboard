import React, { useEffect, useState, useRef } from "react";
import { db, getDashboard, saveUser, saveTraining, deleteUser, deleteTraining } from "./supabase.js";
import { Icon, Avatar, Modal } from "./components/UI.jsx";
import Overview from "./components/Overview.jsx";
import { UserCard, Profile } from "./components/Users.jsx";
import { UserForm } from "./components/UserForm.jsx";
import { TrainingCard, TrainingForm, TrainingDetail } from "./components/Training.jsx";
import { Login, ResetPassword } from "./components/Account.jsx";
import logo from "./assets/logo.svg";
import "./App.css";

const empty = { users: [], goals: [] };
const pages = [
    ["overview", "dashboard", "Dashboard"],
    ["users", "users", "User directory"],
    ["training", "training", "Training board"]
];

export default function App()
{
    const [page, setPage] = useState("overview");
    const [access, setAccess] = useState("checking");
    const [data, setData] = useState(empty);
    const [status, setStatus] = useState("loading");
    const [search, setSearch] = useState("");
    const [team, setTeam] = useState("all");
    const [modal, setModal] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [reload, setReload] = useState(0);
    const pending = useRef(null);
    const recovery = useRef(new URLSearchParams(location.hash.slice(1)).get("type") === "recovery");
    const admin = access === "admin";

    useEffect(() =>
    {
        let active = true, version = 0, previous;
        const { data: { subscription } } = db.auth.onAuthStateChange((event, session) =>
        {
            if (event === "PASSWORD_RECOVERY") recovery.current = true;
            const id = session?.user.id || null;
            if (id === previous && event !== "PASSWORD_RECOVERY") return;
            previous = id;
            const current = ++version;
            setAccess("checking");
            setData(empty);
            setStatus("loading");
            setTimeout(async () =>
            {
                let allowed = false;
                try
                {
                    if (id)
                    {
                        const { data, error } = await db.from("dashboard_admins").select("user_id").eq("user_id", id).maybeSingle();
                        allowed = Boolean(data && !error);
                    }
                }
                catch {}
                if (!active || current !== version) return;
                setAccess(allowed ? "admin" : "guest");
                if (allowed)
                {
                    setModal(recovery.current ? { type: "reset" } : pending.current);
                    recovery.current = false;
                    pending.current = null;
                }
                else setModal(old => old?.type === "login" ? old : null);
            }, 0);
        });
        return () => { active = false; subscription.unsubscribe(); };
    }, []);

    useEffect(() =>
    {
        if (access === "checking") return;
        let active = true, request = 0;
        async function load()
        {
            const current = ++request;
            try
            {
                const rows = await getDashboard(admin);
                if (active && current === request) { setData(rows); setStatus("ready"); }
            }
            catch
            {
                if (active && current === request) setStatus("error");
            }
        }
        load();
        const channel = db.channel("skilltrack-" + Math.random()).on("postgres_changes",
            { event: "*", schema: "public", table: "education_staff" }, load).on("postgres_changes",
            { event: "*", schema: "public", table: "education_goals" }, load).subscribe(state =>
            {
                if (state === "SUBSCRIBED") load();
            });
        const timer = setInterval(load, 20000);
        return () => { active = false; clearInterval(timer); db.removeChannel(channel); };
    }, [access, admin, reload]);

    function go(next)
    {
        setPage(next);
        setSearch("");
        setTeam("all");
    }

    function open(type, id, edit = false)
    {
        setError("");
        if (edit && !admin)
        {
            pending.current = { type, id };
            setModal({ type: "login" });
        }
        else setModal({ type, id });
    }

    function close()
    {
        pending.current = null;
        setModal(null);
        setError("");
    }

    async function save(action)
    {
        if (!admin || busy) return;
        setBusy(true);
        setError("");
        try
        {
            await action();
            close();
            setReload(value => value + 1);
        }
        catch (err) { setError(err.message || "Unable to save. Please try again."); }
        finally { setBusy(false); }
    }

    async function logout()
    {
        close();
        setData(empty);
        setAccess("checking");
        setStatus("loading");
        const { error } = await db.auth.signOut({ scope: "local" });
        if (error) { setAccess("admin"); setStatus("error"); }
    }

    const users = access === "checking" ? [] : data.users.filter(user => admin || user.is_public);
    const goals = data.goals.filter(goal => (admin || goal.is_public) && users.some(user => user.id === goal.staff_id));
    const departments = [...new Set(users.map(user => user.team))];
    const filtered = users.filter(user => (team === "all" || user.team === team)
        && [user.id, user.name, user.role, user.team, user.email, user.phone, user.location].some(value =>
            String(value ?? "").toLowerCase().includes(search.trim().toLowerCase())));
    const userGoals = id => goals.filter(goal => goal.staff_id === id);
    const selectedUser = users.find(user => user.id === modal?.id);
    const selectedGoal = goals.find(goal => goal.id === modal?.id);
    const title = pages.find(item => item[0] === page)[2];

    return (
        <div className="shell">
            <aside className="sidebar">
                <button className="brand" onClick={() => go("overview")}><img src={logo} alt="" />SkillTrack.</button>
                <nav className="side-nav">
                    {pages.map(([name, icon, label]) =>
                        <button key={name} className={page === name ? "nav-active" : ""} aria-current={page === name ? "page" : undefined} onClick={() => go(name)}><Icon name={icon} />{label}</button>
                    )}
                </nav>
                <div className="sidebar-bottom"><Icon name="shield" /><div><strong>Workspace</strong><span>{admin ? "Administrator" : "Guest access"}</span></div></div>
            </aside>

            <main className="main-shell">
                <header className="topbar">
                    <span className="breadcrumb">Workspace / <strong>{title}</strong></span>
                    <div className="header-right">
                        <span className={"connection" + (status === "error" ? " offline" : "")}><i />{status === "error" ? "Connection issue" : status === "loading" ? "Connecting" : "Connected"}</span>
                        <button className="outline-button" disabled={access === "checking" || busy} onClick={() => admin ? logout() : open("login")}>{admin ? "Sign out" : "Admin sign in"}</button>
                    </div>
                </header>
                <div className="workspace">
                    <section className="page-intro">
                        <div><h1>{page === "overview" ? "Dashboard overview" : title}</h1><p>{page === "overview" ? "Track your team, departments and learning progress." : page === "users" ? "Manage employee profiles and contact information." : "Track assigned and completed training."}</p></div>
                        <button className="primary" onClick={() => page === "training" ? open("training-form", undefined, true) : open("user-form", undefined, true)}><Icon name="plus" />{page === "training" ? "Assign training" : "Add user"}</button>
                    </section>

                    {status !== "ready" ? <section className="panel empty-state">
                        <p>{status === "loading" ? "Loading workspace…" : "Unable to connect. Check your internet connection."}</p>
                        {status === "error" && <button className="primary" onClick={() => setReload(value => value + 1)}>Retry</button>}
                    </section> : page === "overview" ? <Overview users={users} goals={goals} onUsers={() => go("users")} onTraining={() => go("training")} onProfile={user => open("profile", user.id)} /> :
                        <section className="panel directory">
                            <div className="panel-heading">
                                <h2>{page === "users" ? "All profiles" : "Assigned training"} <span className="count">{filtered.length}</span></h2>
                                <div className="filters"><label className="search"><Icon name="search" /><input type="search" aria-label="Search users" placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} /></label>
                                    <select aria-label="Department" value={team} onChange={e => setTeam(e.target.value)}><option value="all">All departments</option>{departments.map(name => <option key={name}>{name}</option>)}</select></div>
                            </div>
                            {filtered.length === 0 ? <p className="empty-state">No matching users.</p> : page === "users" ? <div className="user-grid">
                                {filtered.map(user => <UserCard key={user.id} user={user} goals={userGoals(user.id)} admin={admin} onView={() => open("profile", user.id)} onEdit={() => open("user-form", user.id, true)} onDelete={() => open("delete-user", user.id, true)} />)}
                            </div> : <div className="training-board">
                                {filtered.map(user => <article className="training-row" key={user.id}>
                                    <button className="training-person" onClick={() => open("profile", user.id)}><Avatar user={user} /><div><h3>{user.name}</h3><p>{user.role}</p></div></button>
                                    {[false, true].map(done => <div className="training-column" key={String(done)}><h4>{done ? "Completed" : "In progress"}</h4>
                                        {userGoals(user.id).filter(goal => (goal.progress === 100) === done).map(goal => <TrainingCard key={goal.id} goal={goal} onClick={() => open("training", goal.id)} />)}
                                        {!userGoals(user.id).some(goal => (goal.progress === 100) === done) && <p className="muted">No training</p>}
                                    </div>)}
                                </article>)}
                            </div>}
                        </section>}
                </div>
            </main>

            {modal?.type === "login" && <Login onClose={close} />}
            {modal?.type === "reset" && admin && <ResetPassword onClose={close} />}
            {modal?.type === "user-form" && admin && (modal.id == null || selectedUser) && <UserForm key={modal.id ?? "new"} user={selectedUser} busy={busy} error={error} onClose={close} onSave={(id, values) => save(() => saveUser(id, values))} />}
            {modal?.type === "profile" && selectedUser && <Profile user={selectedUser} goals={userGoals(selectedUser.id)} admin={admin} onClose={close}
                onEdit={() => open("user-form", selectedUser.id, true)} onDelete={() => open("delete-user", selectedUser.id, true)} onAssign={() => open("assign-user", selectedUser.id, true)} onGoal={goal => open("training", goal.id)} />}
            {admin && ((modal?.type === "training-form" && (modal.id == null || selectedGoal)) || (modal?.type === "assign-user" && selectedUser)) && <TrainingForm key={modal.type + modal.id} goal={modal.type === "training-form" ? selectedGoal : null} userId={modal.type === "assign-user" ? modal.id : undefined} users={users} busy={busy} error={error} onClose={close} onSave={(id, values) => save(() => saveTraining(id, values))} />}
            {modal?.type === "training" && selectedGoal && <TrainingDetail goal={selectedGoal} user={users.find(user => user.id === selectedGoal.staff_id)} admin={admin} onClose={close} onEdit={() => open("training-form", selectedGoal.id, true)} onDelete={() => open("delete-training", selectedGoal.id, true)} />}
            {admin && modal?.type === "delete-user" && selectedUser && <Modal title="Delete user?" onClose={close} busy={busy}><p>Delete {selectedUser.name} and {userGoals(selectedUser.id).length} linked training records? This cannot be undone.</p>{error && <p className="error-message">{error}</p>}<div className="modal-actions"><button className="outline-button" disabled={busy} onClick={close}>Cancel</button><button className="danger solid" disabled={busy} onClick={() => save(() => deleteUser(selectedUser.id, userGoals(selectedUser.id).length))}>Delete permanently</button></div></Modal>}
            {admin && modal?.type === "delete-training" && selectedGoal && <Modal title="Delete training?" onClose={close} busy={busy}><p>Delete {selectedGoal.title} permanently?</p>{error && <p className="error-message">{error}</p>}<div className="modal-actions"><button className="outline-button" disabled={busy} onClick={close}>Cancel</button><button className="danger solid" disabled={busy} onClick={() => save(() => deleteTraining(selectedGoal.id))}>Delete permanently</button></div></Modal>}
        </div>
    );
}
