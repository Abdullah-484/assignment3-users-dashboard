// Connect to the live database with a public publishable key.
const SUPABASE_URL = "https://jvpclfmkzqdiwvaefiwm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_70idWtlEAPENuCAFyLqMww_wEHcxS-2";
const $ = id => document.getElementById(id);
const db = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
let staff = [], goals = [], team = "All teams", currentGoal = null;
let admin = false, loadId = 0;
let goalStatus = "all";
const symbols = { Article: "▤", Video: "▶", Course: "▣" };

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function connection(connected) {
  $("connection").replaceChildren(element("i"), document.createTextNode(connected ? " Live" : " Offline"));
  $("connection").classList.toggle("offline", !connected);
}
function toast(text) {
  $("toast").textContent = text;
  $("toast").hidden = false;
  setTimeout(() => $("toast").hidden = true, 4500);
}
function dateText(date) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-US", { month:"short", day:"numeric" });
}
function bar(value) {
  const outer = element("div", "track");
  const fill = element("span");
  fill.style.width = Math.max(0, Math.min(100, Number(value))) + "%";
  outer.append(fill);
  return outer;
}
function statusLabel(kind) {
  return element("span", "kind " + kind.toLowerCase(), kind);
}

// SELECT: staff information, skills and goals are loaded from Supabase.
async function loadData() {
  if (!db) {
    $("message").textContent = "Unable to load the learning board. Check your internet connection and refresh.";
    $("message").className = "message error";
    connection(false);
    return;
  }
  const version = ++loadId;
  $("refreshButton").disabled = true;
  try {
    const [people, courses] = await Promise.all([
      db.from("education_staff").select("*").order("id"),
      db.from("education_goals").select("*").order("id")
    ]);
    if (people.error) throw people.error;
    if (courses.error) throw courses.error;
    if (version !== loadId) return;
    staff = people.data;
    goals = courses.data;
    connection(true);
    $("message").className = "message";
    render();
  } catch (error) {
    if (version !== loadId) return;
    console.error(error);
    $("message").textContent = "Unable to load team activity. Please try refreshing.";
    $("message").className = "message error";
    connection(false);
  } finally {
    if (version === loadId) $("refreshButton").disabled = false;
  }
}
function renderStats() {
  const completed = goals.filter(g => g.progress === 100).length;
  const rate = goals.length ? Math.round(completed / goals.length * 100) : 0;
  $("staffCount").textContent = staff.length;
  $("activeCount").textContent = goals.length - completed;
  $("completedCount").textContent = completed;
  $("completionRate").textContent = rate + "%";
  $("completionBar").style.width = rate + "%";
}
function renderTeams() {
  const teams = ["All teams", ...new Set(staff.map(s => s.team))];
  $("teamFilters").replaceChildren();
  for (const name of teams) {
    const button = element("button", "team-tab" + (team === name ? " active" : ""), name);
    button.type = "button";
    button.setAttribute("aria-pressed", String(team === name));
    button.append(element("span", "tab-count", name === "All teams" ? staff.length : staff.filter(s => s.team === name).length));
    button.onclick = () => { team = name; render(); };
    $("teamFilters").append(button);
  }
}
function staffProfile(person) {
  const panel = element("div", "person");
  const identity = element("div", "identity");
  const avatar = element("div", "avatar", person.name.split(" ").map(n => n[0]).slice(0,2).join(""));
  if (person.avatar_url) {
    const photo = element("img");
    photo.src = person.avatar_url;
    photo.alt = person.name + " profile photo";
    photo.loading = "lazy";
    photo.onerror = () => photo.remove();
    avatar.append(photo);
  }
  const details = element("div");
  const skills = Object.entries(person.skills || {});
  const average = skills.length ? Math.round(skills.reduce((sum, item) => sum + Number(item[1]), 0) / skills.length) : 0;
  details.append(element("h3", "", person.name), element("p", "", person.role + " · " + person.team), element("span", "points", average + " skill points"));
  identity.append(avatar, details);
  const competency = element("p", "competency", "Key skill: ");
  competency.append(element("b", "", person.competency));
  const skillGrid = element("div", "skills");
  for (const [name, value] of skills) {
    const block = element("div", "skill");
    const label = element("div", "skill-text");
    label.append(element("span", "", name), element("span", "", value + "%"));
    block.append(label, bar(value));
    skillGrid.append(block);
  }
  panel.append(identity, competency, skillGrid);
  return panel;
}
function goalCard(goal) {
  const done = goal.progress === 100;
  const card = element("button", "goal-card" + (done ? " completed" : ""));
  card.type = "button";
  card.setAttribute("aria-label", goal.title + ", " + goal.progress + "% complete");
  const top = element("div", "goal-top");
  top.append(statusLabel(goal.kind), element("span", "due", "◷ " + dateText(goal.due_date)));
  const progress = element("div", "goal-bottom");
  progress.append(bar(goal.progress), element("span", "", goal.progress + "%"));
  card.append(top, element("h3", "", goal.title), element("p", "goal-desc", goal.description), progress);
  if (done) card.append(element("span", "complete-text", "✓ Completed"));
  card.onclick = () => openGoal(goal);
  return card;
}
function goalGroup(items, completed) {
  const group = element("div", "goal-group" + (completed ? " done" : ""));
  group.append(element("p", "column-caption", completed ? "Completed" : "Active goals"));
  if (!items.length) group.append(element("div", "empty-column", completed ? "No completed goals" : "No active goals"));
  else items.forEach(goal => group.append(goalCard(goal)));
  return group;
}
function render() {
  renderStats();
  renderTeams();
  const query = $("searchInput").value.trim().toLowerCase();
  const visible = staff.filter(person => {
    const personMatch = [person.name, person.role, person.team, person.competency].join(" ").toLowerCase().includes(query);
    const items = goals.filter(g => g.staff_id === person.id && matchesStatus(g));
    const goalMatch = items.some(g => [g.title,g.kind,g.description].join(" ").toLowerCase().includes(query));
    return (team === "All teams" || person.team === team) &&
      (goalStatus === "all" || items.length > 0) && (personMatch || goalMatch);
  });
  $("staffRows").replaceChildren();
  $("boardCount").textContent = visible.length + " of " + staff.length + " staff members";
  $("message").textContent = visible.length ? "" : "No staff or goals match your search.";
  for (const person of visible) {
    const items = goals.filter(g => g.staff_id === person.id);
    const row = element("article", "staff-row");
    row.append(staffProfile(person));
    if (goalStatus !== "completed") row.append(goalGroup(items.filter(g => g.progress < 100), false));
    if (goalStatus !== "active") row.append(goalGroup(items.filter(g => g.progress === 100), true));
    $("staffRows").append(row);
  }
}
// Sidebar and status filter share the same learning-board view.
function matchesStatus(goal) {
  return goalStatus === "all" || (goalStatus === "active" ? goal.progress < 100 : goal.progress === 100);
}
function setView(view) {
  goalStatus = view === "overview" ? "all" : view;
  $("statusFilter").value = goalStatus;
  $("board").dataset.status = goalStatus;
  document.querySelectorAll(".side-nav a").forEach(link => {
    const selected = link.dataset.view === view;
    link.classList.toggle("nav-active", selected);
    if (selected) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  render();
}
$("searchInput").addEventListener("input", render);
$("searchInput").addEventListener("keydown", event => {
  if (event.key === "Enter") $("board").scrollIntoView({ block: "start" });
});
$("statusFilter").onchange = () => setView($("statusFilter").value);
document.querySelectorAll(".side-nav a").forEach(link => {
  link.onclick = () => setView(link.dataset.view);
});
$("sidebarAssign").onclick = () => $("assignButton").click();
$("refreshButton").onclick = loadData;

// Goal detail dialog: display the selected database record.
function openGoal(goal) {
  currentGoal = goal;
  $("detailKind").className = "kind " + goal.kind.toLowerCase();
  $("detailKind").textContent = goal.kind;
  $("detailTitle").textContent = goal.title;
  $("detailSymbol").textContent = symbols[goal.kind];
  $("detailStaff").textContent = staff.find(s => s.id === goal.staff_id)?.name || "Staff member";
  $("detailDescription").textContent = goal.description;
  $("detailDate").textContent = dateText(goal.due_date);
  $("detailMinutes").textContent = goal.minutes + " min";
  $("detailStatus").textContent = goal.progress === 100 ? "Completed" : "In progress";
  $("goalProgress").value = goal.progress;
  $("detailPercent").textContent = goal.progress + "%";
  $("goalMessage").textContent = admin ? "Update progress and save your changes." : "Verify workspace access to save changes.";
  $("goalDialog").showModal();
}
$("goalProgress").oninput = () => $("detailPercent").textContent = $("goalProgress").value + "%";
$("saveProgress").onclick = async () => {
  if (!admin) { $("goalDialog").close(); requestLogin(); return; }
  $("saveProgress").disabled = true;
  try {
    const { error } = await db.from("education_goals")
      .update({ progress: Number($("goalProgress").value) }).eq("id", currentGoal.id).select("id").single();
    if (error) throw error;
    $("goalDialog").close();
    toast("Progress updated.");
    await loadData();
  } catch (error) { console.error(error); $("goalMessage").textContent = "Unable to save progress. Please try again."; }
  finally { $("saveProgress").disabled = false; }
};

// CREATE: assign a learning goal to a staff member.
$("assignButton").onclick = () => {
  if (!admin) { requestLogin(); return; }
  $("assignForm").reset();
  $("assignStaff").replaceChildren();
  for (const person of staff) {
    const option = element("option", "", person.name);
    option.value = person.id;
    $("assignStaff").append(option);
  }
  $("assignMessage").textContent = "";
  $("assignDialog").showModal();
};
$("assignForm").onsubmit = async event => {
  event.preventDefault();
  if (!admin) return;
  $("saveGoal").disabled = true;
  try {
    const record = {
      staff_id: Number($("assignStaff").value), title: $("assignTitle").value.trim(),
      kind: $("assignKind").value, description: $("assignDescription").value.trim(),
      due_date: $("assignDate").value, minutes: Number($("assignMinutes").value),
      is_public: $("assignPublic").checked, progress: 0
    };
    if (!record.title || !record.description) throw new Error("Please enter the goal title and description.");
    const { error } = await db.from("education_goals").insert(record).select("id").single();
    if (error) throw error;
    $("assignDialog").close();
    toast("Learning goal assigned.");
    await loadData();
  } catch (error) { console.error(error); $("assignMessage").textContent = "Unable to assign this goal. Check the form and try again."; }
  finally { $("saveGoal").disabled = false; }
};

// The board is public; only the approved administrator can manage goals.
function requestLogin() {
  $("loginMessage").textContent = "";
  $("loginPassword").value = "";
  $("loginDialog").showModal();
}
$("adminButton").onclick = async () => {
  if (admin) {
    const { error } = await db.auth.signOut();
    if (error) toast("Sign-out failed. Please try again.");
  } else requestLogin();
};

// Regular sign-in: password goes to Supabase Auth, not into this source file.
$("loginForm").onsubmit = async event => {
  event.preventDefault();
  if (!db) { $("loginMessage").textContent = "Connection unavailable. Please try again."; return; }
  $("signInButton").disabled = true;
  $("resetLink").disabled = true;
  $("loginMessage").textContent = "";
  try {
    const { error } = await db.auth.signInWithPassword({
      email: $("loginEmail").value.trim(),
      password: $("loginPassword").value
    });
    if (error) throw error;
    $("loginMessage").textContent = "Checking workspace access…";
  } catch (error) {
    $("loginMessage").textContent = "Incorrect email or password. If you have not set a password yet, select Set or reset password.";
  } finally {
    $("loginPassword").value = "";
    $("signInButton").disabled = false;
    $("resetLink").disabled = false;
  }
};

// One-time password setup (or forgotten password): verify email ownership.
$("resetLink").onclick = async () => {
  if (!$("loginEmail").reportValidity()) return;
  if (!db || location.protocol === "file:") {
    $("loginMessage").textContent = "Run the workspace through Live Server and try again.";
    return;
  }
  $("signInButton").disabled = true;
  $("resetLink").disabled = true;
  try {
    const { error } = await db.auth.resetPasswordForEmail(
      $("loginEmail").value.trim(),
      { redirectTo: location.origin + location.pathname }
    );
    if (error) throw error;
    $("loginMessage").textContent = "If this email is registered, a password setup link will arrive. Keep Live Server running and open the link on this device.";
  } catch (error) {
    $("loginMessage").textContent = "Could not send the password link. Wait a moment and try again.";
  } finally {
    $("signInButton").disabled = false;
    $("resetLink").disabled = false;
  }
};

let recoveryPending = false;
function openPasswordSetup() {
  recoveryPending = true;
  if ($("loginDialog").open) $("loginDialog").close();
  $("resetForm").reset();
  $("resetMessage").textContent = "";
  if (!$("resetDialog").open) $("resetDialog").showModal();
}
$("resetForm").onsubmit = async event => {
  event.preventDefault();
  if (!recoveryPending || !db) return;
  const password = $("newPassword").value;
  if (password.length < 12 || password !== $("confirmPassword").value) {
    $("resetMessage").textContent = "Use at least 12 characters and enter the same password twice.";
    return;
  }
  $("savePassword").disabled = true;
  try {
    const { error } = await db.auth.updateUser({ password });
    if (error) throw error;
    recoveryPending = false;
    $("resetForm").reset();
    $("resetDialog").close();
    toast("Password saved. Use your email and password next time.");
  } catch (error) {
    $("resetMessage").textContent = "Unable to save password. Choose a strong password or request a fresh link.";
  } finally {
    $("savePassword").disabled = false;
  }
};
$("resetDialog").addEventListener("close", () => {
  $("resetForm").reset();
  if (recoveryPending) {
    recoveryPending = false;
    db.auth.signOut();
  }
});
async function verifyAdmin(session) {
  admin = false;
  if (!session) {
    loadId++; staff = []; goals = []; team = "All teams";
    renderStats(); $("staffRows").replaceChildren();
    $("message").textContent = "Loading team members…";
  }
  if (session) {
    const { data } = await db.from("dashboard_admins").select("user_id").eq("user_id", session.user.id).maybeSingle();
    admin = Boolean(data);
  }
  $("adminButton").textContent = admin ? "Sign out" : "Manage access";
  if (admin && $("loginDialog").open) $("loginDialog").close();
  if (session && !admin && $("loginDialog").open) {
    $("loginMessage").textContent = "This account is not authorized to manage this workspace.";
  }
  await loadData();
}
document.querySelectorAll("[data-close]").forEach(button => {
  button.onclick = () => $(button.dataset.close).close();
});
if (db) {
  db.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY" && session) {
      setTimeout(() => {
        openPasswordSetup();
        verifyAdmin(session);
      }, 0);
    } else if (event === "INITIAL_SESSION" || event === "SIGNED_IN" || event === "SIGNED_OUT") {
      setTimeout(() => verifyAdmin(session), 0);
    }
  });
} else loadData();
