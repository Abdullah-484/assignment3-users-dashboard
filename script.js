// PeopleHub — HTML, CSS, JavaScript and a real Supabase backend.
// The publishable key is safe to use in the browser. RLS protects the database.
const $ = id => document.getElementById(id);
const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
let users = [], session = null, currentEdit = null, currentProfile = null, pendingDelete = null;
let channel = null, realtime = false, starting = false, previewUrl = null, loadVersion = 0, toastTimer;
const avatars = "dashboard-avatars";

function make(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}
function notify(text, error = false) {
  $("toast").textContent = text;
  $("toast").classList.toggle("error-toast", error);
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").hidden = true, 4500);
}
function setConnection(text, online) {
  $("connection").replaceChildren(make("i"), document.createTextNode(" " + text));
  $("connection").classList.toggle("offline", !online);
  $("sideStatus").textContent = online ? "Database connected" : text;
}
function avatar(user, extra = "") {
  const box = make("div", "avatar " + extra, (user.name || "?").split(/\s+/).map(n => n[0]).slice(0, 2).join("").toUpperCase());
  if (user.photoUrl) {
    const image = make("img");
    image.src = user.photoUrl;
    image.alt = user.name + " profile photo";
    image.onerror = () => image.remove();
    box.append(image);
  }
  return box;
}
function detail(icon, text) {
  const row = make("div");
  row.append(make("span", "", icon), document.createTextNode(text));
  return row;
}
function card(user) {
  const el = make("article", "user-card");
  const identity = make("div", "identity");
  const email = make("p", "user-email", user.email);
  email.title = user.email;
  identity.append(make("h3", "", user.name), email);
  const details = make("div", "details");
  details.append(detail("⌖", user.city), detail("☎︎", user.phone));
  const actions = make("div", "card-actions");
  const view = make("button", "view-profile", "View profile");
  view.onclick = () => showProfile(user);
  const edit = make("button", "", "✎");
  edit.title = "Edit " + user.name; edit.setAttribute("aria-label", edit.title);
  edit.onclick = () => openEditor(user);
  const del = make("button", "delete", "×");
  del.title = "Delete " + user.name; del.setAttribute("aria-label", del.title);
  del.onclick = () => openDelete(user);
  actions.append(view, edit, del);
  el.append(avatar(user), identity, details, actions);
  return el;
}
function renderUsers() {
  const query = $("search").value.toLowerCase().trim();
  let filtered = users.filter(u => [u.name,u.email,u.city,u.phone].join(" ").toLowerCase().includes(query));
  if ($("sort").value === "name") filtered.sort((a,b) => a.name.localeCompare(b.name));
  $("totalUsers").textContent = users.length;
  $("recentUsers").textContent = users.filter(u => Date.now() - new Date(u.created_at).getTime() < 7 * 86400000).length;
  $("photoCount").textContent = users.filter(u => u.photo_path || u.image_url).length;
  $("resultCount").textContent = filtered.length;
  $("users").replaceChildren(...filtered.map(card));
  $("dashboardMessage").textContent = filtered.length ? "" : query ? "No users match your search." : "No users yet. Add your first user.";
}

// READ: fetch each record from Supabase, not from HTML.
async function loadUsers() {
  if (!client) return;
  const version = ++loadVersion;
  $("refresh").disabled = true;
  try {
    const { data, error } = await client.from("managed_users").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    const records = await Promise.all(data.map(async user => {
      let photoUrl = user.image_url || "";
      if (user.photo_path) {
        const { data: signed } = await client.storage.from(avatars).createSignedUrl(user.photo_path, 3600);
        photoUrl = signed?.signedUrl || "";
      }
      return { ...user, photoUrl };
    }));
    if (version !== loadVersion) return;
    users = records;
    renderUsers();
    setConnection(realtime ? "Live updates on" : "Database connected", true);
  } catch (error) {
    if (version !== loadVersion) return;
    $("dashboardMessage").textContent = "Could not load users: " + error.message;
    setConnection("Connection error", false);
  } finally {
    if (version === loadVersion) $("refresh").disabled = false;
  }
}

