// Public project connection. Auth and Row Level Security enforce administrator access.
const SUPABASE_URL = "https://jvpclfmkzqdiwvaefiwm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_70idWtlEAPENuCAFyLqMww_wEHcxS-2";
const $ = id => document.getElementById(id);
const linkParams = new URLSearchParams(location.hash.slice(1));
let recoveryIntent = linkParams.get("type") === "recovery";
const db = window.supabase?.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
const bucket = "dashboard-avatars";
const pageSize = 12;
let users = [], phase = "loading", page = 1, admin = false, sessionUser = null;
let revision = 0, loadVersion = 0, profile = null, editing = null, deleting = null;
let pendingAction = null, previewUrl = null, toastTimer, passwordMode = null, recoveryHandled = false;
let busyWrite = false;
let viewFilter = "all";

// Only fixed, local icon artwork is inserted as markup; profile data uses textContent.
const icons = {
  dashboard:'<rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2"/><rect x="3" y="14" width="7" height="7" rx="1.2"/><rect x="14" y="14" width="7" height="7" rx="1.2"/>',
  users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M16 5a3 3 0 0 1 0 6m3 9v-2a5 5 0 0 0-3-4.6"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin:'<path d="M20 10c0 5-8 10-8 10S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m3 17 5-5 4 4 4-5 5 6"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  add:'<path d="M12 5v14M5 12h14"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/><circle cx="12" cy="12" r="8"/>',
  shield:'<path d="m12 3 8 3v6c0 4.5-4.3 8-8 10-3.7-2-8-5.5-8-10V6l8-3Z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',
  refresh:'<path d="M20 11a8 8 0 1 0-2.4 6M20 4v7h-7"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h1M3 12h1M3 18h1"/>',
  phone:'<path d="M8 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-4l-5-2-2 2a13 13 0 0 1-6-6l2-2-2-5Z"/>'
};
function drawIcon(node,name) {
  node.setAttribute("aria-hidden","true");
  node.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">'+(icons[name]||"")+'</svg>';
}
function icon(name,cls="") {
  const span=element("span",cls);span.setAttribute("data-icon",name);drawIcon(span,name);return span;
}
document.querySelectorAll("[data-icon]").forEach(node=>drawIcon(node,node.dataset.icon));
function isRecent(user){
  const age=Date.now()-new Date(user.created_at).getTime();
  return age>=0 && age<7*86400000;
}
function selectDirectory(filter,overview=false){
  if(filter==="private"&&!admin)return;
  viewFilter=filter;page=1;
  for(const key of ["all","recent","published","private"]){
    const selected=key===filter;
    $(key+"Tab").classList.toggle("active",selected);
    $(key+"Tab").setAttribute("aria-pressed",String(selected));
    $(key+"Nav").classList.toggle("nav-active",selected&&!overview);
    if(selected&&!overview)$(key+"Nav").setAttribute("aria-current","location");else $(key+"Nav").removeAttribute("aria-current");
  }
  $("overviewNav").classList.toggle("nav-active",overview);
  if(overview)$("overviewNav").setAttribute("aria-current","location");else $("overviewNav").removeAttribute("aria-current");
  render();
}
for(const key of ["all","recent","published","private"]){
  $(key+"Nav").onclick=()=>selectDirectory(key);
  $(key+"Tab").onclick=()=>selectDirectory(key);
}
$("overviewNav").onclick=()=>selectDirectory("all",true);
$("browseDirectory").onclick=()=>{selectDirectory("all");document.getElementById("directory").scrollIntoView({behavior:"smooth"});};
$("sidebarAdd").onclick=()=>openEditor();
$("sidebarAccount").onclick=()=>admin?$("accountButton").onclick():requestLogin();

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}
function show(id) { if (!$(id).open) $(id).showModal(); }
function close(id) { if ($(id).open) $(id).close(); }
function toast(message) {
  clearTimeout(toastTimer); $("toast").textContent = message; $("toast").hidden = false;
  toastTimer = setTimeout(() => $("toast").hidden = true, 4500);
}
function setConnection(online) {
  $("connection").replaceChildren(element("i"), document.createTextNode(online ? " Live" : " Offline"));
  $("connection").classList.toggle("offline", !online);
}
function dateText(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleDateString("en-US", {month:"short",day:"numeric",year:"numeric"});
}
function initials(name) { return String(name || "?").trim().split(/\s+/).filter(Boolean).slice(0,2).map(n=>n[0]).join("").toUpperCase() || "?"; }
function photoUrlIsSafe(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && ((url.hostname === "randomuser.me" && url.pathname.startsWith("/api/portraits/")) ||
      (url.origin === SUPABASE_URL && url.pathname.startsWith("/storage/v1/object/sign/"+bucket+"/")));
  } catch { return false; }
}
function avatar(user, extra = "") {
  const box=element("div","avatar"+(extra?" "+extra:""),initials(user.name));
  if(user.photoUrl && (photoUrlIsSafe(user.photoUrl) || user.photoUrl===previewUrl)){
    const img=element("img");img.src=user.photoUrl;img.alt=user.name+" profile photo";img.loading="lazy";
    img.referrerPolicy="no-referrer";img.onerror=()=>img.remove();box.append(img);
  }
  return box;
}
function detail(icon,text) {
  const div=element("div","detail-row");
  const symbol=element("span","detail-icon");symbol.setAttribute("data-icon",icon);drawIcon(symbol,icon);
  div.append(symbol,element("span","detail-text",text));return div;
}
function card(user) {
  const article=element("article","user-card");
  const info=element("div","identity");
  const email=element("p","user-email",user.email);email.title=user.email;
  info.append(element("h3","",user.name),email);
  if(admin)info.append(element("span","visibility"+(user.is_public?"":" private"),user.is_public?"Published":"Private"));
  const details=element("div","details");
  details.append(detail("pin",user.city),detail("phone",user.phone));
  const actions=element("div","card-actions");
  const button=element("button","view-profile","View profile");button.type="button";
  button.setAttribute("aria-label","View profile for "+user.name);button.onclick=()=>openProfile(user);
  button.append(icon("arrow"));actions.append(button);article.append(avatar(user),info,details,actions);return article;
}

