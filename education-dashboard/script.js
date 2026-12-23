// Public connection only. Passwords and administrator permissions are managed by Auth and RLS.
const SUPABASE_URL = "https://jvpclfmkzqdiwvaefiwm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_70idWtlEAPENuCAFyLqMww_wEHcxS-2";
const $ = id => document.getElementById(id);
const authLink = new URLSearchParams(location.hash.slice(1));
const recoveryFromLink = authLink.get("type") === "recovery";
const expiredLink = authLink.has("error") || authLink.has("error_code");
const db = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
let staff = [], goals = [], team = "All teams", employeeTeam = "All teams";
let currentGoal = null, admin = false, sessionUser = null, authRevision = 0, loadId = 0;
let phase = "loading", view = "overview", goalStatus = "all", passwordMode = null;
let pendingAction = null, toastTimer, recoveryIntent = recoveryFromLink, recoveryHandled = false;
const views = ["overview", "employees", "training", "achievements", "reports"];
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
  clearTimeout(toastTimer);
  $("toast").textContent = text;
  $("toast").hidden = false;
  toastTimer = setTimeout(() => $("toast").hidden = true, 4500);
}
function today() {
  const date = new Date();
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
}
function dateText(date) {
  if (!date) return "Not set";
  return new Date(date + "T00:00:00").toLocaleDateString("en-US", {month:"short", day:"numeric", year:"numeric"});
}
function shortDate(date) {
  return date ? new Date(date+"T00:00:00").toLocaleDateString("en-US",{month:"short",day:"numeric"}) : "Not set";
}
function overdue(goal) { return goal.progress < 100 && goal.due_date < today(); }
function status(goal) { return goal.progress === 100 ? "Completed" : overdue(goal) ? "Overdue" : "In progress"; }
function percent(done, total) { return total ? Math.round(done / total * 100) : 0; }
function bar(value) {
  const outer = element("div", "track");
  const fill = element("span");
  const amount = Math.max(0, Math.min(100, Number(value) || 0));
  outer.setAttribute("role", "progressbar");
  outer.setAttribute("aria-label", "Progress");
  outer.setAttribute("aria-valuemin", "0");
  outer.setAttribute("aria-valuemax", "100");
  outer.setAttribute("aria-valuenow", String(amount));
  fill.style.width = amount + "%";
  outer.append(fill);
  return outer;
}
function empty(text) { return element("p", "empty-state", text); }
function statusLabel(kind) { return element("span", "kind " + kind.toLowerCase(), kind); }
function showDialog(id) { if (!$(id).open) $(id).showModal(); }
function closeDialog(id) { if ($(id).open) $(id).close(); }

function summarize(items) {
  const completed = items.filter(g => g.progress === 100).length;
  return { total: items.length, active: items.length - completed, completed,
    overdue: items.filter(overdue).length, rate: percent(completed, items.length) };
}
function departments() {
  return [...new Set(staff.map(p => p.team))].sort().map(name => {
    const members = staff.filter(p => p.team === name);
    const ids = new Set(members.map(p => p.id));
    return { name, employees: members.length, ...summarize(goals.filter(g => ids.has(g.staff_id))) };
  });
}

