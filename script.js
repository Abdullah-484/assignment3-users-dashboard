// This public key connects the browser to the existing Supabase project.

// Database Row Level Security and the administrator allowlist protect writes.
const SUPABASE_URL = "https://jvpclfmkzqdiwvaefiwm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_70idWtlEAPENuCAFyLqMww_wEHcxS-2";
const db = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const $ = id => document.getElementById(id);
let staff = [], goals = [], team = "All teams", layout = "profiles", goalStatus = "all";
let phase = "loading", admin = false, sessionUser = null, authVersion = 0, loadVersion = 0;
let currentGoal = null, selectedEmployee = null, pending = null, writeBusy = false;
let editingEmployee = null, editingGoal = null, deleteTarget = null, skillRows = [];
let recoveryPending = false, recoveryHandled = false, toastTimer;
let recoveryIntent = new URLSearchParams(location.hash.slice(1)).get("type") === "recovery";

// Interface icons are fixed markup. All database strings are displayed as text.
const icons =
{
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M16 5a3 3 0 0 1 0 6m3 9v-2a5 5 0 0 0-3-4.6"/>',
    board: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11M15 9v11"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    chart: '<path d="M4 19h16M7 16v-5m5 5V7m5 9V4"/>',
    add: '<path d="M12 5v14M5 12h14"/>',
    shield: '<path d="m12 3 8 3v6c0 4.5-4.3 8-8 10-3.7-2-8-5.5-8-10V6l8-3Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.4 6M20 4v7h-7"/>',
    arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>'
};