// Visitors can read published profiles; verified administrators can make changes.
function requestAdmin() {
  $("loginMessage").textContent = "";
  if (!$("login").open) $("login").showModal();
}
$("adminAccess").onclick = requestAdmin;
$("closeLogin").onclick = () => $("login").close();
async function subscribeUsers() {
  if (channel) await client.removeChannel(channel);
  channel = client.channel("peoplehub-changes").on("postgres_changes", {
    event: "*", schema: "public", table: "managed_users"
  }, () => loadUsers()).subscribe(status => {
    realtime = status === "SUBSCRIBED";
    if (realtime) setConnection("Live updates on", true);
  });
}
async function startSession(newSession) {
  if (!newSession || !client || starting || session) return;
  starting = true;
  const { data, error } = await client.from("dashboard_admins").select("user_id").eq("user_id",newSession.user.id).maybeSingle();
  if (error || !data) {
    notify(error ? "Could not verify access: " + error.message : "This account is not authorized.", true);
    await client.auth.signOut();
    starting = false;
    return;
  }
  session = newSession;
  starting = false;
  if ($("login").open) $("login").close();
  $("accessLabel").textContent = "Administrator";
  $("adminEmail").textContent = session.user.email;
  $("adminAccess").hidden = true;
  $("logout").hidden = false;
  $("loginMessage").textContent = "";
  await loadUsers();
  await subscribeUsers();
}
async function resetSession() {
  session = null; loadVersion++;
  users = [];
  if (channel) await client.removeChannel(channel);
  channel = null; realtime = false; starting = false;
  $("accessLabel").textContent = "Visitor";
  $("adminEmail").textContent = "View directory";
  $("adminAccess").hidden = false;
  $("logout").hidden = true;
  $("users").replaceChildren();
  await loadUsers();
  await subscribeUsers();
}
$("loginForm").onsubmit = async event => {
  event.preventDefault();
  if (!client) { $("loginMessage").textContent = "Supabase library could not load. Check your internet connection."; return; }
  if (!["http:", "https:"].includes(location.protocol)) {
    $("loginMessage").textContent = "Open this file with VS Code Live Server on port 5500.";
    return;
  }
  $("loginButton").disabled = true;
  $("loginMessage").textContent = "Sending sign-in link…";
  try {
    const { error } = await client.auth.signInWithOtp({
      email: $("loginEmail").value.trim(),
      options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname }
    });
    if (error) throw error;
    $("loginMessage").textContent = "Check your email and open the sign-in link in this browser. Keep Live Server running.";
  } catch (error) {
    $("loginMessage").textContent = error.message;
  } finally { $("loginButton").disabled = false; }
};
$("logout").onclick = async () => {
  const { error } = await client.auth.signOut();
  if (error) notify(error.message, true);
};
$("refresh").onclick = loadUsers;
$("search").oninput = renderUsers;
$("sort").onchange = renderUsers;
$("overviewNav").onclick = () => { $("search").value = ""; renderUsers(); window.scrollTo(0,0); };
function setView(list) {
  $("users").classList.toggle("list", list);
  $("listView").classList.toggle("selected", list);
  $("gridView").classList.toggle("selected", !list);
  $("listView").setAttribute("aria-pressed", String(list));
  $("gridView").setAttribute("aria-pressed", String(!list));
}
$("gridView").onclick = () => setView(false);
$("listView").onclick = () => setView(true);

// PROFILE and editor
function showProfile(user) {
  currentProfile = user;
  const details = make("div", "details");
  details.append(detail("✉",user.email), detail("⌖",user.city), detail("☎︎",user.phone), detail("▦","Added " + new Date(user.created_at).toLocaleDateString()));
  $("profileBody").replaceChildren(avatar(user), make("h3","",user.name), details);
  $("profile").showModal();
}
$("closeProfile").onclick = () => $("profile").close();
$("profileEdit").onclick = () => { $("profile").close(); openEditor(currentProfile); };
function clearPreview() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
}
function setPreview(user) {
  const el = avatar(user, "preview");
  el.id = "photoPreview";
  $("photoPreview").replaceWith(el);
}
function openEditor(user = null) {
  if (!session) { requestAdmin(); return; }
  currentEdit = user;
  clearPreview();
  $("userForm").reset();
  $("formTitle").textContent = user ? "Edit user" : "Add user";
  $("formMessage").textContent = "";
  for (const field of ["name","email","city","phone"]) $(field).value = user ? user[field] : "";
  $("publicProfile").checked = !!user?.is_public;
  setPreview(user || { name: "New user" });
  $("editor").showModal();
}
$("addUser").onclick = () => openEditor();
$("closeEditor").onclick = $("cancelEditor").onclick = () => { if (!$("saveUser").disabled) $("editor").close(); };
$("editor").addEventListener("close", clearPreview);
$("editor").addEventListener("cancel", e => { if ($("saveUser").disabled) e.preventDefault(); });
$("photo").onchange = () => {
  clearPreview();
  const file = $("photo").files[0];
  if (!file) { setPreview(currentEdit || { name: "New user" }); return; }
  previewUrl = URL.createObjectURL(file);
  setPreview({ name: $("name").value || "New user", photoUrl: previewUrl });
};