// Read only the fields the dashboard displays. RLS decides which records may be returned.
async function loadData() {
  const version = ++loadId;
  const access = authRevision;
  if (!db) {
    phase = "error";
    connection(false);
    render();
    return;
  }
  phase = "loading";
  render();
  $("refreshButton").disabled = $("employeeRefresh").disabled = true;
  try {
    let peopleQuery=db.from("education_staff").select("id,name,role,team,competency,avatar_url,skills");
    let trainingQuery=db.from("education_goals").select("id,staff_id,title,kind,description,progress,due_date,minutes");
    // Guests explicitly request public records, in addition to the database's RLS.
    if(!admin){peopleQuery=peopleQuery.eq("is_public",true);trainingQuery=trainingQuery.eq("is_public",true);}
    const [people,training]=await Promise.all([peopleQuery.order("id"),trainingQuery.order("id")]);
    if (people.error || training.error) throw new Error("Read failed");
    if (version !== loadId || access !== authRevision) return;
    staff = people.data || [];
    const ids = new Set(staff.map(person => person.id));
    goals = (training.data || []).filter(goal => ids.has(goal.staff_id));
    const teams = staff.map(person => person.team);
    if (team !== "All teams" && !teams.includes(team)) team = "All teams";
    if (employeeTeam !== "All teams" && !teams.includes(employeeTeam)) employeeTeam = "All teams";
    phase = "ready";
    connection(true);
    render();
  } catch {
    if (version !== loadId || access !== authRevision) return;
    staff = []; goals = [];
    phase = "error";
    connection(false);
    render();
  } finally {
    if (version === loadId) $("refreshButton").disabled = $("employeeRefresh").disabled = false;
  }
}
function renderNotice() {
  $("dataNotice").hidden = phase === "ready";
  $("dataNotice").classList.toggle("error", phase === "error");
  $("dataMessage").textContent = phase === "error" ? "Unable to load records. Check your connection and retry." : "Loading your workspace…";
  $("retryButton").hidden = phase !== "error";
  $("accessNote").textContent = admin ? "Administrator access · training changes are saved to your workspace." :
    "Guest preview · fictional employee records only. Sign in to manage training.";
}
function departmentLine(label, summary) {
  const line = element("div", "department-line");
  const top = element("div", "department-line-top");
  top.append(element("strong", "", label), element("span", "", summary.completed + " of " + summary.total + " complete · " + summary.rate + "%"));
  line.append(top, bar(summary.rate));
  return line;
}
function renderOverview() {
  const total = summarize(goals);
  const ready = phase === "ready";
  $("staffCount").textContent = ready ? staff.length : "—";
  $("activeCount").textContent = ready ? total.active : "—";
  $("completedCount").textContent = ready ? total.completed : "—";
  $("completionRate").textContent = ready ? total.rate + "%" : "—";
  $("departmentCount").textContent = ready ? departments().length + " departments" : "Across all departments";
  $("overdueCount").textContent = ready ? total.overdue + " overdue" : "Upcoming deadlines";
  $("completionBar").style.width = ready ? total.rate + "%" : "0%";
  $("departmentSummary").replaceChildren();
  $("deadlineList").replaceChildren();
  if (!ready) return;
  const teams = departments();
  teams.forEach(item => $("departmentSummary").append(departmentLine(item.name, item)));
  if (!teams.length) $("departmentSummary").append(empty("No departments to report."));
  const deadlines = goals.filter(goal => goal.progress < 100).sort((a,b) => a.due_date.localeCompare(b.due_date)).slice(0,5);
  for (const goal of deadlines) {
    const item = element("button", "deadline-item"); item.type = "button";
    const info = element("div", "deadline-info");
    const person = staff.find(p => p.id === goal.staff_id);
    info.append(element("h3", "", goal.title), element("p", "", person.name + " · " + goal.progress + "% complete"));
    item.append(info, element("span", "date-tag" + (overdue(goal) ? " overdue" : ""), overdue(goal) ? "Overdue · " + dateText(goal.due_date) : dateText(goal.due_date)));
    item.onclick = () => openGoal(goal);
    $("deadlineList").append(item);
  }
  if (!deadlines.length) $("deadlineList").append(empty("No unfinished training goals."));
}
function staffProfile(person) {
  const panel = element("div", "person");
  const identity = element("div", "identity");
  const avatar = element("div", "avatar", person.name.split(" ").filter(Boolean).map(n => n[0]).slice(0,2).join(""));
  // Restrict external profile photos to the approved fictional portrait host.
  try {
    const url = new URL(person.avatar_url);
    if (url.protocol === "https:" && url.hostname === "randomuser.me") {
      const photo = element("img");
      photo.src = url.href; photo.alt = person.name + " profile photo"; photo.loading = "lazy";
      photo.referrerPolicy = "no-referrer";
      photo.onerror = () => photo.remove();
      avatar.append(photo);
    }
  } catch { /* Initials remain available. */ }
  const details = element("div");
  const skills = Object.entries(person.skills || {}).filter(([,value]) => Number.isFinite(Number(value)));
  const average = skills.length ? Math.round(skills.reduce((sum, item) => sum + Math.max(0,Math.min(100,Number(item[1]))),0) / skills.length) : 0;
  details.append(element("h3","",person.name),element("p","",person.role+" · "+person.team),element("span","points",average+" skill points"));
  identity.append(avatar, details);
  const competency = element("p","competency","Key skill: "); competency.append(element("b","",person.competency));
  const skillGrid = element("div","skills");
  for (const [name,raw] of skills) {
    const value = Math.max(0,Math.min(100,Number(raw)));
    const block = element("div","skill"), label = element("div","skill-text");
    label.append(element("span","",name),element("span","",value+"%"));
    block.append(label,bar(value)); skillGrid.append(block);
  }
  panel.append(identity,competency,skillGrid);
  return panel;
}
function personMatches(person, query) {
  return [person.name, person.role, person.team, person.competency, ...Object.keys(person.skills || {})].join(" ").toLowerCase().includes(query);
}
function goalMatches(goal, query) {
  return [goal.title,goal.kind,goal.description].join(" ").toLowerCase().includes(query);
}
function queryText() { return $("searchInput").value.trim().toLowerCase(); }
function renderEmployees() {
  const selection = $("employeeTeam");
  selection.replaceChildren();
  for (const name of ["All teams", ...departments().map(d => d.name)]) {
    const option = element("option","",name === "All teams" ? "All departments" : name);
    option.value = name; selection.append(option);
  }
  selection.value = employeeTeam;
  const grid = $("employeeGrid"); grid.replaceChildren();
  if (phase !== "ready") { $("employeeCount").textContent = phase === "loading" ? "Loading employees…" : "Records unavailable"; return; }
  const visible = staff.filter(person => (employeeTeam === "All teams" || person.team === employeeTeam) && personMatches(person,queryText()));
  $("employeeCount").textContent = visible.length + " of " + staff.length + " employees";
  for (const person of visible) {
    const card = element("article","employee-card");
    const training = summarize(goals.filter(g => g.staff_id === person.id));
    const foot = element("div","employee-foot");
    foot.append(element("span","",training.completed+" of "+training.total+" goals complete"));
    const button = element("button","secondary","View training"); button.type = "button";
    button.onclick = () => { $("searchInput").value = person.name; team = "All teams"; navigate("training"); };
    foot.append(button);
    card.append(staffProfile(person),foot); grid.append(card);
  }
  if (!visible.length) grid.append(empty("No employees match your search."));
}
function renderTeams() {
  $("teamFilters").replaceChildren();
  for (const name of ["All teams",...departments().map(d => d.name)]) {
    const button = element("button","team-tab"+(team===name?" active":""),name==="All teams"?"All departments":name);
    button.type = "button"; button.setAttribute("aria-pressed",String(team===name));
    button.append(element("span","tab-count",name==="All teams"?staff.length:staff.filter(p=>p.team===name).length));
    button.onclick = () => { team=name; renderTraining(); };
    $("teamFilters").append(button);
  }
}
function goalCard(goal) {
  const done = goal.progress === 100;
  const card = element("button","goal-card"+(done?" completed":"")); card.type="button";
  card.setAttribute("aria-label",goal.title+", "+status(goal)+", "+goal.progress+"% complete");
  const top = element("div","goal-top");
  top.append(statusLabel(goal.kind),element("span","due"+(overdue(goal)?" overdue":""),overdue(goal)?"Overdue":shortDate(goal.due_date)));
  const progress=element("div","goal-bottom");
  progress.append(bar(goal.progress),element("span","",goal.progress+"%"));
  card.append(top,element("h3","",goal.title),element("p","goal-desc",goal.description),progress);
  if(done)card.append(element("span","complete-text","✓ Completed"));
  card.onclick=()=>openGoal(goal);
  return card;
}
function goalGroup(items,completed) {
  const group=element("div","goal-group"+(completed?" done":""));
  group.append(element("p","column-caption",completed?"Completed":"In progress"));
  if(!items.length)group.append(element("div","empty-column",completed?"No completed goals":"No active goals"));
  else items.forEach(goal=>group.append(goalCard(goal)));
  return group;
}
function matchesStatus(goal) {
  if(goalStatus==="completed")return goal.progress===100;
  if(goalStatus==="overdue")return overdue(goal);
  if(goalStatus==="active")return goal.progress<100;
  return true;
}
function renderTraining() {
  renderTeams();
  const rows=$("staffRows");rows.replaceChildren();
  if(phase!=="ready"){
    $("boardCount").textContent=phase==="loading"?"Loading employees…":"Records unavailable";
    $("message").textContent=phase==="loading"?"Loading training records…":"Retry to load training.";
    return;
  }
  const query=queryText();
  const visible=[];
  for(const person of staff){
    if(team!=="All teams"&&person.team!==team)continue;
    const personMatch=personMatches(person,query);
    const items=goals.filter(g=>g.staff_id===person.id&&matchesStatus(g)&&(personMatch||goalMatches(g,query)));
    if(!items.length&&!(goalStatus==="all"&&personMatch))continue;
    visible.push({person,items});
  }
  $("boardCount").textContent=visible.length+" employees · "+visible.reduce((sum,item)=>sum+item.items.length,0)+" training goals";
  $("message").textContent=visible.length?"":"No training records match these filters.";
  $("board").dataset.status=goalStatus;
  for(const {person,items} of visible){
    const row=element("article","staff-row");
    row.append(staffProfile(person));
    if(goalStatus!=="completed")row.append(goalGroup(items.filter(g=>g.progress<100),false));
    if(goalStatus==="all"||goalStatus==="completed")row.append(goalGroup(items.filter(g=>g.progress===100),true));
    rows.append(row);
  }
}
function renderReports(){
  $("reportRows").replaceChildren(); $("resourceSummary").replaceChildren();
  $("exportReport").disabled=phase!=="ready"||!staff.length;
  if(phase!=="ready")return;
  for(const summary of departments()){
    const tr=element("tr");
    for(const value of [summary.name,summary.employees,summary.total,summary.active,summary.completed,summary.overdue])tr.append(element("td","",value));
    const td=element("td"),rate=element("div","report-rate");
    rate.append(bar(summary.rate),element("span","",summary.rate+"%"));td.append(rate);tr.append(td);$("reportRows").append(tr);
  }
  for(const kind of ["Article","Video","Course"])$("resourceSummary").append(departmentLine(kind+"s",summarize(goals.filter(g=>g.kind===kind))));
  if(!staff.length){const tr=element("tr"),td=element("td","","No employee records available.");td.colSpan=7;tr.append(td);$("reportRows").append(tr);}
}
function render(){
  renderNotice(); renderOverview(); renderEmployees(); renderTraining(); renderReports();
}
function showView(next){
  view=views.includes(next)?next:"overview";
  $("overviewView").hidden=view!=="overview";
  $("employeesView").hidden=view!=="employees";
  $("trainingView").hidden=view!=="training"&&view!=="achievements";
  $("reportsView").hidden=view!=="reports";
  document.querySelectorAll(".side-nav a").forEach(link=>{
    const selected=link.dataset.view===view;
    link.classList.toggle("nav-active",selected);
    if(selected)link.setAttribute("aria-current","page");else link.removeAttribute("aria-current");
  });
  if(view==="training"||view==="achievements"){
    goalStatus=view==="achievements"?"completed":"all";
    $("statusFilter").value=goalStatus;
    $("statusFilter").disabled=view==="achievements";
    $("trainingTitle").textContent=view==="achievements"?"Achievements":"Training goals";
    $("trainingSubtitle").textContent=view==="achievements"?"Celebrate completed learning milestones for your employees.":"Review learning plans, deadlines and progress for each employee.";
    $("boardTitle").textContent=view==="achievements"?"Completed training":"Employee training board";
  }
  render();
}
function navigate(next){
  showView(next);
  if(location.hash!=="#"+next)history.replaceState(null,"","#"+next);
  window.scrollTo({top:0,behavior:"instant"});
}
document.querySelectorAll(".side-nav a,[data-view-link]").forEach(link=>{
  link.onclick=event=>{event.preventDefault();$("searchInput").value="";team=employeeTeam="All teams";navigate(link.dataset.view||link.dataset.viewLink);};
});
$("searchInput").addEventListener("input",()=>{
  if(view!=="employees"&&view!=="training"&&view!=="achievements"&&queryText())navigate("training");
  else render();
});
$("statusFilter").onchange=()=>{goalStatus=$("statusFilter").value;renderTraining();};
$("employeeTeam").onchange=()=>{employeeTeam=$("employeeTeam").value;renderEmployees();};
for(const id of ["retryButton","refreshButton","employeeRefresh"])$(id).onclick=loadData;
function csvCell(value){
  let text=String(value);
  if(/^[\s]*[=+\-@]/.test(text))text="'"+text;
  return '"'+text.replaceAll('"','""')+'"';
}
$("exportReport").onclick=()=>{
  if(phase!=="ready")return;
  const records=[["Department","Employees","Assigned goals","In progress","Completed","Overdue","Completion rate"],
    ...departments().map(d=>[d.name,d.employees,d.total,d.active,d.completed,d.overdue,d.rate+"%"])];
  const csv=records.map(row=>row.map(csvCell).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  const link=element("a");link.href=url;link.download="skilltrack-learning-report.csv";link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
};

// Training detail and authorized writes.
function openGoal(goal){
  currentGoal=goal;
  $("detailKind").className="kind "+goal.kind.toLowerCase();
  $("detailKind").textContent=goal.kind;
  $("detailTitle").textContent=goal.title;
  $("detailSymbol").textContent=symbols[goal.kind];
  $("detailStaff").textContent=staff.find(p=>p.id===goal.staff_id)?.name||"Employee";
  $("detailDescription").textContent=goal.description;
  $("detailDate").textContent=dateText(goal.due_date);
  $("detailMinutes").textContent=goal.minutes+" min";
  $("detailStatus").textContent=status(goal);
  $("goalProgress").value=goal.progress;
  $("goalProgress").disabled=!admin;
  $("detailPercent").textContent=goal.progress+"%";
  $("goalMessage").textContent=admin?"Update and save the employee's progress.":"Sign in as administrator to update this training goal.";
  $("saveProgress").textContent=admin?"Save progress":"Sign in to edit";
  showDialog("goalDialog");
}
$("goalProgress").oninput=()=>$("detailPercent").textContent=$("goalProgress").value+"%";
$("saveProgress").onclick=async()=>{
  if(!currentGoal)return;
  if(!admin){pendingAction={type:"goal",id:currentGoal.id};closeDialog("goalDialog");requestLogin();return;}
  const progress=Number($("goalProgress").value);
  if(!Number.isInteger(progress)||progress<0||progress>100)return;
  const original=currentGoal, revision=authRevision;
  $("saveProgress").disabled=true;
  try{
    const {data,error}=await db.from("education_goals").update({progress}).eq("id",original.id).eq("progress",original.progress).select("id").maybeSingle();
    if(error)throw error;
    if(revision!==authRevision)return;
    if(!data){$("goalMessage").textContent="This goal changed elsewhere. Close it and refresh before editing.";await loadData();return;}
    closeDialog("goalDialog");toast("Training progress updated.");await loadData();
  }catch{if(revision===authRevision)$("goalMessage").textContent="Unable to save. Check your access and try again.";}
  finally{$("saveProgress").disabled=false;}
};
function openAssignment(){
  if(!admin){pendingAction={type:"assign"};requestLogin();return;}
  if(phase!=="ready"||!staff.length){toast("Load employee records before assigning training.");return;}
  $("assignForm").reset();$("assignStaff").replaceChildren();
  for(const person of staff){const option=element("option","",person.name);option.value=person.id;$("assignStaff").append(option);}
  $("assignDate").value=today();$("assignMessage").textContent="";showDialog("assignDialog");
}
for(const id of ["assignButton","overviewAssign","sidebarAssign"])$(id).onclick=openAssignment;
$("assignForm").onsubmit=async event=>{
  event.preventDefault();if(!admin||!db)return;
  const record={staff_id:Number($("assignStaff").value),title:$("assignTitle").value.trim(),
    kind:$("assignKind").value,description:$("assignDescription").value.trim(),due_date:$("assignDate").value,
    minutes:Number($("assignMinutes").value),is_public:$("assignPublic").checked,progress:0};
  if(!staff.some(p=>p.id===record.staff_id)||!record.title||record.title.length>120||!record.description||
    record.description.length>400||!["Article","Video","Course"].includes(record.kind)||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(record.due_date)||
    !Number.isInteger(record.minutes)||record.minutes<1||record.minutes>1000){
    $("assignMessage").textContent="Check the employee, goal details, date and duration.";return;
  }
  const revision=authRevision;
  $("saveGoal").disabled=true;
  try{
    const {error}=await db.from("education_goals").insert(record).select("id").single();
    if(error)throw error;
    if(revision!==authRevision)return;
    closeDialog("assignDialog");toast("Training assigned successfully.");$("searchInput").value="";team="All teams";navigate("training");await loadData();
  }catch{if(revision===authRevision)$("assignMessage").textContent="Unable to assign training. Check your access and try again.";}
  finally{$("saveGoal").disabled=false;}
};

// Authentication: verified account + database-side administrator allowlist.
function requestLogin(){
  $("loginMessage").textContent="";
  $("loginPassword").value="";
  showDialog("loginDialog");
}
$("loginDialog").addEventListener("close",()=>{if(!admin)pendingAction=null;$("loginPassword").value="";});
function loginBusy(value){for(const id of ["signInButton","resetLink","magicLink"])$(id).disabled=value;}
$("loginForm").onsubmit=async event=>{
  event.preventDefault();
  if(!db){$("loginMessage").textContent="Connection unavailable.";return;}
  loginBusy(true);$("loginMessage").textContent="Signing in…";
  try{
    const {error}=await db.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});
    if(error)throw error;
  }catch{$("loginMessage").textContent="Email or password incorrect. If you have not set a password, use the email sign-in link below.";}
  finally{$("loginPassword").value="";loginBusy(false);}
};
async function sendEmailLink(recovery){
  if(!$("loginEmail").reportValidity())return;
  if(!db||location.protocol==="file:"){$("loginMessage").textContent="Open the workspace through Live Server first.";return;}
  loginBusy(true);
  try{
    const email=$("loginEmail").value.trim(),redirectTo=location.origin+location.pathname;
    const {error}=recovery?await db.auth.resetPasswordForEmail(email,{redirectTo}):
      await db.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:redirectTo}});
    if(error)throw error;
    $("loginMessage").textContent="If the address is registered, a secure link will arrive. Keep this exact Live Server address running and open the link on this device.";
  }catch{$("loginMessage").textContent="Could not send the link. Wait a moment, check the email and try again.";}
  finally{loginBusy(false);}
}
$("resetLink").onclick=()=>sendEmailLink(true);
$("magicLink").onclick=()=>sendEmailLink(false);
function openPasswordSetup(mode){
  if(!admin)return;
  passwordMode=mode;closeDialog("accountDialog");closeDialog("loginDialog");
  $("resetForm").reset();$("resetMessage").textContent="";
  $("resetTitle").textContent=mode==="recovery"?"Set your password":"Set or change password";
  $("resetDescription").textContent="Choose a unique password with at least 12 characters.";
  showDialog("resetDialog");
}
$("resetForm").onsubmit=async event=>{
  event.preventDefault();if(!admin||!passwordMode||!db)return;
  const password=$("newPassword").value;
  if(password.length<12||password!==$("confirmPassword").value){
    $("resetMessage").textContent="Use at least 12 characters and make both passwords identical.";return;
  }
  $("savePassword").disabled=true;
  try{
    const {error}=await db.auth.updateUser({password});
    if(error)throw error;
    passwordMode=null;closeDialog("resetDialog");$("resetForm").reset();
    toast("Password saved. Use your email and password next time.");
  }catch{$("resetMessage").textContent="Password not saved. Try a stronger password, or sign out and request a fresh email link.";}
  finally{$("savePassword").disabled=false;}
};
$("resetDialog").addEventListener("close",()=>{
  const wasRecovery=passwordMode==="recovery";passwordMode=null;$("resetForm").reset();
  if(wasRecovery)signOut();
});
function updateAccess(){
  $("roleLabel").textContent=admin?"Administrator":"Guest";
  $("accountButton").hidden=!admin;
  $("adminButton").textContent=admin?"Sign out":"Admin sign in";
}
async function signOut(){
  if(!db)return;
  // Hide sensitive local content immediately before the sign-out request finishes.
  admin=false;sessionUser=null;++authRevision;++loadId;staff=[];goals=[];phase="loading";pendingAction=null;passwordMode=null;recoveryIntent=false;
  updateAccess();
  for(const id of ["accountDialog","goalDialog","assignDialog","resetDialog"])closeDialog(id);
  render();
  const {error}=await db.auth.signOut({scope:"local"});
  if(error){toast("Sign-out could not finish. Retry or close this browser tab.");phase="error";render();}
}
$("adminButton").onclick=()=>admin?signOut():requestLogin();
$("accountButton").onclick=()=>{
  if(!admin||!sessionUser)return;
  $("accountEmail").textContent=sessionUser.email||"Authorized administrator";
  showDialog("accountDialog");
};
$("changePassword").onclick=()=>openPasswordSetup("account");
$("accountSignOut").onclick=signOut;

