import React, { useState, useEffect, useRef } from "react";
import { db, getDashboard, saveUser, saveTraining, deleteUser, deleteTraining } from "./supabase.js";
import { Icon, Avatar, Modal, Stat } from "./components/UI.jsx";
import { UserCard, Profile } from "./components/Users.jsx";
import { UserForm } from "./components/UserForm.jsx";
import { TrainingCard, TrainingForm, TrainingDetail } from "./components/Training.jsx";
import { Login, ResetPassword } from "./components/Account.jsx";
import "./App.css";
import logo from "./assets/logo.svg";

const EMPTY = { users: [], goals: [] };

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
    }, [access, admin, reload]);

    useEffect(() =>
    {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(""), 4500);
        return () => clearTimeout(timer);
    }, [notice]);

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
        [user.id, user.name, user.role, user.team, user.email, user.phone, user.location].some(value => String(value ?? "").toLowerCase().includes(query))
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
            <a className="brand" href="#overview" onClick={() => go("overview")}><img className="logo" src={logo} alt="" />SkillTrack<span className="brand-dot">.</span></a>
            <p className="menu-label">WORKSPACE</p>
            <nav className="side-nav" aria-label="Dashboard navigation">
                {[
                    ["overview", "dashboard", "Dashboard"],
                    ["users", "users", "User directory"],
                    ["training", "training", "Training board"]
                ].map(([name, icon, label]) => <button key={name} className={section === name ? "nav-active" : ""} onClick={() => go(name)} aria-current={section === name ? "page" : undefined}><Icon name={icon} />{label}</button>)}
            </nav>
            <div className="side-divider" />
            <p className="menu-label">MANAGEMENT</p>
            <button className="side-action" onClick={() => open({ type: "user-form" }, true)}><Icon name="plus" /> Add user</button>
            <button className="side-action" onClick={() => open({ type: "training-form" }, true)}><Icon name="training" /> Assign training</button>
            <div className="sidebar-bottom"><span className="workspace-icon"><Icon name="shield" /></span><div><strong>User workspace</strong><small>{admin ? "Administrator access" : "Guest access"}</small></div></div>
        </aside>
        <div className="main-shell">
            <header className="topbar">
                <span className="breadcrumb">Workspace <span>/</span> <strong>{section === "training" ? "Training" : section === "users" ? "Users" : "Dashboard"}</strong></span>
                <label className="search"><Icon name="search" /><input type="search" aria-label="Search users" placeholder="Search by name, ID or department…" value={search} onChange={event => setSearch(event.target.value)} /></label>
                <div className="header-right"><span className={"connection " + (status === "error" ? "offline" : "")}><i />{status === "error" ? "Offline" : realtime ? "Live sync" : status === "loading" ? "Connecting" : "Connected"}</span><span className="account-mark">{admin ? "A" : "G"}</span><button className="outline-button" disabled={access === "checking" || busy} onClick={() => admin ? signOut() : open({ type: "login" })}>{admin ? "Sign out" : "Admin sign in"}</button></div>
            </header>
            <main className="workspace" id="overview">
                <section className="page-intro">
                    <div><p className="eyebrow">PEOPLE & DEVELOPMENT</p><h1>{section === "training" ? "Training management" : section === "users" ? "User management" : "Dashboard overview"}</h1><p>Manage profiles, update user details and keep your team’s development in view.</p></div>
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
                            {admin && <label><span className="sr-only">Visibility</span><select value={visibility} onChange={event => setVisibility(event.target.value)}><option value="all">All profiles</option><option value="public">Public profiles</option><option value="private">Private</option></select></label>}
                            <label><span className="sr-only">Sort users</span><select value={sort} onChange={event => setSort(event.target.value)}><option value="id">Sort by ID</option><option value="name">Name A–Z</option><option value="team">Department</option></select></label>
                        </div>
                    </div>
                    {status === "error" ? <div className="empty-state"><Icon name="refresh" size={30} /><h3>Unable to connect</h3><p>Check your internet connection and refresh the dashboard.</p><button className="primary" onClick={refresh}>Try again</button></div> : status === "loading" ? <div className="empty-state"><div className="spinner" /><p>Loading profiles…</p></div> : filtered.length === 0 ? <div className="empty-state"><Icon name="users" size={32} /><h3>No matching users</h3><p>Try another search or department.</p><button className="outline-button" onClick={() => { setSearch(""); setTeam("all"); setVisibility("all"); }}>Clear filters</button></div> : section === "training" ? <div className="training-board">
                        {filtered.map(user => <article className="training-row" key={user.id}>
                            <div className="training-person"><Avatar user={user} /><div><h3>{user.name}</h3><p>{user.role}</p><span className="small">ID #{user.id}</span><button className="text-button" onClick={() => open({ type: "profile", userId: user.id })}>View profile</button></div></div>
                            <div><h4>In progress</h4>{userGoals(user.id).filter(goal => goal.progress < 100).map(goal => <TrainingCard key={goal.id} goal={goal} onClick={() => open({ type: "training", goalId: goal.id })} />)}{!userGoals(user.id).some(goal => goal.progress < 100) && <p className="muted">No active training</p>}</div>
                            <div><h4>Completed</h4>{userGoals(user.id).filter(goal => goal.progress === 100).map(goal => <TrainingCard key={goal.id} goal={goal} onClick={() => open({ type: "training", goalId: goal.id })} />)}{!userGoals(user.id).some(goal => goal.progress === 100) && <p className="muted">No completed training</p>}</div>
                        </article>)}
                    </div> : <div className="user-grid">
                        
                        {filtered.map(user => <UserCard key={user.id} user={user} goals={userGoals(user.id)} admin={admin}
                            onView={() => open({ type: "profile", userId: user.id })}
                            onEdit={() => open({ type: "user-form", userId: user.id }, true)}
                            onDelete={() => open({ type: "delete-user", userId: user.id }, true)} />)}
                    </div>}
                    <footer className="board-footer"><span><Icon name="shield" size={16} /> {admin ? "Administrator access · manage user records" : "Guest access · read-only public profiles"}</span><span>{realtime ? "Realtime synchronization enabled" : "Automatic refresh enabled"}</span></footer>
                </section>
            </main>
        </div>
        {modal?.type === "login" && <Login onClose={close} />}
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