// Every visible profile and statistic comes from the database.
function render() {
  const ready=phase==="ready";
  const recent=users.filter(isRecent).length;
  const photos=users.filter(user=>user.photo_path||user.image_url).length;
  const locations=[...new Set(users.map(user=>String(user.city||"").trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  $("totalUsers").textContent=ready?users.length:"—";
  $("recentUsers").textContent=ready?recent:"—";
  $("locationCount").textContent=ready?locations.length:"—";
  $("photoCount").textContent=ready?photos:"—";
  $("photoCaption").textContent=ready&&users.length?Math.round(photos/users.length*100)+"% of profiles":"Users with a profile photo";
  $("accessNote").textContent=admin?"Manage user profiles and their visibility":"Guest preview · published sample profiles only";
  const locationValue=$("locationFilter").value;
  $("locationFilter").replaceChildren();
  const all=element("option","","All locations");all.value="";$("locationFilter").append(all);
  for(const city of locations){const option=element("option","",city);option.value=city;$("locationFilter").append(option);}
  $("locationFilter").value=locations.includes(locationValue)?locationValue:"";
  const query=$("searchInput").value.trim().toLowerCase(), location=$("locationFilter").value;
  const list=users.filter(user=>(viewFilter==="all"||(viewFilter==="recent"&&isRecent(user))||(viewFilter==="published"&&user.is_public)||(viewFilter==="private"&&!user.is_public))&&(!location||String(user.city||"").trim()===location)&&[user.name,user.email,user.city,user.phone].join(" ").toLowerCase().includes(query));
  if($("sortFilter").value==="newest")list.sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
  else if($("sortFilter").value==="oldest")list.sort((a,b)=>new Date(a.created_at)-new Date(b.created_at));
  else list.sort((a,b)=>a.name.localeCompare(b.name));
  $("users").replaceChildren();
  $("resultCount").textContent=ready?list.length:"—";
  $("message").className="message"+(phase==="error"?" error":"");
  $("pager").hidden=true;
  if(!ready){
    $("message").textContent=phase==="error"?"Unable to load users. Check your connection and click Refresh.":"Loading users…";return;
  }
  if(!list.length){$("message").textContent=users.length?"No users match your filters.":"No user profiles to display.";return;}
  $("message").textContent="";
  const pages=Math.ceil(list.length/pageSize);page=Math.max(1,Math.min(page,pages));
  const from=(page-1)*pageSize, to=Math.min(from+pageSize,list.length);
  list.slice(from,to).forEach(user=>$("users").append(card(user)));
  $("pager").hidden=false;
  $("pageInfo").textContent="Showing "+(from+1)+"–"+to+" of "+list.length+" users";
  $("prevPage").disabled=page===1;$("nextPage").disabled=page===pages;
}
async function loadUsers() {
  const version=++loadVersion, access=revision;
  if(!db){phase="error";setConnection(false);render();return;}
  phase="loading";render();$("refreshButton").disabled=true;
  try{
    // Paginate reads so totals remain correct for directories larger than one API response.
    const records=[];
    for(let offset=0;;offset+=200){
      let query=db.from("managed_users").select("id,name,email,phone,city,image_url,photo_path,created_at,is_public");
      if(!admin)query=query.eq("is_public",true);
      const {data,error}=await query.order("id").range(offset,offset+199);
      if(error)throw error;
      if(version!==loadVersion||access!==revision)return;
      records.push(...(data||[]));
      if(!data||data.length<200)break;
    }
    // A missing or restricted picture falls back to initials.
    const paths=records.filter(user=>user.photo_path).map(user=>user.photo_path);
    const signed=new Map();
    for(let i=0;i<paths.length;i+=100){
      const {data}=await db.storage.from(bucket).createSignedUrls(paths.slice(i,i+100),300);
      for(const item of data||[])if(item.path&&item.signedUrl)signed.set(item.path,item.signedUrl);
    }
    if(version!==loadVersion||access!==revision)return;
    users=records.map(user=>({...user,photoUrl:user.photo_path?signed.get(user.photo_path):user.image_url}));
    phase="ready";setConnection(true);render();
  }catch{
    if(version!==loadVersion||access!==revision)return;
    users=[];phase="error";setConnection(false);render();
  }finally{if(version===loadVersion)$("refreshButton").disabled=false;}
}
for(const id of ["searchInput","locationFilter","sortFilter"]){
  const update=()=>{page=1;render();};
  if(id==="searchInput")$(id).oninput=update;else $(id).onchange=update;
}
$("refreshButton").onclick=loadUsers;
$("prevPage").onclick=()=>{page--;render();};
$("nextPage").onclick=()=>{page++;render();};
function setView(list){
  $("users").classList.toggle("list",list);
  $("gridButton").classList.toggle("selected",!list);$("listButton").classList.toggle("selected",list);
  $("gridButton").setAttribute("aria-pressed",String(!list));$("listButton").setAttribute("aria-pressed",String(list));
}
$("gridButton").onclick=()=>setView(false);$("listButton").onclick=()=>setView(true);

function openProfile(user){
  profile=user;
  const head=element("div","profile-identity"),identity=element("div");
  identity.append(element("h3","",user.name),element("p","muted","User profile"));
  head.append(avatar(user),identity);
  const info=element("div","profile-info");
  const fields=[["Email address",user.email],["Location",user.city],["Phone number",user.phone],["Added",dateText(user.created_at)]];
  if(admin)fields.push(["Visibility",user.is_public?"Published demo profile":"Private profile"]);
  for(const [label,value] of fields){const row=element("div");row.append(element("small","",label),element("strong","",value));info.append(row);}
  $("profileBody").replaceChildren(head,info);
  $("profileEdit").hidden=!admin;$("profileDelete").hidden=!admin;
  show("profileDialog");
}
$("profileEdit").onclick=()=>{if(admin&&profile){close("profileDialog");openEditor(profile);}};
$("profileDelete").onclick=()=>{if(admin&&profile){close("profileDialog");openDelete(profile);}};

function clearPreview(){if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;}
function setPreview(user){
  const box=avatar(user,"preview");box.id="photoPreview";$("photoPreview").replaceWith(box);
}
function openEditor(user=null){
  if(!admin){pendingAction="add";requestLogin();return;}
  editing=user;clearPreview();$("userForm").reset();
  $("editorTitle").textContent=user?"Edit user":"Add user";
  $("editorMessage").textContent="";
  $("userName").value=user?.name||"";$("userEmail").value=user?.email||"";
  $("userCity").value=user?.city||"";$("userPhone").value=user?.phone||"";
  $("publicProfile").checked=Boolean(user?.is_public);
  setPreview(user||{name:"New user"});show("editorDialog");
}
$("addUser").onclick=()=>openEditor();
$("editorDialog").addEventListener("close",clearPreview);
$("photoInput").onchange=()=>{
  clearPreview();const file=$("photoInput").files[0];
  if(!file){setPreview(editing||{name:"New user"});return;}
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5242880){
    $("photoInput").value="";$("editorMessage").textContent="Choose a JPG, PNG or WebP image under 5 MB.";
    setPreview(editing||{name:"New user"});return;
  }
  $("editorMessage").textContent="";previewUrl=URL.createObjectURL(file);
  setPreview({name:$("userName").value||"New user",photoUrl:previewUrl});
};
// Match the original version before editing or deleting to avoid overwriting a concurrent change.
function matchOriginal(query,user){
  query=query.eq("id",user.id).eq("name",user.name).eq("email",user.email)
    .eq("city",user.city).eq("phone",user.phone).eq("is_public",user.is_public);
  query=user.photo_path?query.eq("photo_path",user.photo_path):query.is("photo_path",null);
  return user.image_url?query.eq("image_url",user.image_url):query.is("image_url",null);
}
function setWriteBusy(value){
  busyWrite=value;$("saveUser").disabled=value;$("deleteUser").disabled=value;
  $("adminButton").disabled=value;$("accountButton").disabled=value;
}
async function cleanupPhoto(path){
  if(!path)return true;
  try{const {error}=await db.storage.from(bucket).remove([path]);return !error;}catch{return false;}
}
$("userForm").onsubmit=async event=>{
  event.preventDefault();if(!admin||busyWrite)return;
  const values={name:$("userName").value.trim(),email:$("userEmail").value.trim(),city:$("userCity").value.trim(),phone:$("userPhone").value.trim(),is_public:$("publicProfile").checked};
  if(!values.name||values.name.length>100||!values.email||values.email.length>254||!values.city||values.city.length>120||!values.phone||values.phone.length>40){
    $("editorMessage").textContent="Please enter valid contact details.";return;
  }
  const original=editing, access=revision, file=$("photoInput").files[0];
  let uploaded=null, saved=false;
  setWriteBusy(true);$("editorMessage").textContent="";
  try{
    if(file){
      const extensions={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
      if(!extensions[file.type]||file.size>5242880){$("editorMessage").textContent="Select a JPG, PNG or WebP file under 5 MB.";return;}
      const path=sessionUser.id+"/"+crypto.randomUUID()+"."+extensions[file.type];
      const {error}=await db.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false});
      if(error)throw error;
      uploaded=path;values.photo_path=path;values.image_url=null;
    }
    if(access!==revision||!admin)return;
    const query=original?matchOriginal(db.from("managed_users").update(values),original):db.from("managed_users").insert(values);
    const {data,error}=await query.select("id").maybeSingle();
    if(error)throw error;
    if(!data){$("editorMessage").textContent="This profile changed elsewhere. Close, refresh, and try again.";return;}
    saved=true;
    let cleanupOK=true;
    if(uploaded&&original?.photo_path)cleanupOK=await cleanupPhoto(original.photo_path);
    if(access!==revision)return;
    close("editorDialog");page=1;toast(cleanupOK?(original?"User profile updated.":"User profile created."):"Saved; previous image cleanup needs attention.");await loadUsers();
  }catch{if(access===revision)$("editorMessage").textContent="Unable to save user. Check your details and connection, then try again.";}
  finally{
    // Remove an orphan only when it can be confirmed that no database row points to it.
    if(uploaded&&!saved&&admin&&access===revision){
      try{const {data,error}=await db.from("managed_users").select("id").eq("photo_path",uploaded).maybeSingle();if(!error&&!data)await cleanupPhoto(uploaded);}catch{}
    }
    setWriteBusy(false);
  }
};
function openDelete(user){if(!admin)return;deleting=user;$("deleteText").textContent="Remove "+user.name+" from your directory?";$("deleteMessage").textContent="";show("deleteDialog");}
$("deleteUser").onclick=async()=>{
  if(!admin||!deleting||busyWrite)return;
  const original=deleting,access=revision;setWriteBusy(true);
  try{
    const {data,error}=await matchOriginal(db.from("managed_users").delete(),original).select("id").maybeSingle();
    if(error)throw error;
    if(!data){$("deleteMessage").textContent="This profile changed or no longer exists. Refresh and try again.";return;}
    const cleanupOK=await cleanupPhoto(original.photo_path);
    if(access!==revision)return;
    close("deleteDialog");toast(cleanupOK?"User deleted.":"User deleted; photo cleanup needs attention.");await loadUsers();
  }catch{if(access===revision)$("deleteMessage").textContent="Unable to delete user. Try again.";}
  finally{setWriteBusy(false);}
};
for(const id of ["editorDialog","deleteDialog"])$(id).addEventListener("cancel",event=>{if(busyWrite)event.preventDefault();});

// Optional administrator authentication. Guests remain read-only.
function requestLogin(){$("loginMessage").textContent="";$("loginPassword").value="";show("loginDialog");}
function loginBusy(value){for(const id of ["signInButton","magicLink","resetLink"])$(id).disabled=value;}
$("loginForm").onsubmit=async event=>{
  event.preventDefault();if(!db){$("loginMessage").textContent="Connection unavailable.";return;}
  loginBusy(true);$("loginMessage").textContent="Signing in…";
  try{
    const {error}=await db.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});
    if(error)throw error;
  }catch{$("loginMessage").textContent="Email or password incorrect. Use the email link if you have not set a password.";}
  finally{$("loginPassword").value="";loginBusy(false);}
};
async function sendEmailLink(recovery){
  if(!$("loginEmail").reportValidity())return;
  if(!db||location.protocol==="file:"){$("loginMessage").textContent="Open the workspace through Live Server first.";return;}
  loginBusy(true);
  try{
    const email=$("loginEmail").value.trim(),redirect=location.origin+location.pathname;
    const {error}=recovery?await db.auth.resetPasswordForEmail(email,{redirectTo:redirect}):await db.auth.signInWithOtp({email,options:{shouldCreateUser:false,emailRedirectTo:redirect}});
    if(error)throw error;
    $("loginMessage").textContent="If the address is registered, a secure link will arrive. Keep this Live Server address running and open the link on this device.";
  }catch{$("loginMessage").textContent="Could not send the link. Wait and try again.";}
  finally{loginBusy(false);}
}
$("resetLink").onclick=()=>sendEmailLink(true);$("magicLink").onclick=()=>sendEmailLink(false);
$("loginDialog").addEventListener("close",()=>{if(!admin)pendingAction=null;$("loginPassword").value="";});
function openPassword(mode){
  if(!admin)return;passwordMode=mode;close("accountDialog");close("loginDialog");
  $("passwordForm").reset();$("passwordMessage").textContent="";show("passwordDialog");
}
$("passwordForm").onsubmit=async event=>{
  event.preventDefault();if(!admin||!passwordMode)return;
  const password=$("newPassword").value;
  if(password.length<12||password!==$("confirmPassword").value){$("passwordMessage").textContent="Use at least 12 characters and match both passwords.";return;}
  $("savePassword").disabled=true;
  try{
    const {error}=await db.auth.updateUser({password});if(error)throw error;
    passwordMode=null;close("passwordDialog");$("passwordForm").reset();toast("Password saved. Sign in with email and password next time.");
  }catch{$("passwordMessage").textContent="Password not saved. Try a stronger password or a fresh email link.";}
  finally{$("savePassword").disabled=false;}
};
$("passwordDialog").addEventListener("close",()=>{const recovery=passwordMode==="recovery";passwordMode=null;$("passwordForm").reset();if(recovery)signOut();});
function showAccess(){
  $("roleLabel").textContent=admin?"Administrator":"Guest";
  $("accountInitial").textContent=admin?"A":"G";
  $("workspaceRole").textContent=admin?"Administrator workspace":"Guest workspace";
  $("privateNav").hidden=!admin;$("privateTab").hidden=!admin;
  if(!admin&&viewFilter==="private")selectDirectory("all",true);
  $("accountButton").hidden=!admin;$("adminButton").textContent=admin?"Sign out":"Admin sign in";
}
async function signOut(){
  if(!db||busyWrite)return;
  admin=false;sessionUser=null;++revision;++loadVersion;users=[];page=1;phase="loading";pendingAction=null;passwordMode=null;recoveryIntent=false;
  showAccess();for(const id of ["profileDialog","editorDialog","deleteDialog","accountDialog","passwordDialog"])close(id);render();
  const {error}=await db.auth.signOut({scope:"local"});
  if(error){phase="error";setConnection(false);render();toast("Sign-out could not complete. Reload and try again.");}
}
$("adminButton").onclick=()=>admin?signOut():requestLogin();
$("accountButton").onclick=()=>{if(admin&&sessionUser){$("accountEmail").textContent=sessionUser.email||"Authorized administrator";show("accountDialog");}};
$("accountSignOut").onclick=signOut;$("changePassword").onclick=()=>openPassword("account");
async function verifyAccess(session,recovery=false){
  const check=++revision;++loadVersion;
  const previous=sessionUser?.id;
  if(previous!==session?.user?.id||!session){
    passwordMode=null;
    for(const id of ["profileDialog","editorDialog","deleteDialog","accountDialog","passwordDialog"])close(id);
  }
  admin=false;sessionUser=null;users=[];phase="loading";showAccess();render();
  if(session){
    try{
      const {data,error}=await db.from("dashboard_admins").select("user_id").eq("user_id",session.user.id).maybeSingle();
      if(check!==revision)return;
      admin=!error&&Boolean(data);
      if(admin)sessionUser=session.user;else if($("loginDialog").open)$("loginMessage").textContent="This account is not authorized to manage users.";
    }catch{if(check!==revision)return;if($("loginDialog").open)$("loginMessage").textContent="Unable to verify administrator access.";}
  }
  if(check!==revision)return;
  showAccess();
  if(admin)close("loginDialog");
  else {passwordMode=null;for(const id of ["editorDialog","deleteDialog","accountDialog","passwordDialog","profileDialog"])close(id);}
  await loadUsers();
  if(check!==revision)return;
  if(admin&&recovery&&!recoveryHandled){recoveryHandled=true;recoveryIntent=false;openPassword("recovery");return;}
  if(admin&&pendingAction==="add"){pendingAction=null;openEditor();}
}
document.querySelectorAll("[data-close]").forEach(button=>button.onclick=()=>{
  if(busyWrite&&["editorDialog","deleteDialog"].includes(button.dataset.close))return;
  close(button.dataset.close);
});
if(db)db.auth.onAuthStateChange((event,session)=>{
  if(event==="PASSWORD_RECOVERY"&&session)recoveryIntent=true;
  if(event==="SIGNED_OUT"){recoveryIntent=false;recoveryHandled=false;}
  if(["INITIAL_SESSION","SIGNED_IN","SIGNED_OUT","PASSWORD_RECOVERY","TOKEN_REFRESHED"].includes(event)){
    if((event==="SIGNED_IN"||event==="TOKEN_REFRESHED")&&admin&&sessionUser?.id===session?.user?.id&&!recoveryIntent)return;
    setTimeout(()=>verifyAccess(session,Boolean(session&&recoveryIntent&&!recoveryHandled)),0);
  }
});else loadUsers();
if(linkParams.has("error")||linkParams.has("error_code"))toast("This email link is invalid or expired. Request a fresh link.");