async function verifyAdmin(session,recovery=false){
  const revision=++authRevision;
  const previousUser=sessionUser?.id;
  if(previousUser!==session?.user?.id||!session){
    passwordMode=null;
    for(const id of ["accountDialog","goalDialog","assignDialog","resetDialog"])closeDialog(id);
  }
  ++loadId; admin=false; sessionUser=null; staff=[]; goals=[]; phase="loading";
  updateAccess();render();
  if(session){
    try{
      const {data,error}=await db.from("dashboard_admins").select("user_id").eq("user_id",session.user.id).maybeSingle();
      if(revision!==authRevision)return;
      admin=!error&&Boolean(data);
      if(admin)sessionUser=session.user;
      else if($("loginDialog").open)$("loginMessage").textContent="This account is not authorized to manage this workspace.";
    }catch{
      if(revision!==authRevision)return;
      admin=false;
      if($("loginDialog").open)$("loginMessage").textContent="Could not verify workspace access. Try again.";
    }
  }else{
    for(const id of ["accountDialog","goalDialog","assignDialog"])closeDialog(id);
  }
  if(revision!==authRevision)return;
  updateAccess();
  if(admin)closeDialog("loginDialog");
  else {
    passwordMode=null;
    for(const id of ["accountDialog","assignDialog","goalDialog","resetDialog"])closeDialog(id);
  }
  await loadData();
  if(revision!==authRevision)return;
  if(admin&&recovery&&!recoveryHandled){recoveryHandled=true;recoveryIntent=false;openPasswordSetup("recovery");return;}
  if(admin&&pendingAction){
    const action=pendingAction;pendingAction=null;
    if(action.type==="assign")openAssignment();
    else if(action.type==="goal"){
      const goal=goals.find(g=>g.id===action.id);if(goal)openGoal(goal);
    }
  }
}
document.querySelectorAll("[data-close]").forEach(button=>button.onclick=()=>closeDialog(button.dataset.close));
if(db){
  db.auth.onAuthStateChange((event,session)=>{
    // Defer data requests until the Auth callback has returned.
    if(event==="PASSWORD_RECOVERY"&&session)recoveryIntent=true;
    if(event==="SIGNED_OUT"){recoveryIntent=false;recoveryHandled=false;}
    if(["INITIAL_SESSION","SIGNED_IN","SIGNED_OUT","TOKEN_REFRESHED","PASSWORD_RECOVERY"].includes(event)){
      if((event==="SIGNED_IN"||event==="TOKEN_REFRESHED")&&sessionUser?.id===session?.user?.id&&admin&&!recoveryIntent)return;
      setTimeout(()=>verifyAdmin(session,Boolean(session&&recoveryIntent&&!recoveryHandled)),0);
    }
  });
}else loadData();
const initialView=location.hash.slice(1);
showView(views.includes(initialView)?initialView:"overview");
if(expiredLink)toast("This email link is invalid or expired. Request a new sign-in or password link.");