function element(tag, className, text)
{
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function drawIcon(node, name)
{
    node.setAttribute("aria-hidden", "true");
    node.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (icons[name] || "") + '</svg>';
}

function icon(name)
{
    const node = element("span");
    node.setAttribute("data-icon", name);
    drawIcon(node, name);
    return node;
}
document.querySelectorAll("[data-icon]").forEach(node => drawIcon(node, node.dataset.icon));

function show(id)
{
    if (!$(id).open) $(id).showModal();
}

function close(id)
{
    if ($(id).open) $(id).close();
}

function toast(text)
{
    clearTimeout(toastTimer);
    $("toast").textContent = text;
    $("toast").hidden = false;
    toastTimer = setTimeout(() => $("toast").hidden = true, 4500);
}

function connection(connected)
{
    $("connection").replaceChildren(element("i"), document.createTextNode(connected ? " Live": " Offline"));
    $("connection").classList.toggle("offline", !connected);
}

function percent(value)
{
    return Math.max(0, Math.min(100, Number(value) || 0));
}

function dateText(date)
{
    const parsed = new Date(String(date) + "T00:00:00");
    return Number.isNaN(parsed.getTime()) ? "Not available": parsed.toLocaleDateString("en-US",
    {
        month: "short",
        day: "numeric",
        year: "numeric"
    });
}

function bar(value)
{
    const outer = element("div", "track"), fill = element("span");
    fill.style.width = percent(value) + "%";
    outer.append(fill);
    return outer;
}

function photo(person)
{
    const initials = String(person.name || "?").trim().split(/\s+/).filter(Boolean).map(n => n[0]).slice(0, 2).join("").toUpperCase() || "?";
    const avatar = element("div", "avatar", initials);
    try
    {
        const url = new URL(person.avatar_url);
        if (url.protocol === "https:" && url.hostname === "randomuser.me" && url.pathname.startsWith("/api/portraits/"))
        {
            const image = element("img");
            image.src = url.href;
            image.alt = person.name + " profile photo";
            image.loading = "lazy";
            image.referrerPolicy = "no-referrer";
            image.onerror = () => image.remove();
            avatar.append(image);
        }
    }
    catch
    {
    }
    return avatar;
}

function personGoals(person)
{
    return goals.filter(g => g.staff_id === person.id);
}

function finished(items)
{
    return items.filter(g => g.progress === 100).length;
}

function average(items)
{
    return items.length ? Math.round(items.reduce((sum, g) => sum + percent(g.progress), 0) / items.length): 0;
}

function typeLabel(kind)
{
    return element("span", "kind " + String(kind).toLowerCase(), kind);
}

// Read all visible employees and their assigned training from the live database.

async function readRows(table, columns, guest)
{
    const rows = [];
    for (let offset = 0;; offset += 200)
    {
        let query = db.from(table).select(columns);
        if (guest) query = query.eq("is_public", true);
        const
        {
            data,
            error
        } = await query.order("id").range(offset, offset + 199);
        if (error) throw error;
        rows.push(...(data || []));
        if (!data || data.length < 200) return rows;
    }
}

async function loadData()
{
    const version = ++loadVersion, access = authVersion, guest = !admin;
    phase = "loading";
    render();
    $("refreshButton").disabled = true;
    try
    {
        if (!db) throw Error("Connection unavailable");
        const [people, training] = await Promise.all([readRows("education_staff", "id,name,role,team,competency,avatar_url,skills,is_public", guest), readRows("education_goals", "id,staff_id,title,kind,description,progress,due_date,minutes,is_public", guest)]);
        if (version !== loadVersion || access !== authVersion) return;
        staff = people;
        const ids = new Set(staff.map(person => person.id));
        goals = training.filter(goal => ids.has(goal.staff_id));
        phase = "ready";
        connection(true);
        render();
    }
    catch
    {
        if (version !== loadVersion || access !== authVersion) return;
        staff = [];
        goals = [];
        phase = "error";
        connection(false);
        render();
    }
    finally
    {
        if (version === loadVersion) $("refreshButton").disabled = false;
    }
}

function renderStats()
{
    const done = finished(goals), rate = goals.length ? Math.round(done / goals.length * 100): 0;
    $("staffCount").textContent = phase === "ready" ? staff.length: "—";
    $("activeCount").textContent = phase === "ready" ? goals.length - done: "—";
    $("completedCount").textContent = phase === "ready" ? done: "—";
    $("completionRate").textContent = phase === "ready" ? rate + "%": "—";
    $("completionBar").style.width = (phase === "ready" ? rate: 0) + "%";
}

function renderTeams()
{
    const teams = ["All teams", ...new Set(staff.map(person => person.team))];
    if (!teams.includes(team) && phase === "ready") team = "All teams";
    $("teamFilters").replaceChildren();
    for (const name of teams)
    {
        const button = element("button", "team-tab" + (team === name ? " active": ""), name === "All teams" ? "All departments": name);
        button.type = "button";
        button.setAttribute("aria-pressed", String(team === name));
        button.append(element("span", "tab-count", phase === "ready" ? (name === "All teams" ? staff.length: staff.filter(p => p.team === name).length): ""));
        button.onclick = () =>
        {
            team = name;
            render();
        };
        $("teamFilters").append(button);
    }
}

function staffProfile(person, withButton = true)
{
    const panel = element("div", "person"), identity = element("div", "identity"), details = element("div");
    const skills = Object.entries(person.skills ||
    {
    });
    details.append(element("h3", "", person.name), element("p", "", person.role + " · " + person.team));
    if (skills.length) details.append(element("span", "points", "Skill average: " + Math.round(skills.reduce((sum, item) => sum + percent(item[1]), 0) / skills.length) + "%"));
    identity.append(photo(person), details);
    const competency = element("p", "competency", "Key competency");
    competency.append(element("b", "", person.competency));
    const skillGrid = element("div", "skills");
    for (const [name, value] of skills)
    {
        const block = element("div", "skill"), label = element("div", "skill-text");
        label.append(element("span", "", name), element("span", "", percent(value) + "%"));
        block.append(label, bar(value));
        skillGrid.append(block);
    }
    panel.append(identity, competency, skillGrid);
    if (withButton) panel.append(profileButton(person));
    return panel;
}

function profileButton(person)
{
    const button = element("button", "view-profile", "View profile");
    button.type = "button";
    button.setAttribute("aria-label", "View profile for " + person.name);
    button.append(icon("arrow"));
    button.onclick = () => openProfile(person);
    return button;
}

function employeeCard(person)
{
    const card = element("article", "employee-card"), items = personGoals(person), done = finished(items), progress = average(items);
    const summary = element("div", "emp-progress"), label = element("div", "progress-label");
    label.append(element("span", "", "Training progress"), element("strong", "", items.length ? progress + "%": "—"));
    const counts = element("div", "emp-counts"), active = element("span"), completed = element("span");
    active.append(element("strong", "", items.length - done), document.createTextNode(" in progress"));
    completed.append(element("strong", "", done), document.createTextNode(" completed"));
    counts.append(active, completed);
    summary.append(label, bar(progress), counts);
    card.append(photo(person), element("h3", "", person.name), element("p", "emp-role", person.role), element("span", "team-label", person.team), summary, profileButton(person));
    return card;
}

function goalCard(goal)
{
    const done = goal.progress === 100, card = element("button", "goal-card" + (done ? " completed": ""));
    card.type = "button";
    card.setAttribute("aria-label", goal.title + ", " + goal.progress + "% complete");
    const top = element("div", "goal-top"), progress = element("div", "goal-bottom");
    top.append(typeLabel(goal.kind), element("span", "due", dateText(goal.due_date)));
    progress.append(bar(goal.progress), element("span", "", goal.progress + "%"));
    card.append(top, element("h3", "", goal.title), element("p", "goal-desc", goal.description), progress);
    if (done) card.append(element("span", "complete-text", "✓ Completed"));
    card.onclick = () =>
    {
        close("profileDialog");
        openGoal(goal);
    };
    return card;
}

function goalGroup(items, done)
{
    const group = element("div", "goal-group" + (done ? " done": ""));
    group.append(element("p", "column-caption", done ? "Completed training": "Training in progress"));
    if (items.length) items.forEach(goal => group.append(goalCard(goal)));
    else group.append(element("div", "empty-column", done ? "No completed training": "No training in progress"));
    return group;
}

function matchesStatus(goal)
{
    return goalStatus === "all" || (goalStatus === "active" ? goal.progress < 100: goal.progress === 100);
}

function render()
{
    renderStats();
    renderTeams();
    $("staffRows").replaceChildren();
    $("accessNote").textContent = admin ? "Administrator access · manage employees and training": "Guest preview · published demonstration profiles";
    $("board").dataset.layout = layout;
    $("board").dataset.status = goalStatus;
    $("boardTitle").textContent = layout === "profiles" ? "Employee directory": "Employee learning board";
    $("profileView").setAttribute("aria-pressed", String(layout === "profiles"));
    $("boardView").setAttribute("aria-pressed", String(layout === "board"));
    $("message").className = "message" + (phase === "error" ? " error": "");
    if (phase !== "ready")
    {
        $("boardCount").textContent = phase === "error" ? "Connection unavailable": "Loading employees…";
        $("message").textContent = phase === "error" ? "Unable to load employee data. Check your connection and click Refresh.": "Loading employee information…";
        return;
    }
    const query = $("searchInput").value.trim().toLowerCase();
    const visible = staff.filter(person =>
    {
        const items = personGoals(person).filter(matchesStatus);
        const matches = [person.name, person.role, person.team, person.competency].join(" ").toLowerCase().includes(query) || items.some(g => [g.title, g.kind, g.description].join(" ").toLowerCase().includes(query));
        return (team === "All teams" || person.team === team) && (goalStatus === "all" || items.length > 0) && matches;
    });
    $("boardCount").textContent = visible.length + " of " + staff.length + " employees";
    $("message").textContent = visible.length ? "": staff.length ? "No employees match these filters.": "No employee profiles yet.";
    for (const person of visible)
    {
        if (layout === "profiles") $("staffRows").append(employeeCard(person));
        else
        {
            const items = personGoals(person), row = element("article", "staff-row");
            row.append(staffProfile(person));
            if (goalStatus !== "completed") row.append(goalGroup(items.filter(g => g.progress < 100), false));
            if (goalStatus !== "active") row.append(goalGroup(items.filter(g => g.progress === 100), true));
            $("staffRows").append(row);
        }
    }
}

function setView(view)
{
    layout = view === "overview" || view === "profiles" ? "profiles": "board";
    goalStatus = ["active", "completed"].includes(view) ? view: "all";
    $("statusFilter").value = goalStatus;
    document.querySelectorAll(".side-nav a").forEach(link =>
    {
        const selected = link.dataset.view === view;
        link.classList.toggle("nav-active", selected);
        if (selected) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
    });
    render();
}
$("searchInput").oninput = render;
$("searchInput").onkeydown = e =>
{
    if (e.key === "Enter") $("board").scrollIntoView(
    {
        block: "start"
    });
};
$("statusFilter").onchange = () => setView($("statusFilter").value === "all" && layout === "profiles" ? "profiles": $("statusFilter").value);
$("profileView").onclick = () => setView("profiles");
$("boardView").onclick = () => setView("all");
document.querySelectorAll(".side-nav a").forEach(link => link.onclick = () => setView(link.dataset.view));
$("refreshButton").onclick = loadData;

// Profile and training dialogs.

function openProfile(person)
{
    selectedEmployee = person;
    const panel = element("div", "profile-panel"), right = element("div", "profile-goals");
    const items = personGoals(person);
    right.append(element("h3", "", "Assigned training (" + items.length + ")"));
    if (!items.length) right.append(element("p", "empty-column", "No training assigned"));
    else items.forEach(goal => right.append(goalCard(goal)));
    panel.append(staffProfile(person, false), right);
    $("profileBody").replaceChildren(panel);
    $("profileEdit").hidden = !admin;
    $("profileDelete").hidden = !admin;
    show("profileDialog");
}

function openGoal(goal)
{
    currentGoal = goal;
    $("detailKind").className = "kind " + goal.kind.toLowerCase();
    $("detailKind").textContent = goal.kind;
    $("detailTitle").textContent = goal.title;
    $("detailSymbol").textContent =
    {
        Article: "▤",
        Video: "▶",
        Course: "▣"
    }[goal.kind] || "▤";
    $("detailStaff").textContent = staff.find(s => s.id === goal.staff_id)?.name || "Employee";
    $("detailDescription").textContent = goal.description;
    $("detailDate").textContent = dateText(goal.due_date);
    $("detailMinutes").textContent = goal.minutes + " min";
    $("detailStatus").textContent = goal.progress === 100 ? "Completed": "In progress";
    $("goalProgress").value = goal.progress;
    $("detailPercent").textContent = goal.progress + "%";
    $("goalProgress").disabled = !admin;
    $("saveProgress").textContent = admin ? "Save progress": "Admin sign in";
    $("goalMessage").textContent = admin ? "Update the completion percentage and save.": "Sign in as administrator to change progress.";
    $("goalEdit").hidden = !admin;
    $("goalDelete").hidden = !admin;
    show("goalDialog");
}
$("goalProgress").oninput = () =>
{
    $("detailPercent").textContent = $("goalProgress").value + "%";
};

function busy(value)
{
    writeBusy = value;
    $("saveProgress").disabled = value;
    $("saveGoal").disabled = value;
    $("adminButton").disabled = value;
    $("saveEmployee").disabled = value;
    $("confirmDelete").disabled = value;
    $("addSkill").disabled = value;
}
$("saveProgress").onclick = async () =>
{
    if (!currentGoal || writeBusy) return;
    if (!admin)
    {
        pending =
        {
            type: "goal",
            id: currentGoal.id
        };
        close("goalDialog");
        requestLogin();
        return;
    }
    const goal = currentGoal, progress = Number($("goalProgress").value), access = authVersion;
    if (!Number.isInteger(progress) || progress < 0 || progress > 100) return;
    busy(true);
    try
    {
        const
        {
            data,
            error
        } = await db.from("education_goals").update(
        {
            progress
        }).eq("id", goal.id).eq("progress", goal.progress).select("id").maybeSingle();
        if (error) throw error;
        if (access !== authVersion) return;
        if (!data)
        {
            $("goalMessage").textContent = "This training was changed elsewhere. Refresh and open it again.";
            return;
        }
        close("goalDialog");
        toast("Training progress saved.");
        await loadData();
    }
    catch
    {
        if (access === authVersion) $("goalMessage").textContent = "Unable to save progress. Please try again.";
    }
    finally
    {
        busy(false);
    }
};

function assignTraining(personId = null, existing = null)
{
    if (writeBusy) return;
    if (!admin)
    {
        pending =
        {
            type: "assign",
            id: personId
        };
        requestLogin();
        return;
    }
    if (phase !== "ready" || !staff.length)
    {
        toast("No employees available. Refresh the directory.");
        return;
    }
    editingGoal = existing;
    $("assignHeading").textContent = existing ? "Edit training" : "Assign training";
    $("assignSubtitle").textContent = existing ? "Update the training details." : "Choose an employee and give them a training task.";
    $("saveGoal").textContent = existing ? "Save changes" : "Assign training";
    $("assignForm").reset();
    $("assignStaff").replaceChildren();
    for (const person of staff)
    {
        const option = element("option", "", person.name);
        option.value = person.id;
        $("assignStaff").append(option);
    }
    if (personId !== null && staff.some(p => p.id === personId)) $("assignStaff").value = String(personId);
    $("assignTitle").value = existing?.title || "";
    $("assignKind").value = existing?.kind || "Article";
    $("assignDate").value = existing?.due_date || "";
    $("assignDescription").value = existing?.description || "";
    $("assignMinutes").value = existing?.minutes || 20;
    $("assignPublic").checked = existing?.is_public || false;
    $("assignMessage").textContent = "";
    show("assignDialog");
}
for (const id of ["heroAssign", "sidebarAssign", "assignButton"]) $(id).onclick = () => assignTraining();
$("profileAssign").onclick = () =>
{
    const id = selectedEmployee?.id;
    close("profileDialog");
    assignTraining(id ?? null);
};
$("assignForm").onsubmit = async event =>
{
    event.preventDefault();
    if (!admin || writeBusy) return;
    const record =
    {
        staff_id: Number($("assignStaff").value),
        title: $("assignTitle").value.trim(),
        kind: $("assignKind").value,
        description: $("assignDescription").value.trim(),
        due_date: $("assignDate").value,
        minutes: Number($("assignMinutes").value),
        is_public: $("assignPublic").checked,
        progress: 0
    };
    if (!staff.some(p => p.id === record.staff_id) || !record.title || record.title.length > 120 || !record.description || record.description.length > 400 || !["Article", "Video", "Course"].includes(record.kind) || !record.due_date || !Number.isInteger(record.minutes) || record.minutes < 1 || record.minutes > 1000)
    {
        $("assignMessage").textContent = "Complete all fields with valid training details.";
        return;
    }
    const access = authVersion, original = editingGoal;
    busy(true);
    try
    {
        if (original) delete record.progress;
        const query = original
            ? db.from("education_goals").update(record).eq("id", original.id)
            : db.from("education_goals").insert(record);
        const
        {
            data,
            error
        } = await query.select("id").maybeSingle();
        if (error || !data) throw error || Error("Not saved");
        if (access !== authVersion) return;
        close("assignDialog");
        toast(original ? "Training updated." : "Training assigned.");
        await loadData();
    }
    catch
    {
        if (access === authVersion) $("assignMessage").textContent = "Unable to save training. Check the details and try again.";
    }
    finally
    {
        busy(false);
    }
};

// Employee and training management.
function addSkillRow(name = "", score = "")
{
    if (skillRows.length >= 20 && !name)
    {
        $("employeeMessage").textContent = "You can add up to 20 skills.";
        return;
    }
    const row = element("div", "skill-row");
    const skill = element("input"), value = element("input");
    skill.type = "text";
    skill.placeholder = "Skill name";
    skill.maxLength = 60;
    skill.required = true;
    skill.value = name;
    skill.setAttribute("aria-label", "Skill name");
    value.type = "number";
    value.min = 0;
    value.max = 100;
    value.step = 1;
    value.required = true;
    value.placeholder = "0–100";
    value.value = score;
    value.setAttribute("aria-label", "Skill score from 0 to 100");
    const remove = element("button", "danger", "Remove");
    remove.type = "button";
    remove.onclick = () =>
    {
        if (writeBusy) return;
        skillRows = skillRows.filter(item => item.row !== row);
        row.remove();
    };
    skillRows.push(
    {
        row, skill, value
    });
    row.append(skill, value, remove);
    $("skillEditor").append(row);
}

function openEmployee(person = null)
{
    if (writeBusy) return;
    if (!admin)
    {
        pending =
        {
            type: "employee"
        };
        requestLogin();
        return;
    }
    if (phase !== "ready")
    {
        toast("Refresh the directory before managing employees.");
        return;
    }
    editingEmployee = person;
    $("employeeForm").reset();
    $("employeeHeading").textContent = person ? "Edit employee" : "Add employee";
    $("saveEmployee").textContent = person ? "Save changes" : "Add employee";
    $("employeeName").value = person?.name || "";
    $("employeeRole").value = person?.role || "";
    $("employeeTeam").value = person?.team || "";
    $("employeeCompetency").value = person?.competency || "";
    $("employeeAvatar").value = person?.avatar_url || "";
    $("employeePublic").checked = person?.is_public || false;
    $("employeeMessage").textContent = "";
    $("skillEditor").replaceChildren();
    skillRows = [];
    if (person && person.skills) Object.entries(person.skills).forEach(([name, score]) => addSkillRow(name, score));
    show("employeeDialog");
}
for (const id of ["heroAdd", "sidebarAdd"]) $(id).onclick = () => openEmployee();
$("addSkill").onclick = () =>
{
    if (!writeBusy) addSkillRow();
};
$("profileEdit").onclick = () =>
{
    if (!admin || !selectedEmployee || writeBusy) return;
    close("profileDialog");
    openEmployee(selectedEmployee);
};
$("goalEdit").onclick = () =>
{
    if (!admin || !currentGoal || writeBusy) return;
    close("goalDialog");
    assignTraining(currentGoal.staff_id, currentGoal);
};

function validAvatar(value)
{
    if (!value) return true;
    try
    {
        const url = new URL(value);
        return url.protocol === "https:" && url.hostname === "randomuser.me" && url.pathname.startsWith("/api/portraits/") && !url.username && !url.password && !url.port;
    }
    catch
    {
        return false;
    }
}

$("employeeForm").onsubmit = async event =>
{
    event.preventDefault();
    if (!admin || writeBusy) return;
    const name = $("employeeName").value.trim(), role = $("employeeRole").value.trim();
    const department = $("employeeTeam").value.trim(), competency = $("employeeCompetency").value.trim();
    const avatar = $("employeeAvatar").value.trim();
    const entries = [], seen = new Set();
    if (!name || !role || !department || !competency || name.length > 100 || role.length > 100 || department.length > 80 || competency.length > 120)
    {
        $("employeeMessage").textContent = "Complete all required profile fields.";
        return;
    }
    if (avatar.length > 300 || !validAvatar(avatar))
    {
        $("employeeMessage").textContent = "Use a valid HTTPS Random User portrait URL or leave the field blank.";
        return;
    }
    for (const item of skillRows)
    {
        const label = item.skill.value.trim(), score = Number(item.value.value);
        if (!label || label.length > 60 || seen.has(label.toLowerCase()) || item.value.value === "" || !Number.isInteger(score) || score < 0 || score > 100)
        {
            $("employeeMessage").textContent = "Enter unique skill names and whole-number scores from 0 to 100.";
            return;
        }
        seen.add(label.toLowerCase());
        entries.push([label, score]);
    }
    const record =
    {
        name,
        role,
        team: department,
        competency,
        avatar_url: avatar || null,
        skills: Object.fromEntries(entries),
        is_public: $("employeePublic").checked
    };
    const original = editingEmployee, access = authVersion;
    busy(true);
    try
    {
        const query = original
            ? db.from("education_staff").update(record).eq("id", original.id)
            : db.from("education_staff").insert(record);
        const
        {
            data, error
        } = await query.select("id").maybeSingle();
        if (error || !data) throw error || Error("Not saved");
        if (access !== authVersion) return;
        close("employeeDialog");
        toast(original ? "Employee updated." : "Employee added.");
        team = "All teams";
        $("searchInput").value = "";
        setView("profiles");
        await loadData();
    }
    catch
    {
        if (access === authVersion) $("employeeMessage").textContent = "Unable to save employee. Check your connection and details, then try again.";
    }
    finally
    {
        busy(false);
    }
};

function openDelete(kind, record)
{
    if (!admin || writeBusy || !record || phase !== "ready") return;
    const count = kind === "employee" ? personGoals(record).length : 0;
    deleteTarget =
    {
        kind, record, count
    };
    $("deleteHeading").textContent = kind === "employee" ? "Delete employee?" : "Delete training?";
    $("deleteDescription").textContent = kind === "employee"
        ? 'Delete "' + record.name + '" and ' + count + " assigned training record(s)? This permanently removes the profile, skills and linked training."
        : 'Delete "' + record.title + '"? This permanently removes the training record and its progress.';
    $("deleteMessage").textContent = "";
    close(kind === "employee" ? "profileDialog" : "goalDialog");
    show("deleteDialog");
}
$("profileDelete").onclick = () => openDelete("employee", selectedEmployee);
$("goalDelete").onclick = () => openDelete("training", currentGoal);
$("confirmDelete").onclick = async () =>
{
    if (!admin || writeBusy || !deleteTarget) return;
    const target = deleteTarget, access = authVersion;
    busy(true);
    try
    {
        if (target.kind === "employee")
        {
            const
            {
                error
            } = await db.rpc("delete_education_employee",
            {
                target_staff_id: target.record.id,
                expected_goal_count: target.count
            });
            if (error) throw error;
        }
        else
        {
            const
            {
                data, error
            } = await db.from("education_goals").delete().eq("id", target.record.id).eq("progress", target.record.progress).select("id").maybeSingle();
            if (error || !data) throw error || Error("Record changed");
        }
        if (access !== authVersion) return;
        close("deleteDialog");
        deleteTarget = null;
        toast(target.kind === "employee" ? "Employee and linked training deleted." : "Training deleted.");
        await loadData();
    }
    catch
    {
        if (access === authVersion) $("deleteMessage").textContent = "Unable to delete. Cancel, refresh the directory and confirm again.";
    }
    finally
    {
        busy(false);
    }
};

// Optional email/password admin login. Guest visits remain read-only.

function requestLogin()
{
    $("loginMessage").textContent = "";
    $("loginPassword").value = "";
    show("loginDialog");
}

function loginBusy(value)
{
    $("signInButton").disabled = value;
    $("resetLink").disabled = value;
}
$("loginForm").onsubmit = async event =>
{
    event.preventDefault();
    if (!db)
    {
        $("loginMessage").textContent = "Connection unavailable.";
        return;
    }
    loginBusy(true);
    $("loginMessage").textContent = "Signing in…";
    try
    {
        const
        {
            error
        } = await db.auth.signInWithPassword(
        {
            email: $("loginEmail").value.trim(),
            password: $("loginPassword").value
        });
        if (error) throw error;
    }
    catch
    {
        $("loginMessage").textContent = "Incorrect email or password. Use Set or reset password if needed.";
    }
    finally
    {
        $("loginPassword").value = "";
        loginBusy(false);
    }
};
$("resetLink").onclick = async () =>
{
    if (!$("loginEmail").reportValidity()) return;
    if (!db || location.protocol === "file:")
    {
        $("loginMessage").textContent = "Open with Live Server first.";
        return;
    }
    loginBusy(true);
    try
    {
        const
        {
            error
        } = await db.auth.resetPasswordForEmail($("loginEmail").value.trim(),
        {
            redirectTo: location.origin + location.pathname
        });
        if (error) throw error;
        $("loginMessage").textContent = "If the address is registered, a secure reset link will arrive. Keep Live Server running and open the link on this device.";
    }
    catch
    {
        $("loginMessage").textContent = "Unable to send reset link. Wait and try again.";
    }
    finally
    {
        loginBusy(false);
    }
};
$("loginDialog").addEventListener("close", () =>
{
    $("loginPassword").value = "";
    if (!admin) pending = null;
});

function openPasswordSetup()
{
    if (!admin) return;
    recoveryPending = true;
    close("loginDialog");
    $("resetForm").reset();
    $("resetMessage").textContent = "";
    show("resetDialog");
}
$("resetForm").onsubmit = async event =>
{
    event.preventDefault();
    if (!admin || !recoveryPending) return;
    const password = $("newPassword").value;
    if (password.length < 12 || password !== $("confirmPassword").value)
    {
        $("resetMessage").textContent = "Enter matching passwords of at least 12 characters.";
        return;
    }
    $("savePassword").disabled = true;
    try
    {
        const
        {
            error
        } = await db.auth.updateUser(
        {
            password
        });
        if (error) throw error;
        recoveryPending = false;
        close("resetDialog");
        $("resetForm").reset();
        toast("Password saved. Use email and password next time.");
    }
    catch
    {
        $("resetMessage").textContent = "Unable to save password. Request a fresh link or use a stronger password.";
    }
    finally
    {
        $("savePassword").disabled = false;
    }
};
$("resetDialog").addEventListener("close", () =>
{
    $("resetForm").reset();
    if (recoveryPending)
    {
        recoveryPending = false;
        signOut();
    }
});

function showAccess()
{
    $("adminButton").textContent = admin ? "Sign out": "Admin sign in";
    $("accountMark").textContent = admin ? "A": "G";
    $("workspaceRole").textContent = admin ? "Administrator access": "Guest access";
}

function clearPrivateView()
{
    staff = [];
    goals = [];
    phase = "loading";
    currentGoal = null;
    selectedEmployee = null;
    editingEmployee = null;
    editingGoal = null;
    deleteTarget = null;
    skillRows = [];
    for (const id of ["profileDialog", "goalDialog", "assignDialog", "employeeDialog", "deleteDialog"]) close(id);
    $("employeeForm").reset();
    $("skillEditor").replaceChildren();
    $("employeeMessage").textContent = "";
    $("deleteDescription").textContent = "";
    $("deleteMessage").textContent = "";
    $("profileBody").replaceChildren();
    $("assignStaff").replaceChildren();
    $("assignForm").reset();
    for (const id of ["detailTitle", "detailStaff", "detailDescription", "detailDate", "detailMinutes", "detailStatus", "detailPercent", "goalMessage"]) $(id).textContent = "";
    $("goalProgress").value = 0;
    showAccess();
    render();
}

async function signOut()
{
    if (!db || writeBusy) return;
    admin = false;
    sessionUser = null;
    authVersion++;
    loadVersion++;
    pending = null;
    recoveryIntent = false;
    recoveryPending = false;
    recoveryHandled = false;
    close("resetDialog");
    clearPrivateView();
    const
    {
        error
    } = await db.auth.signOut(
    {
        scope: "local"
    });
    if (error)
    {
        phase = "error";
        connection(false);
        render();
        toast("Sign-out failed. Reload and try again.");
    }
}
$("adminButton").onclick = () => admin ? signOut(): requestLogin();

async function verifyAdmin(session, recovery = false)
{
    const check = ++authVersion;
    ++loadVersion;
    admin = false;
    sessionUser = null;
    recoveryPending = false;
    close("resetDialog");
    clearPrivateView();
    if (session)
    {
        try
        {
            const
            {
                data,
                error
            } = await db.from("dashboard_admins").select("user_id").eq("user_id", session.user.id).maybeSingle();
            if (check !== authVersion) return;
            admin = !error && Boolean(data);
            if (admin) sessionUser = session.user;
            else if ($("loginDialog").open) $("loginMessage").textContent = "This account is not authorized to manage training.";
        }
        catch
        {
            if (check !== authVersion) return;
            if ($("loginDialog").open) $("loginMessage").textContent = "Unable to verify administrator access.";
        }
    }
    if (check !== authVersion) return;
    showAccess();
    if (admin) close("loginDialog");
    await loadData();
    if (check !== authVersion || !admin) return;
    if (recovery && !recoveryHandled)
    {
        recoveryHandled = true;
        recoveryIntent = false;
        openPasswordSetup();
        return;
    }
    const action = pending;
    pending = null;
    if (action?.type === "assign") assignTraining(action.id);
    else if (action?.type === "employee") openEmployee();
    else if (action?.type === "goal")
    {
        const goal = goals.find(g => g.id === action.id);
        if (goal) openGoal(goal);
    }
}
for (const id of ["goalDialog", "assignDialog", "employeeDialog", "deleteDialog"]) $(id).addEventListener("cancel", e =>
{
    if (writeBusy) e.preventDefault();
});
document.querySelectorAll("[data-close]").forEach(button => button.onclick = () =>
{
    if (writeBusy && ["goalDialog", "assignDialog", "employeeDialog", "deleteDialog"].includes(button.dataset.close)) return;
    close(button.dataset.close);
});
if (db) db.auth.onAuthStateChange((event, session) =>
{
    if (event === "PASSWORD_RECOVERY" && session) recoveryIntent = true;
    if (event === "SIGNED_OUT")
    {
        recoveryIntent = false;
        recoveryHandled = false;
    }
    if (["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT", "PASSWORD_RECOVERY", "TOKEN_REFRESHED"].includes(event))
    {
        if ((event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && admin && sessionUser?.id === session?.user?.id && !recoveryIntent) return;
        setTimeout(() => verifyAdmin(session, Boolean(session && recoveryIntent && !recoveryHandled)), 0);
    }
});
else loadData();