// CREATE / UPDATE: upload selected picture to PRIVATE Storage, then save the row.
$("userForm").onsubmit = async event => {
  event.preventDefault();
  if (!session) return;
  $("saveUser").disabled = true;
  $("formMessage").textContent = "";
  let uploaded = null, saved = false;
  const oldPhoto = currentEdit?.photo_path;
  try {
    const values = { is_public: $("publicProfile").checked };
    for (const field of ["name","email","city","phone"]) {
      values[field] = $(field).value.trim();
      if (!values[field]) throw new Error("Please fill every field.");
    }
    const file = $("photo").files[0];
    if (file) {
      const allowed = { "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp" };
      if (!allowed[file.type] || file.size > 5 * 1024 * 1024) throw new Error("Choose a JPG, PNG or WebP image under 5 MB.");
      const path = session.user.id + "/" + crypto.randomUUID() + "." + allowed[file.type];
      const { error } = await client.storage.from(avatars).upload(path, file, { contentType: file.type });
      if (error) throw error;
      uploaded = path;
      values.photo_path = path;
      values.image_url = null;
    }
    const query = currentEdit
      ? client.from("managed_users").update(values).eq("id",currentEdit.id)
      : client.from("managed_users").insert(values);
    const { error } = await query.select("id").single();
    if (error) throw error;
    saved = true;
    const wasEdit = !!currentEdit;
    let cleanupError = false;
    if (uploaded && oldPhoto) {
      const { error: removeError } = await client.storage.from(avatars).remove([oldPhoto]);
      cleanupError = !!removeError;
    }
    $("editor").close();
    notify(cleanupError ? "Saved, but old image cleanup failed." : wasEdit ? "User updated in Supabase." : "New user saved to Supabase.", cleanupError);
    await loadUsers();
  } catch (error) {
    if (uploaded && !saved) await client.storage.from(avatars).remove([uploaded]);
    $("formMessage").textContent = error.message;
  } finally { $("saveUser").disabled = false; }
};

// DELETE: confirm first; remove the database row and its uploaded picture.
function openDelete(user) {
  if (!session) { requestAdmin(); return; }
  pendingDelete = user;
  $("deleteText").textContent = "Remove " + user.name + " from your directory?";
  $("deleteError").textContent = "";
  $("confirmDelete").showModal();
}
$("closeDelete").onclick = $("cancelDelete").onclick = () => { if (!$("deleteUser").disabled) $("confirmDelete").close(); };
$("confirmDelete").addEventListener("cancel", e => { if ($("deleteUser").disabled) e.preventDefault(); });
$("deleteUser").onclick = async () => {
  if (!pendingDelete || !session) return;
  $("deleteUser").disabled = true;
  try {
    const { error } = await client.from("managed_users").delete().eq("id",pendingDelete.id).select("id").single();
    if (error) throw error;
    let cleanupError = false;
    if (pendingDelete.photo_path) {
      const { error: removeError } = await client.storage.from(avatars).remove([pendingDelete.photo_path]);
      cleanupError = !!removeError;
    }
    $("confirmDelete").close();
    notify(cleanupError ? "User deleted, but image cleanup failed." : "User deleted from Supabase.", cleanupError);
    await loadUsers();
  } catch (error) {
    $("deleteError").textContent = error.message;
  } finally { $("deleteUser").disabled = false; }
};

// Restore the session after the email link opens the dashboard or a page refresh.
if (client) {
  const params = new URLSearchParams(location.hash.slice(1));
  if (params.get("error_description")) $("loginMessage").textContent = params.get("error_description");
  client.auth.onAuthStateChange((event,newSession) => {
    if (event === "SIGNED_OUT") setTimeout(() => resetSession(), 0);
    else if (newSession && !session) setTimeout(() => startSession(newSession), 0);
    else if (event === "INITIAL_SESSION" && !newSession) setTimeout(() => resetSession(), 0);
  });
} else {
  $("dashboardMessage").textContent = "Could not load Supabase. Check your internet connection.";
  setConnection("Connection error", false);
}
