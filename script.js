const homeBrand=document.getElementById("drawer-open");
const brandLabel=document.getElementById("brand-label");
const innerNav=document.getElementById("inner-nav");
const innerTitle=document.getElementById("inner-title");
const headerBack=document.getElementById("header-back");
const bottomDock=document.getElementById("home-bottom-dock");
const adminBrand=document.getElementById("admin-brand");
const adminBrandLabel=document.getElementById("admin-brand-label");
const views={
  home:document.getElementById("home-view"),
  subjects:document.getElementById("subject-view"),
  chapters:document.getElementById("chapter-view"),
  resources:document.getElementById("resource-view"),
  "admin-dashboard":document.getElementById("admin-dashboard-view"),
  "admin-students":document.getElementById("admin-students-view"),
  "admin-push":document.getElementById("admin-push-view")
};
const subjectGrid=document.getElementById("subject-grid");
const chapterList=document.getElementById("chapter-list");
const resourceList=document.getElementById("resource-list");
const adminStudentsContent=document.getElementById("admin-students-content");
const adminGrid=document.getElementById("admin-grid");
const pushComposerForm=document.getElementById("push-composer-form");
const pushTitleInput=document.getElementById("push-title");
const pushBodyInput=document.getElementById("push-body");
const pushImageInput=document.getElementById("push-image");
const pushUrlInput=document.getElementById("push-url");
const pushAudienceSelect=document.getElementById("push-audience");
const pushStudentIdWrap=document.getElementById("push-student-id-wrap");
const pushStudentIdInput=document.getElementById("push-student-id");
const pushSendBtn=document.getElementById("push-send-btn");
const pushResultBox=document.getElementById("push-result");
const drawer=document.getElementById("side-drawer");
const scrim=document.getElementById("drawer-scrim");
const nameInput=document.getElementById("student-name");
const nameForm=document.getElementById("name-form");
const nameFeedback=document.getElementById("name-feedback");
const bannerTrack=document.getElementById("banner-track");
const API_BASE="https://rainbow-classes-api.rainbowclasses9934.workers.dev";
const continueButton=document.getElementById("student-continue");
const drawerHeading=document.getElementById("drawer-heading");
const adminPanel=document.getElementById("admin-panel");
const adminScrim=document.getElementById("admin-scrim");
let verifiedStudent=null, pendingAction=null, adminToken="", adminDisplayName="";
let adminLoginOpen=false;
let catalogCache=null;
let routeStack=[];
let currentSubject=null;
let currentChapter=null;
let drawerOpen=false;
let bannerImages=[];
let bannerIndex=0;
let bannerTimer=null;
let bannerPaused=false;
let bannerPointerStart=null;

const STUDENT_SESSION_KEY="rainbowStudentSession";
const STUDENT_VERIFY_INTERVAL=24*60*60*1000;
let studentRefreshInFlight=null;
let verificationExpiryTimer=null;

const verificationLock=document.getElementById("verification-lock");
const verificationStatus=document.getElementById("verification-status");
const verificationRetry=document.getElementById("verification-retry");

function readStudentSession(){
  try{return JSON.parse(localStorage.getItem(STUDENT_SESSION_KEY)||"null");}
  catch(_){return null;}
}

function showVerificationLock(message){
  if(!verificationLock)return;
  verificationStatus.textContent=message||"इंटरनेट कनेक्शन की प्रतीक्षा की जा रही है…";
  verificationLock.hidden=false;
  document.body.classList.add("verification-is-locked");
  if(verificationRetry){
    verificationRetry.textContent=verifiedStudent?.token
      ?"Retry Verification"
      :"Open ID Verification";
  }
}

function hideVerificationLock(){
  if(!verificationLock)return;
  verificationLock.hidden=true;
  document.body.classList.remove("verification-is-locked");
}

function scheduleVerificationExpiry(){
  if(verificationExpiryTimer)clearTimeout(verificationExpiryTimer);
  if(!verifiedStudent?.verifiedAt)return;
  const remaining=Math.max(0,Number(verifiedStudent.verifiedAt)+STUDENT_VERIFY_INTERVAL-Date.now());
  verificationExpiryTimer=window.setTimeout(()=>{
    if(!studentVerificationExpired())return;
    if(navigator.onLine)refreshStudentVerification();
  },Math.min(remaining,2147483647));
}

function saveStudentSession(data){
  verifiedStudent={...data,verifiedAt:Number(data.verifiedAt)||Date.now()};
  try{localStorage.setItem(STUDENT_SESSION_KEY,JSON.stringify(verifiedStudent));}catch(_){}
  setBrandName(verifiedStudent.name||"");
  scheduleVerificationExpiry();
}

function clearStudentSession(){
  verifiedStudent=null;
  if(verificationExpiryTimer)clearTimeout(verificationExpiryTimer);
  verificationExpiryTimer=null;
  try{localStorage.removeItem(STUDENT_SESSION_KEY);}catch(_){}
  setBrandName("");
}

function setBrandName(name){
  brandLabel.textContent=name?`Hi, ${name}`:"RAINBOW CLASSES";
  drawerHeading.textContent=name?`Hi, ${name}`:"Rainbow Classes";
}
setBrandName("");

async function api(path, options={}){
  const headers={"Content-Type":"application/json",...(options.headers||{})};
  if(options.token)headers.Authorization=`Bearer ${options.token}`;
  const response=await fetch(API_BASE+path,{
    ...options,
    headers,
    cache:"no-store",
    body:options.data?JSON.stringify(options.data):options.body
  });
  let data={};
  try{data=await response.json();}catch(_){}
  if(!response.ok){
    const error=new Error(data.message||`Request failed (${response.status})`);
    error.status=response.status;
    throw error;
  }
  return data;
}

function studentVerificationExpired(session=verifiedStudent){
  return !session?.verifiedAt||Date.now()-Number(session.verifiedAt)>=STUDENT_VERIFY_INTERVAL;
}

async function refreshStudentVerification(force=false){
  if(!verifiedStudent?.token)return false;
  if(!force&&!studentVerificationExpired())return true;

  // Preserve saved local session access when offline; re-verify automatically once online.
  if(!navigator.onLine){
    return false;
  }

  if(studentRefreshInFlight)return studentRefreshInFlight;

  const sessionBeingChecked=verifiedStudent;
  // Keep the normal UI visible while online verification runs in the background.
  if(verificationRetry)verificationRetry.disabled=true;

  studentRefreshInFlight=(async()=>{
    try{
      const result=await api("/api/student/session",{
        headers:{Authorization:`Bearer ${sessionBeingChecked.token}`}
      });

      if(verifiedStudent?.token!==sessionBeingChecked.token)return false;

      saveStudentSession({
        ...sessionBeingChecked,
        name:result.name,
        studentId:result.studentId,
        verifiedAt:Date.now()
      });

      hideVerificationLock();

      if(drawerOpen){
        nameForm.hidden=true;
        continueButton.hidden=false;
      }
      return true;

    }catch(error){
      if(verifiedStudent?.token!==sessionBeingChecked.token)return false;

      if([401,403,404].includes(error.status)){
        clearStudentSession();
        hideVerificationLock();
        openAuthWelcome("Your Student ID session is no longer valid. Please verify again.");
      }else{
        showVerificationLock(
          navigator.onLine
            ?"Verification पूरी नहीं हो सकी। कृपया कनेक्शन जाँचकर Retry Verification दबाएँ।"
            :"इंटरनेट कनेक्शन उपलब्ध नहीं है। कृपया इंटरनेट चालू करें।"
        );
      }
      return false;

    }finally{
      studentRefreshInFlight=null;
      if(verificationRetry)verificationRetry.disabled=false;
    }
  })();

  return studentRefreshInFlight;
}

function restoreStudentSession(){
  const saved=readStudentSession();
  if(!saved?.token)return;

  verifiedStudent={...saved,verifiedAt:Number(saved.verifiedAt)||0};
  setBrandName(verifiedStudent.name||"");
  scheduleVerificationExpiry();

  if(studentVerificationExpired()){
    if(navigator.onLine){
      // Online: verify in the background while guarding protected module clicks until resolved.
      refreshStudentVerification();
    }
    // Offline: keep using the existing saved local session until internet returns.
  }
}

restoreStudentSession();

/* ==========================================
   FIREBASE CLOUD MESSAGING (FCM WEB PUSH)
   Part 1: Student FCM Token Sync
   ========================================== */
const WORKER_BASE=API_BASE.replace(/\/+$/,"");
const VAPID_KEY="BBC-q-aXVH93ERMwmWntagpx-wGLB5xT5lZ4yHpoRKCGXywhwOhepL_ZJ8pNtCUDzfQO_Q4weV6KbQ_ESP0zb4g";
const FIREBASE_WEB_CONFIG={
  apiKey:"AIzaSyA0lTykwwEoaP7-Sp2pIJ5JJYkJxolsEoM",
  authDomain:"rainbowclassescommunity.firebaseapp.com",
  databaseURL:"https://rainbowclassescommunity-default-rtdb.firebaseio.com",
  projectId:"rainbowclassescommunity",
  storageBucket:"rainbowclassescommunity.firebasestorage.app",
  messagingSenderId:"908561934606",
  appId:"1:908561934606:web:9835e2475f6d59bf020f5f"
};
let fcmSyncInFlight=null;

function getFirebaseMessagingInstance(){
  if(typeof firebase==="undefined"||typeof firebase.messaging!=="function")return null;
  if(!firebase.apps||!firebase.apps.length){
    firebase.initializeApp(FIREBASE_WEB_CONFIG);
  }
  return firebase.messaging();
}

function waitForServiceWorkerActive(registration){
  if(!registration)return Promise.resolve(null);
  if(registration.active)return Promise.resolve(registration);
  const worker=registration.installing||registration.waiting;
  if(!worker)return Promise.resolve(registration);
  return new Promise(resolve=>{
    const done=()=>resolve(registration);
    worker.addEventListener("statechange",()=>{
      if(worker.state==="activated"||worker.state==="redundant")done();
    });
    window.setTimeout(done,5000);
  });
}

async function syncStudentFcmToken(){
  if(fcmSyncInFlight)return fcmSyncInFlight;
  fcmSyncInFlight=(async()=>{
    try{
      if(typeof window==="undefined"||!("Notification" in window)||!("serviceWorker" in navigator))return;
      const studentAuthToken=(verifiedStudent&&verifiedStudent.token)||(readStudentSession()&&readStudentSession().token)||"";
      if(!studentAuthToken)return;

      if(Notification.permission!=="granted")return;

      const messaging=getFirebaseMessagingInstance();
      if(!messaging)return;

      const registration=await navigator.serviceWorker.register("/firebase-messaging-sw.js",{
        scope:"/firebase-cloud-messaging-push-scope"
      });
      await waitForServiceWorkerActive(registration);

      const token=await messaging.getToken({
        vapidKey:VAPID_KEY,
        serviceWorkerRegistration:registration
      });
      if(!token)return;

      await fetch(`${WORKER_BASE}/api/student/fcm-token`,{
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          "Authorization":`Bearer ${studentAuthToken}`
        },
        body:JSON.stringify({token,platform:"web"})
      });
    }catch(error){
      console.warn("FCM token sync skipped:",error);
    }finally{
      fcmSyncInFlight=null;
    }
  })();
  return fcmSyncInFlight;
}

if(verifiedStudent?.token&&typeof Notification!=="undefined"&&Notification.permission==="granted"){
  if(document.readyState==="complete"){
    syncStudentFcmToken();
  }else{
    window.addEventListener("load",()=>{syncStudentFcmToken();},{once:true});
  }
}

bottomDock.hidden=!views.home.classList.contains("active");

window.addEventListener("online",()=>{
  if(verifiedStudent?.token&&studentVerificationExpired())refreshStudentVerification();
});

window.addEventListener("offline",()=>{
  // Keep saved local session usable while offline; re-verify automatically when back online.
});

let lastObservedNotifPermission=(typeof Notification!=="undefined")?Notification.permission:"unsupported";

function resumeFcmIfPermissionGranted(){
  if(typeof Notification==="undefined")return;
  const current=Notification.permission;
  if(current==="granted"&&lastObservedNotifPermission!=="granted"&&verifiedStudent?.token){
    syncStudentFcmToken();
  }
  lastObservedNotifPermission=current;
}

window.addEventListener("focus",()=>{
  if(verifiedStudent?.token&&studentVerificationExpired()&&navigator.onLine){
    refreshStudentVerification();
  }
  resumeFcmIfPermissionGranted();
});

document.addEventListener("visibilitychange",()=>{
  if(!document.hidden){
    if(verifiedStudent?.token&&studentVerificationExpired()&&navigator.onLine){
      refreshStudentVerification();
    }
    resumeFcmIfPermissionGranted();
  }
});

if(verificationRetry){
  verificationRetry.addEventListener("click",()=>{
    if(!verifiedStudent?.token){
      hideVerificationLock();
      openAuthWelcome("Please verify your Student ID to continue.");
      return;
    }
    if(!navigator.onLine){
      showVerificationLock("इंटरनेट अभी बंद है। कृपया मोबाइल के Quick Settings से इंटरनेट चालू करें।");
      return;
    }
    refreshStudentVerification(true);
  });
}

/* ==========================================
   NEW STUDENT VERIFICATION SCREENS (100% EN)
   Reuses existing api(), saveStudentSession(),
   clearStudentSession(), and syncStudentFcmToken()
   ========================================== */
const rcAuthGate=document.getElementById("rc-auth-gate");
const rcAuthWelcomeScreen=document.getElementById("rc-auth-welcome-screen");
const rcAuthEntryScreen=document.getElementById("rc-auth-entry-screen");
const rcAuthWelcomeNote=document.getElementById("rc-auth-welcome-note");
const rcAuthStartBtn=document.getElementById("rc-auth-start-btn");
const rcAuthBackBtn=document.getElementById("rc-auth-back-btn");
const rcAuthForm=document.getElementById("rc-auth-form");
const rcAuthIdInput=document.getElementById("rc-auth-id-input");
const rcAuthSubmitBtn=document.getElementById("rc-auth-submit-btn");
const rcAuthFeedback=document.getElementById("rc-auth-feedback");
const headerNotifBtn=document.getElementById("header-notif-btn");
const rcNotifToast=document.getElementById("rc-notif-toast");
let rcAuthMode="none"; // none | welcome | entry
let rcNotifToastTimer=null;

function showNotifToast(message){
  if(!rcNotifToast)return;
  if(rcNotifToastTimer){clearTimeout(rcNotifToastTimer);rcNotifToastTimer=null;}
  rcNotifToast.textContent=message||"";
  rcNotifToast.hidden=false;
  window.requestAnimationFrame(()=>rcNotifToast.classList.add("is-visible"));
  rcNotifToastTimer=window.setTimeout(()=>{
    rcNotifToast.classList.remove("is-visible");
    window.setTimeout(()=>{
      if(!rcNotifToast.classList.contains("is-visible"))rcNotifToast.hidden=true;
    },220);
    rcNotifToastTimer=null;
  },3600);
}

function updateHeaderNotifVisibility(){
  if(!headerNotifBtn)return;
  const onHome=views.home&&views.home.classList.contains("active");
  const inAuth=document.body.classList.contains("rc-auth-screen-active");
  const inAdmin=document.body.classList.contains("rc-admin-view-active");
  headerNotifBtn.hidden=!onHome||inAuth||inAdmin;
}

if(headerNotifBtn){
  headerNotifBtn.addEventListener("click",event=>{
    event.stopPropagation();
    if(typeof Notification==="undefined"){
      showNotifToast("Notifications are not supported in this browser.");
      return;
    }
    const perm=Notification.permission;
    lastObservedNotifPermission=perm;
    if(perm==="default"){
      // Must be invoked synchronously inside the user's click gesture.
      Notification.requestPermission().then(result=>{
        lastObservedNotifPermission=result;
        if(result==="granted"){
          syncStudentFcmToken();
          showNotifToast("Notifications are enabled.");
        }else if(result==="denied"){
          showNotifToast("Notifications are blocked. Please enable them in your browser or app settings.");
        }
      }).catch(()=>{
        showNotifToast("Unable to enable notifications right now.");
      });
      return;
    }
    if(perm==="granted"){
      syncStudentFcmToken();
      showNotifToast("Notifications are enabled.");
      return;
    }
    showNotifToast("Notifications are blocked. Please enable them in your browser or app settings.");
  });
}

function setAuthFeedback(message,kind=""){
  if(!rcAuthFeedback)return;
  rcAuthFeedback.textContent=message||"";
  rcAuthFeedback.className=kind?`rc-auth-feedback ${kind}`:"rc-auth-feedback";
}

function toEnglishVerificationError(error){
  if(!navigator.onLine){
    return "No internet connection. Please connect to the internet and try again.";
  }
  const status=Number(error&&error.status);
  if(status===400)return "Please enter a valid Student ID.";
  if(status===401||status===403||status===404){
    return "Invalid Student ID. Please check your ID and try again.";
  }
  if(status===429){
    return "Too many attempts. Please wait a moment and try again.";
  }
  if(status>=500){
    return "Verification service is temporarily unavailable. Please try again later.";
  }
  if(error&&error.name==="TypeError"){
    return "Network error. Please check your internet connection and try again.";
  }
  const rawMessage=String((error&&error.message)||"").trim();
  const hasNonLatin=/[\u0900-\u097F]/.test(rawMessage);
  if(rawMessage&&!hasNonLatin&&!/^Request failed/i.test(rawMessage)){
    return rawMessage;
  }
  return "Unable to verify Student ID. Please check your ID and try again.";
}

function showAuthWelcomeOnly(note=""){
  if(!rcAuthGate||!rcAuthWelcomeScreen||!rcAuthEntryScreen)return;
  rcAuthMode="welcome";
  document.body.classList.add("rc-auth-screen-active");
  rcAuthGate.hidden=false;
  rcAuthWelcomeScreen.hidden=false;
  rcAuthEntryScreen.hidden=true;
  if(rcAuthWelcomeNote){
    rcAuthWelcomeNote.textContent=note||"";
    rcAuthWelcomeNote.hidden=!note;
  }
  updateHeaderNotifVisibility();
  window.scrollTo({top:0,behavior:"auto"});
}

function openAuthWelcome(note=""){
  showAuthWelcomeOnly(note);
  try{
    if(history.state&&history.state.rainbowClassesAuthEntry){
      history.replaceState({rainbowClassesView:"auth-welcome"},"",location.pathname+location.search);
    }
  }catch(_){}
}

function openAuthEntry(){
  if(!rcAuthGate||!rcAuthWelcomeScreen||!rcAuthEntryScreen)return;
  rcAuthMode="entry";
  document.body.classList.add("rc-auth-screen-active");
  rcAuthGate.hidden=false;
  rcAuthWelcomeScreen.hidden=true;
  rcAuthEntryScreen.hidden=false;
  if(rcAuthIdInput)rcAuthIdInput.value="";
  if(rcAuthSubmitBtn)rcAuthSubmitBtn.disabled=false;
  setAuthFeedback("");
  updateHeaderNotifVisibility();
  window.scrollTo({top:0,behavior:"auto"});
  try{
    history.pushState({rainbowClassesAuthEntry:true},"","#student-verify");
  }catch(_){}
  window.setTimeout(()=>{
    try{if(rcAuthIdInput)rcAuthIdInput.focus();}catch(_){}
  },40);
}

function openHomeFromAuth(){
  rcAuthMode="none";
  if(rcAuthGate)rcAuthGate.hidden=true;
  if(rcAuthWelcomeNote){
    rcAuthWelcomeNote.textContent="";
    rcAuthWelcomeNote.hidden=true;
  }
  document.body.classList.remove("rc-auth-screen-active");
  routeStack=[];
  showView("home","",false);
  updateHeaderNotifVisibility();
  try{
    history.replaceState({rainbowClassesView:"home"},"",location.pathname+location.search);
  }catch(_){}
  if(typeof window.__rcSchedulePwaPopup==="function"){
    window.__rcSchedulePwaPopup();
  }
}

if(rcAuthStartBtn){
  rcAuthStartBtn.addEventListener("click",openAuthEntry);
}

if(rcAuthBackBtn){
  rcAuthBackBtn.addEventListener("click",()=>{
    if(history.state&&history.state.rainbowClassesAuthEntry){
      history.back();
    }else{
      showAuthWelcomeOnly();
    }
  });
}

if(rcAuthForm){
  rcAuthForm.addEventListener("submit",async event=>{
    event.preventDefault();
    const studentId=(rcAuthIdInput&&rcAuthIdInput.value||"").trim();
    if(!studentId){
      setAuthFeedback("Please enter your Student ID.","is-error");
      try{if(rcAuthIdInput)rcAuthIdInput.focus();}catch(_){}
      return;
    }
    if(rcAuthSubmitBtn)rcAuthSubmitBtn.disabled=true;
    setAuthFeedback("Verifying Student ID...","is-loading");
    try{
      const result=await api("/api/student/verify",{method:"POST",data:{studentId}});
      saveStudentSession({
        token:result.token,
        name:result.name,
        studentId:result.studentId,
        verifiedAt:Date.now()
      });
      hideVerificationLock();
      setBrandName(result.name);
      syncStudentFcmToken();
      openHomeFromAuth();
    }catch(error){
      setAuthFeedback(toEnglishVerificationError(error),"is-error");
    }finally{
      if(rcAuthSubmitBtn)rcAuthSubmitBtn.disabled=false;
    }
  });
}

if(!verifiedStudent?.token){
  openAuthWelcome();
}else{
  updateHeaderNotifVisibility();
}

async function loadCatalog(){
  if(catalogCache)return catalogCache;
  const response=await fetch("content/catalog.json",{cache:"no-store"});
  if(!response.ok)throw new Error("catalog.json load नहीं हो पाया");
  catalogCache=await response.json();
  return catalogCache;
}
function isAdminView(view){
  return view==="admin-dashboard"||view==="admin-students"||view==="admin-push";
}
function getActiveView(){
  return Object.keys(views).find(key=>views[key]&&views[key].classList.contains("active"))||"home";
}
function showView(view,title,remember=true){
  if(!views[view])view="home";
  if(remember&&routeStack.length===0)routeStack.push({view:"home",title:""});
  Object.entries(views).forEach(([key,node])=>{
    if(node)node.classList.toggle("active",key===view);
  });
  const onHome=view==="home";
  const onAdminDash=view==="admin-dashboard";
  const onAdmin=isAdminView(view);
  document.body.classList.toggle("rc-admin-view-active",onAdmin);
  if(rcAuthGate){
    if(onAdmin)rcAuthGate.hidden=true;
    else if(document.body.classList.contains("rc-auth-screen-active"))rcAuthGate.hidden=false;
  }
  homeBrand.hidden=!onHome;
  if(adminBrand)adminBrand.hidden=!onAdminDash;
  if(onAdminDash&&adminBrandLabel){
    adminBrandLabel.textContent=adminDisplayName?`Hi, ${adminDisplayName}`:"Hi, Admin";
  }
  innerNav.hidden=onHome||onAdminDash;
  bottomDock.hidden=!onHome||document.body.classList.contains("rc-auth-screen-active");
  updateHeaderNotifVisibility();
  if(!onHome&&!onAdminDash)innerTitle.textContent=title||"";
  window.scrollTo({top:0,behavior:"smooth"});
}
function navigate(view,title){
  const active=getActiveView();
  const activeTitle=(active==="home"||active==="admin-dashboard")?"":innerTitle.textContent;
  routeStack.push({view:active,title:activeTitle});
  try{history.pushState({rainbowClassesView:view},"","#"+view+"-"+routeStack.length);}catch(_){}
  showView(view,title,false);
}
function goBack(){
  const current=getActiveView();
  const previous=routeStack.pop();
  if(!previous){
    if(current==="admin-dashboard")adminToken="";
    showView("home","",false);
    return;
  }
  if(current==="admin-dashboard"&&previous.view==="home"){
    adminToken="";
  }
  showView(previous.view,previous.title,false);
}
function openDrawer(){
  if(drawerOpen)return;
  drawerOpen=true;
  nameInput.value=verifiedStudent?.studentId||"";
  nameFeedback.textContent="";
  nameForm.hidden=!!verifiedStudent;
  continueButton.hidden=!verifiedStudent;
  drawer.classList.add("open");
  scrim.classList.add("open");
  drawer.setAttribute("aria-hidden","false");
  try{history.pushState({rainbowClassesDrawer:true},"","#student-name");}catch(_){}
}
function closeDrawer(){
  drawerOpen=false;
  drawer.classList.remove("open");
  scrim.classList.remove("open");
  drawer.setAttribute("aria-hidden","true");
}
function requestCloseDrawer(){
  if(!drawerOpen)return;
  if(history.state&&history.state.rainbowClassesDrawer){history.back();}
  else closeDrawer();
}
homeBrand.addEventListener("click",openDrawer);
scrim.addEventListener("click",requestCloseDrawer);
headerBack.addEventListener("click",()=>{if(routeStack.length)history.back();else goBack();});
nameForm.addEventListener("submit",async event=>{
  event.preventDefault(); const studentId=nameInput.value.trim(); if(!studentId){nameFeedback.textContent="कृपया Student ID दर्ज करें।";return;}
  const submit=nameForm.querySelector('button[type="submit"]');submit.disabled=true;nameFeedback.textContent="ID जाँची जा रही है...";
  try{const result=await api("/api/student/verify",{method:"POST",data:{studentId}});saveStudentSession({token:result.token,name:result.name,studentId:result.studentId,verifiedAt:Date.now()});hideVerificationLock();setBrandName(result.name);nameForm.hidden=true;continueButton.hidden=false;nameFeedback.textContent=`सफलतापूर्वक सत्यापित: ${result.name}`;syncStudentFcmToken();}
  catch(error){nameFeedback.textContent=error.message;}
  finally{submit.disabled=false;}
});
continueButton.addEventListener("click",()=>{closeDrawer();const action=pendingAction;pendingAction=null;if(action)runHomeAction(action);});
function runHomeAction(action){
  if(action==="subjects")openSubjects();
  else if(action==="module:dpp")openModule("dpp");
  else if(action==="module:community")openModule("community");
  else if(action==="module:quiz")openModule("quiz");
  else openPlaceholder(action);
}
function handleHomeAction(action){if(!verifiedStudent?.token){pendingAction=action;openDrawer();nameFeedback.textContent="आगे बढ़ने के लिए पहले अपनी ID Verify करें।";return;}runHomeAction(action);}


function makeSubjectTile(subject){
  const button=document.createElement("button");
  button.className="home-tile";button.type="button";
  const img=document.createElement("img");img.src=`icons/${subject.folder}.png`;img.alt="";
  img.onerror=()=>img.hidden=true;
  const label=document.createElement("span");label.textContent=subject.name.toUpperCase();
  button.append(img,label);
  button.addEventListener("click",()=>openChapters(subject));
  subjectGrid.appendChild(button);
}
async function openSubjects(){
  try{
    const data=await loadCatalog();
    subjectGrid.innerHTML="";
    (data.subjects||[]).forEach(makeSubjectTile);
    navigate("subjects","SUBJECT");
  }catch(error){alert(error.message);}
}
function openChapters(subject){
  currentSubject=subject;
  chapterList.innerHTML="";
  (subject.chapters||[]).forEach(chapter=>{
    const button=document.createElement("button");
    button.className="chapter-tile";button.type="button";button.textContent=chapter.name;
    button.addEventListener("click",()=>openResources(subject,chapter));
    chapterList.appendChild(button);
  });
  navigate("chapters",subject.name.toUpperCase());
}
async function openResources(subject,chapter){
  currentSubject=subject;currentChapter=chapter;
  resourceList.innerHTML="";
  try{
    const response=await fetch(`content/${subject.folder}/${chapter.folder}/resources.json`,{cache:"no-store"});
    if(!response.ok)throw new Error("resources.json नहीं मिला");
    const data=await response.json();
    const buttons=data.buttons||[];
    if(!buttons.length){
      const note=document.createElement("p");note.className="empty-note";note.textContent="अभी कोई resource नहीं जोड़ा गया है।";resourceList.appendChild(note);
    }
    buttons.forEach(item=>{
      const button=document.createElement("button");
      button.className="chapter-tile";button.type="button";button.textContent=item.name;
      const enabled=item.enabled===true&&!!item.url;
      button.disabled=!enabled;
      if(!enabled){button.style.opacity=".55";button.title="इस बटन का URL बाद में जोड़ें";}
      else button.addEventListener("click",()=>window.location.href=item.url);
      resourceList.appendChild(button);
    });
    navigate("resources",chapter.name);
  }catch(error){
    const note=document.createElement("p");note.className="empty-note";note.textContent=error.message;resourceList.appendChild(note);
    navigate("resources",chapter.name);
  }
}
function openPlaceholder(action){
  const titles={homework:"DPP HOMEWORK",test:"TEST","test-result":"TEST RESULT",yt:"YT CLASSES",more:"MORE"};
  const title=titles[action]||action.toUpperCase();
  resourceList.innerHTML="";
  const note=document.createElement("p");note.className="empty-note";
  const itemName=action==="homework"?"homework":action==="test-result"?"test result":title.toLowerCase();
  note.textContent=`No ${itemName} available currently.`;
  resourceList.appendChild(note);
  navigate("resources",title);
}
function openModule(name){
  const paths={dpp:"modules/dpp/index.html",community:"modules/community/index.html",quiz:"modules/quiz/index.html"};
  window.location.href=paths[name];
}
document.getElementById("home-grid").addEventListener("click",async event=>{
  const tile=event.target.closest("[data-action]");if(!tile)return;
  const action=tile.dataset.action;
  if(!verifiedStudent?.token){
    openAuthWelcome("Please verify your Student ID to continue.");
    return;
  }
  if(studentVerificationExpired()&&navigator.onLine){
    const verified=await refreshStudentVerification();
    if(!verified||!verifiedStudent?.token)return;
  }
  runHomeAction(action);
});
window.addEventListener("popstate",()=>{
  if(adminLoginOpen){closeAdminLogin();return;}
  if(drawerOpen){closeDrawer();return;}
  if(rcAuthMode==="entry"){showAuthWelcomeOnly();return;}
  if(routeStack.length)goBack();
  else showView("home","",false);
});

/* Banner files are discovered in numeric order: icons/banner1.jpg, banner2.jpg, ... */
function loadBannerAt(number){
  const tryExtension=extension=>new Promise(resolve=>{
    const image=new Image();
    image.onload=()=>resolve({number,src:image.src});
    image.onerror=()=>resolve(null);
    image.src=`icons/banner${number}.${extension}`;
  });
  return tryExtension("jpg").then(result=>result||tryExtension("jpeg"));
}
async function initializeBanners(){
  const found=[];
  for(let number=1;number<=30;number++){
    const item=await loadBannerAt(number);
    if(!item)break;
    found.push(item);
  }
  bannerImages=found;
  if(!bannerImages.length)return;
  bannerTrack.innerHTML="";
  bannerImages.forEach(item=>{
    const slide=document.createElement("div");slide.className="banner-slide";
    const image=document.createElement("img");image.src=item.src;image.alt=`Banner ${item.number}`;image.draggable=false;
    slide.appendChild(image);bannerTrack.appendChild(slide);
  });
  setBannerPosition();
  startBannerTimer();
}
function setBannerPosition(){bannerTrack.style.transform=`translateX(-${bannerIndex*100}%)`;}
function stopBannerTimer(){if(bannerTimer){clearInterval(bannerTimer);bannerTimer=null;}}
function startBannerTimer(){
  stopBannerTimer();
  if(bannerImages.length<2||bannerPaused)return;
  bannerTimer=setInterval(()=>{
    if(bannerPaused)return;
    bannerIndex=(bannerIndex+1)%bannerImages.length;
    setBannerPosition();
  },3000);
}
function pauseBanner(){bannerPaused=true;stopBannerTimer();}
function resumeBanner(){bannerPaused=false;startBannerTimer();}
bannerTrack.addEventListener("pointerdown",event=>{
  pauseBanner();bannerPointerStart={x:event.clientX,y:event.clientY};
});
bannerTrack.addEventListener("pointerup",event=>{
  if(!bannerPointerStart){resumeBanner();return;}
  const dx=event.clientX-bannerPointerStart.x;
  const dy=event.clientY-bannerPointerStart.y;
  if(Math.abs(dx)>35&&Math.abs(dx)>Math.abs(dy)&&bannerImages.length>1){
    bannerIndex=(bannerIndex+(dx<0?1:-1)+bannerImages.length)%bannerImages.length;
    setBannerPosition();
  }
  bannerPointerStart=null;
  resumeBanner();
});
bannerTrack.addEventListener("pointercancel",()=>{bannerPointerStart=null;resumeBanner();});
bannerTrack.addEventListener("pointerleave",()=>{if(bannerPointerStart){bannerPointerStart=null;resumeBanner();}});
bannerTrack.addEventListener("contextmenu",event=>event.preventDefault());
function addTapFeedback(element){
  if(!element)return;
  element.classList.remove("tap-feedback");
  void element.offsetWidth;
  element.classList.add("tap-feedback");
  window.setTimeout(()=>element.classList.remove("tap-feedback"),240);
}
function returnToHome(){
  routeStack=[];
  showView("home","",false);
  window.scrollTo({top:0,behavior:"smooth"});
  try{history.replaceState({rainbowClassesView:"home"},"",location.pathname+location.search);}catch(_){}
  const homeDockButton=document.getElementById("dock-home");
  document.querySelectorAll(".dock-item").forEach(button=>button.classList.toggle("active",button===homeDockButton));
  homeDockButton.setAttribute("aria-current","page");
  ["dock-progress","dock-downloads","dock-profile"].forEach(id=>document.getElementById(id).removeAttribute("aria-current"));
}
document.getElementById("dock-home").addEventListener("click",returnToHome);
["dock-progress","dock-downloads","dock-profile"].forEach(id=>{
  document.getElementById(id).addEventListener("click",event=>addTapFeedback(event.currentTarget));
});
const drawerLogoAdmin=document.getElementById("drawer-logo-admin");
if(drawerLogoAdmin){
  drawerLogoAdmin.addEventListener("click",()=>{closeDrawer();showAdminLogin();});
}
function showAdminLogin(){
  if(adminLoginOpen)return;
  adminLoginOpen=true;
  adminPanel.hidden=false;
  adminScrim.hidden=false;
  adminPanel.innerHTML=`<div class="admin-head"><strong>Admin Login</strong><button type="button" id="admin-close" aria-label="Close">×</button></div><form id="admin-login-form" class="admin-form"><label for="admin-id-input">Enter Admin ID</label><input id="admin-id-input" type="password" autocomplete="off" required><button class="name-save" type="submit">Login</button><p id="admin-message" role="status"></p></form>`;
  document.getElementById("admin-close").onclick=requestCloseAdminLogin;
  adminScrim.onclick=requestCloseAdminLogin;
  const form=document.getElementById("admin-login-form");
  const input=document.getElementById("admin-id-input");
  const msg=document.getElementById("admin-message");
  form.onsubmit=async e=>{
    e.preventDefault();
    const submitBtn=form.querySelector('button[type="submit"]');
    if(submitBtn)submitBtn.disabled=true;
    msg.textContent="";
    try{
      const r=await api("/api/admin/login",{method:"POST",data:{adminId:input.value}});
      adminToken=r.token||"";
      adminDisplayName=(r.name||r.adminName||(r.admin&&r.admin.name)||"").trim();
      openAdminDashboardFromLogin();
    }catch(err){
      msg.textContent=err.message;
    }finally{
      if(submitBtn)submitBtn.disabled=false;
    }
  };
  try{history.pushState({rainbowClassesAdminLogin:true},"","#admin-login");}catch(_){}
  window.setTimeout(()=>{try{input.focus();}catch(_){}},30);
}
function closeAdminLogin(){
  adminLoginOpen=false;
  adminPanel.hidden=true;
  adminScrim.hidden=true;
}
function requestCloseAdminLogin(){
  if(!adminLoginOpen)return;
  if(history.state&&history.state.rainbowClassesAdminLogin){
    history.back();
  }else{
    closeAdminLogin();
  }
}
function openAdminDashboardFromLogin(){
  closeAdminLogin();
  const active=getActiveView();
  if(!isAdminView(active)){
    routeStack.push({view:active,title:active==="home"?"":innerTitle.textContent});
  }
  try{
    if(history.state&&history.state.rainbowClassesAdminLogin){
      history.replaceState({rainbowClassesView:"admin-dashboard"},"","#admin-dashboard");
    }else{
      history.pushState({rainbowClassesView:"admin-dashboard"},"","#admin-dashboard");
    }
  }catch(_){}
  showView("admin-dashboard","",false);
}
async function openAdminStudentsView(){
  navigate("admin-students","Student Management");
  if(adminStudentsContent){
    adminStudentsContent.innerHTML='<p class="empty-note">Loading students...</p>';
  }
  try{
    await loadAdminStudents();
  }catch(err){
    if(adminStudentsContent){
      adminStudentsContent.innerHTML=`<p class="empty-note">${escapeHtml(err.message||"Could not load students.")}</p>`;
    }
  }
}
function openAdminPushView(){
  resetPushResult();
  if(pushAudienceSelect)togglePushStudentField();
  navigate("admin-push","Push Notification");
}
if(adminGrid){
  adminGrid.addEventListener("click",event=>{
    const tile=event.target.closest("[data-admin-action]");
    if(!tile)return;
    const action=tile.dataset.adminAction;
    if(action==="students")openAdminStudentsView();
    else if(action==="push")openAdminPushView();
  });
}
async function loadAdminStudents(){
  const r=await api("/api/admin/students",{token:adminToken});
  renderAdminStudents(r.students||[]);
}
function renderAdminStudents(students){
  if(!adminStudentsContent)return;
  adminStudentsContent.innerHTML=`<div class="admin-students-count">Total Students (${students.length})</div><form id="student-add-form" class="admin-form"><label for="new-student-name">Student Name</label><input id="new-student-name" required maxlength="100"><label for="new-student-id">Student ID</label><input id="new-student-id" required maxlength="80"><button class="name-save" type="submit">Add Student</button><p id="admin-message" role="status"></p></form><div class="student-list">${students.map(s=>`<div class="student-row" data-row="${s.id}"><div><b>${escapeHtml(s.name)}</b><small>ID: ${escapeHtml(s.student_id)}</small></div><div class="student-actions"><button type="button" data-edit="${s.id}">Edit</button><button type="button" data-delete="${s.id}" class="delete-btn">Delete</button></div></div>`).join("")||'<p class="empty-note">No students added yet.</p>'}</div>`;
  document.getElementById("student-add-form").onsubmit=async e=>{
    e.preventDefault();
    const msg=document.getElementById("admin-message");
    try{
      await api("/api/admin/students",{method:"POST",token:adminToken,data:{name:document.getElementById("new-student-name").value,studentId:document.getElementById("new-student-id").value}});
      await loadAdminStudents();
    }catch(err){
      msg.textContent=err.message;
    }
  };
  adminStudentsContent.querySelectorAll("[data-edit]").forEach(btn=>btn.onclick=async()=>{
    const row=students.find(x=>x.id===Number(btn.dataset.edit));
    const name=prompt("Student Name",row.name);if(name===null)return;
    const id=prompt("Student ID",row.student_id);if(id===null)return;
    try{
      await api(`/api/admin/students/${row.id}`,{method:"PUT",token:adminToken,data:{name,studentId:id}});
      await loadAdminStudents();
    }catch(err){
      alert(err.message);
    }
  });
  adminStudentsContent.querySelectorAll("[data-delete]").forEach(btn=>btn.onclick=async()=>{
    const row=students.find(x=>x.id===Number(btn.dataset.delete));
    if(!confirm(`${row.name} (${row.student_id}) को डिलीट करें?`))return;
    try{
      await api(`/api/admin/students/${row.id}`,{method:"DELETE",token:adminToken});
      await loadAdminStudents();
    }catch(err){
      alert(err.message);
    }
  });
}
function resetPushResult(){
  if(!pushResultBox)return;
  pushResultBox.hidden=true;
  pushResultBox.className="push-result";
  pushResultBox.textContent="";
}
function showPushResult(type,message,countsText){
  if(!pushResultBox)return;
  pushResultBox.hidden=false;
  pushResultBox.className=`push-result ${type}`;
  pushResultBox.textContent="";
  const msgEl=document.createElement("span");
  msgEl.textContent=message;
  pushResultBox.appendChild(msgEl);
  if(countsText){
    const countsEl=document.createElement("span");
    countsEl.className="push-counts";
    countsEl.textContent=countsText;
    pushResultBox.appendChild(countsEl);
  }
}
function togglePushStudentField(){
  if(!pushAudienceSelect||!pushStudentIdWrap||!pushStudentIdInput)return;
  const isSpecific=pushAudienceSelect.value==="student";
  pushStudentIdWrap.hidden=!isSpecific;
  pushStudentIdInput.required=isSpecific;
  if(!isSpecific)pushStudentIdInput.value="";
}
if(pushAudienceSelect){
  pushAudienceSelect.addEventListener("change",togglePushStudentField);
}
if(pushComposerForm){
  pushComposerForm.addEventListener("submit",async e=>{
    e.preventDefault();
    resetPushResult();
    if(!adminToken){
      showPushResult("error","Admin session expired. Please login again.");
      return;
    }
    const title=(pushTitleInput&&pushTitleInput.value||"").trim();
    const body=(pushBodyInput&&pushBodyInput.value||"").trim();
    const image=(pushImageInput&&pushImageInput.value||"").trim();
    const url=(pushUrlInput&&pushUrlInput.value||"").trim()||"/";
    const audience=pushAudienceSelect?pushAudienceSelect.value:"all";
    const studentId=(pushStudentIdInput&&pushStudentIdInput.value||"").trim();

    if(!title||!body){
      showPushResult("error","Title and Message / Body are required.");
      return;
    }
    if(audience==="student"&&!studentId){
      showPushResult("error","Please enter a Student ID.");
      return;
    }

    const payload={
      title,
      body,
      url,
      target:audience==="student"?"student":"all"
    };
    if(image)payload.image=image;
    if(audience==="student")payload.studentId=studentId;

    if(pushSendBtn){
      pushSendBtn.disabled=true;
      pushSendBtn.textContent="Sending...";
    }
    try{
      const response=await fetch(`${WORKER_BASE}/api/admin/notifications/send`,{
        method:"POST",
        headers:{
          "Content-Type":"application/json",
          "Authorization":`Bearer ${adminToken}`
        },
        body:JSON.stringify(payload)
      });
      let data={};
      try{data=await response.json();}catch(_){}
      if(!response.ok){
        const errMsg=data.message||data.error||`Request failed (${response.status})`;
        showPushResult("error",errMsg);
        return;
      }
      const stats=data.data&&typeof data.data==="object"?data.data:data;
      const sent=Number(stats.sent??stats.successCount??stats.delivered??0);
      const failed=Number(stats.failed??stats.failureCount??0);
      const hasCounts=stats.sent!=null||stats.successCount!=null||stats.delivered!=null||stats.failed!=null||stats.failureCount!=null;
      const summaryMsg=data.message||"Notification processed successfully.";
      showPushResult("success",summaryMsg,hasCounts?`Sent: ${sent} | Failed: ${failed}`:"");
    }catch(err){
      showPushResult("error",err.message||"Failed to send notification.");
    }finally{
      if(pushSendBtn){
        pushSendBtn.disabled=false;
        pushSendBtn.textContent="Send Notification";
      }
    }
  });
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

initializeBanners();


/* ==========================================
   RAINBOW CLASSES — PWA INSTALL EXPERIENCE
   ========================================== */
(function initializeRainbowPwaInstall(){
  "use strict";

  const PWA_DISMISS_KEY="rainbowPwaInstallDismissedAt";
  const PWA_INSTALLED_KEY="rainbowPwaInstalled";
  const PWA_COOLDOWN=7*24*60*60*1000;
  const overlay=document.getElementById("rc-pwa-overlay");
  const installButton=document.getElementById("rc-pwa-install");
  const laterButton=document.getElementById("rc-pwa-later");
  const laterSecondary=document.getElementById("rc-pwa-later-secondary");
  const status=document.getElementById("rc-pwa-status");
  if(!overlay||!installButton||!laterButton||!laterSecondary||!status)return;

  let deferredInstallPrompt=null;
  let popupOpened=false;
  let closeTimer=null;
  const standaloneQuery=window.matchMedia
    ?window.matchMedia("(display-mode: standalone)")
    :null;

  function isInstalledApp(){
    return !!(
      (standaloneQuery&&standaloneQuery.matches) ||
      window.navigator.standalone===true
    );
  }

  function storageGet(key){
    try{return localStorage.getItem(key);}catch(_){return null;}
  }
  function storageSet(key,value){
    try{localStorage.setItem(key,value);}catch(_){}
  }

  function hidePopup(){
    if(overlay.hidden)return;
    overlay.classList.remove("rc-pwa-visible");
    if(closeTimer)clearTimeout(closeTimer);
    closeTimer=window.setTimeout(()=>{
      overlay.hidden=true;
      closeTimer=null;
    },260);
  }

  function showPopup(){
    if(popupOpened||isInstalledApp())return;
    if(storageGet(PWA_INSTALLED_KEY)==="1")return;

    const dismissedAt=Number(storageGet(PWA_DISMISS_KEY)||0);
    if(dismissedAt&&Date.now()-dismissedAt<PWA_COOLDOWN)return;

    // Never show on the Welcome or Student ID Entry screens.
    if(document.body.classList.contains("rc-auth-screen-active")||
       !views.home||!views.home.classList.contains("active")){
      return;
    }

    // Do not cover an active student drawer or the mandatory verification lock.
    if(document.body.classList.contains("verification-is-locked")||
       (drawer&&drawer.classList.contains("open"))){
      window.setTimeout(showPopup,1800);
      return;
    }

    popupOpened=true;
    overlay.hidden=false;
    window.requestAnimationFrame(()=>overlay.classList.add("rc-pwa-visible"));
    if(!deferredInstallPrompt){
      status.textContent="Install विकल्प उपलब्ध होते ही यहाँ से सीधे Install कर सकेंगे। यदि विकल्प न आए, तो Chrome के ⋮ मेन्यू में “Install app” या “Add to Home screen” देखें।";
    }else{
      status.textContent="आपका डिवाइस Rainbow Classes को ऐप के रूप में Install करने के लिए तैयार है।";
    }
  }

  function dismissForLater(){
    storageSet(PWA_DISMISS_KEY,String(Date.now()));
    hidePopup();
  }

  const welcomeInstallBtn=document.getElementById("rc-auth-install-btn");
  const welcomeInstallNote=document.getElementById("rc-auth-install-note");

  function setWelcomeInstallNote(text){
    if(!welcomeInstallNote)return;
    welcomeInstallNote.textContent=text||"";
    welcomeInstallNote.hidden=!text;
  }

  function syncWelcomeInstallButton(){
    if(!welcomeInstallBtn)return;
    const alreadyInstalled=isInstalledApp()||storageGet(PWA_INSTALLED_KEY)==="1";
    welcomeInstallBtn.hidden=alreadyInstalled;
    if(alreadyInstalled)setWelcomeInstallNote("");
  }

  syncWelcomeInstallButton();

  window.addEventListener("beforeinstallprompt",event=>{
    // Keep the browser's real install prompt for a deliberate user click.
    event.preventDefault();
    deferredInstallPrompt=event;
    syncWelcomeInstallButton();
    if(welcomeInstallNote&&!welcomeInstallNote.hidden){
      setWelcomeInstallNote("Ready to install. Tap Install App to continue.");
    }
    if(!overlay.hidden){
      status.textContent="आपका डिवाइस Install के लिए तैयार है। नीचे Install App दबाएँ।";
    }
  });

  if(welcomeInstallBtn){
    welcomeInstallBtn.addEventListener("click",async()=>{
      if(isInstalledApp()){
        storageSet(PWA_INSTALLED_KEY,"1");
        syncWelcomeInstallButton();
        hidePopup();
        return;
      }
      if(!deferredInstallPrompt){
        setWelcomeInstallNote('To install, open Chrome\'s ⋮ menu and select "Install app" or "Add to Home screen".');
        return;
      }
      const promptEvent=deferredInstallPrompt;
      deferredInstallPrompt=null;
      welcomeInstallBtn.disabled=true;
      try{
        await promptEvent.prompt();
        const choice=await promptEvent.userChoice;
        if(choice&&choice.outcome==="accepted"){
          storageSet(PWA_DISMISS_KEY,String(Date.now()));
          setWelcomeInstallNote("Installation started. You can open Rainbow Classes from your home screen once ready.");
          hidePopup();
        }else{
          setWelcomeInstallNote("Installation canceled. You can install anytime from here or Chrome's ⋮ menu.");
        }
      }catch(error){
        setWelcomeInstallNote('Unable to open the install prompt right now. Open Chrome\'s ⋮ menu and select "Install app" or "Add to Home screen".');
        console.warn("Rainbow Classes PWA install prompt failed:",error);
      }finally{
        welcomeInstallBtn.disabled=false;
      }
    });
  }

  installButton.addEventListener("click",async()=>{
    if(isInstalledApp()){
      storageSet(PWA_INSTALLED_KEY,"1");
      syncWelcomeInstallButton();
      hidePopup();
      return;
    }

    if(!deferredInstallPrompt){
      status.textContent="इस समय Browser का Direct Install Prompt उपलब्ध नहीं है। Chrome के ⋮ मेन्यू को खोलें और “Install app” या “Add to Home screen” विकल्प देखें। अगर यह विकल्प भी नहीं दिखता, तो वेबसाइट अभी इस Browser में Install योग्य नहीं है।";
      return;
    }

    const promptEvent=deferredInstallPrompt;
    deferredInstallPrompt=null;
    installButton.disabled=true;
    try{
      await promptEvent.prompt();
      const choice=await promptEvent.userChoice;
      if(choice&&choice.outcome==="accepted"){
        storageSet(PWA_DISMISS_KEY,String(Date.now()));
        status.textContent="Install शुरू हो गया है। पूरा होने पर ऐप अपने आप पहचान लिया जाएगा।";
        hidePopup();
      }else{
        status.textContent="Install रद्द कर दिया गया। जब चाहें, बाद में फिर कोशिश कर सकते हैं।";
      }
    }catch(error){
      status.textContent="अभी Install Prompt नहीं खुल सका। Chrome के ⋮ मेन्यू में “Install app” या “Add to Home screen” देखें।";
      console.warn("Rainbow Classes PWA install prompt failed:",error);
    }finally{
      installButton.disabled=false;
    }
  });

  laterButton.addEventListener("click",dismissForLater);
  laterSecondary.addEventListener("click",dismissForLater);

  window.addEventListener("appinstalled",()=>{
    storageSet(PWA_INSTALLED_KEY,"1");
    storageSet(PWA_DISMISS_KEY,String(Date.now()));
    deferredInstallPrompt=null;
    syncWelcomeInstallButton();
    hidePopup();
  });

  if(standaloneQuery){
    const handleDisplayModeChange=event=>{
      if(event.matches){
        storageSet(PWA_INSTALLED_KEY,"1");
        syncWelcomeInstallButton();
        hidePopup();
      }
    };
    if(standaloneQuery.addEventListener){
      standaloneQuery.addEventListener("change",handleDisplayModeChange);
    }else if(standaloneQuery.addListener){
      standaloneQuery.addListener(handleDisplayModeChange);
    }
  }

  let showPopupTimer=null;
  function schedulePopupOnHome(delayMs=1300){
    if(popupOpened||isInstalledApp())return;
    if(storageGet(PWA_INSTALLED_KEY)==="1")return;
    if(document.body.classList.contains("rc-auth-screen-active"))return;
    if(!views.home||!views.home.classList.contains("active"))return;
    if(showPopupTimer)clearTimeout(showPopupTimer);
    showPopupTimer=window.setTimeout(()=>{
      showPopupTimer=null;
      showPopup();
    },delayMs);
  }
  window.__rcSchedulePwaPopup=schedulePopupOnHome;

  // Delay the invitation until the real Home Screen is visible.
  if(document.readyState==="complete"){
    schedulePopupOnHome(1300);
  }else{
    window.addEventListener("load",()=>schedulePopupOnHome(1300),{once:true});
  }
})();


/* ==========================================
   RAINBOW CLASSES — AUTOMATIC UPDATE SYSTEM
   Isolated from Student Verification & PWA UI
   ========================================== */
(function initializeRainbowAppUpdate(){
  "use strict";

  const APP_VERSION_KEY="rainbowAppVersion";
  const VERSION_ENDPOINT="/app-version.json";
  const MESSAGE_TIMEOUT_MS=45000;
  const INFO_TIMEOUT_MS=4000;
  const COUNTDOWN_SECONDS=5;

  const overlay=document.getElementById("rc-update-overlay");
  const iconWrap=document.getElementById("rc-update-icon");
  const titleEl=document.getElementById("rc-update-title");
  const descEl=document.getElementById("rc-update-description");
  const noticeEl=document.getElementById("rc-update-notice");
  const progressWrap=document.getElementById("rc-update-progress-wrap");
  const progressBar=document.getElementById("rc-update-progressbar");
  const progressFill=document.getElementById("rc-update-progress-fill");
  const progressLabel=document.getElementById("rc-update-progress-label");
  const progressPercent=document.getElementById("rc-update-progress-percent");
  const countdownWrap=document.getElementById("rc-update-countdown-wrap");
  const countdownNum=document.getElementById("rc-update-countdown-num");
  const actionsWrap=document.getElementById("rc-update-actions");
  const primaryBtn=document.getElementById("rc-update-primary");
  const secondaryBtn=document.getElementById("rc-update-secondary");

  if(!overlay||!iconWrap||!titleEl||!descEl||!noticeEl||!progressWrap||
     !progressBar||!progressFill||!progressLabel||!progressPercent||
     !countdownWrap||!countdownNum||!actionsWrap||!primaryBtn||!secondaryBtn){
    return;
  }

  const svgSpark=iconWrap.querySelector(".rc-update-svg-spark");
  const svgCheck=iconWrap.querySelector(".rc-update-svg-check");
  const svgAlert=iconWrap.querySelector(".rc-update-svg-alert");

  let pendingServerVersion="";
  let activeRequestId="";
  let currentMode="idle"; // idle | prompt | updating | success | error
  let updateInProgress=false;
  let dismissedForSession=false;
  let closeTimer=null;
  let stallTimer=null;
  let countdownTimer=null;
  let primaryActionHandler=null;
  let deferredCheckTimer=null;
  let launchCheckStarted=false;

  function storageGet(key){
    try{return localStorage.getItem(key);}catch(_){return null;}
  }
  function storageSet(key,value){
    try{localStorage.setItem(key,value);}catch(_){}
  }

  function parseVersionParts(raw){
    const text=String(raw||"").trim().replace(/^v/i,"");
    if(!/^\d+(?:\.\d+)*$/.test(text))return null;
    return text.split(".").map(part=>Number(part));
  }

  function compareVersions(serverVer,installedVer){
    const a=parseVersionParts(serverVer);
    const b=parseVersionParts(installedVer);
    if(!a||!b)return 0;
    const maxLen=Math.max(a.length,b.length);
    for(let i=0;i<maxLen;i++){
      const av=a[i]||0;
      const bv=b[i]||0;
      if(av>bv)return 1;
      if(av<bv)return -1;
    }
    return 0;
  }

  function setIconState(kind){
    iconWrap.classList.remove("is-updating","is-success","is-error");
    if(svgSpark)svgSpark.hidden=kind!=="default"&&kind!=="updating";
    if(svgCheck)svgCheck.hidden=kind!=="success";
    if(svgAlert)svgAlert.hidden=kind!=="error";
    if(kind==="updating")iconWrap.classList.add("is-updating");
    if(kind==="success")iconWrap.classList.add("is-success");
    if(kind==="error")iconWrap.classList.add("is-error");
  }

  function suppressPwaInstallPopup(){
    const pwaOverlay=document.getElementById("rc-pwa-overlay");
    if(pwaOverlay&&!pwaOverlay.hidden){
      pwaOverlay.classList.remove("rc-pwa-visible");
      pwaOverlay.hidden=true;
    }
  }

  function showOverlay(){
    if(closeTimer){clearTimeout(closeTimer);closeTimer=null;}
    suppressPwaInstallPopup();
    overlay.hidden=false;
    window.requestAnimationFrame(()=>overlay.classList.add("rc-update-visible"));
  }

  function hideOverlay(){
    if(overlay.hidden)return;
    overlay.classList.remove("rc-update-visible");
    if(closeTimer)clearTimeout(closeTimer);
    closeTimer=window.setTimeout(()=>{
      overlay.hidden=true;
      closeTimer=null;
    },250);
  }

  function clearStallTimer(){
    if(stallTimer){clearTimeout(stallTimer);stallTimer=null;}
  }

  function resetStallTimer(){
    clearStallTimer();
    stallTimer=window.setTimeout(()=>{
      if(!updateInProgress)return;
      finishWithError("download_failed");
    },MESSAGE_TIMEOUT_MS);
  }

  function clearCountdown(){
    if(countdownTimer){clearInterval(countdownTimer);countdownTimer=null;}
  }

  function isBlockedByExistingUi(){
    const authActive=document.body.classList.contains("rc-auth-screen-active");
    const lockActive=document.body.classList.contains("verification-is-locked");
    const sideDrawer=document.getElementById("side-drawer");
    const drawerIsOpen=!!(sideDrawer&&sideDrawer.classList.contains("open"));
    return authActive||lockActive||drawerIsOpen;
  }

  function renderPromptState(){
    currentMode="prompt";
    setIconState("default");
    titleEl.textContent="नया अपडेट उपलब्ध है!";
    descEl.textContent="Rainbow Classes का नया और बेहतर संस्करण तैयार है। नए सुधार पाने के लिए अभी अपडेट करें।";
    noticeEl.hidden=true;
    progressWrap.hidden=true;
    countdownWrap.hidden=true;
    actionsWrap.hidden=false;
    primaryBtn.disabled=false;
    primaryBtn.textContent="अभी अपडेट करें";
    secondaryBtn.hidden=false;
    secondaryBtn.textContent="बाद में";
    primaryActionHandler=startAppUpdate;
    showOverlay();
  }

  function renderUpdatingState(){
    currentMode="updating";
    setIconState("updating");
    titleEl.textContent="Rainbow Classes अपडेट हो रहा है";
    descEl.textContent="आपका ऐप नए संस्करण के लिए तैयार किया जा रहा है। कृपया थोड़ी देर प्रतीक्षा करें।";
    noticeEl.hidden=false;
    progressWrap.hidden=false;
    countdownWrap.hidden=true;
    actionsWrap.hidden=true;
    primaryBtn.disabled=true;

    // Start in honest indeterminate state until real byte headers arrive
    progressBar.classList.add("is-indeterminate");
    progressBar.removeAttribute("aria-valuenow");
    progressFill.style.width="42%";
    progressLabel.textContent="तैयारी जारी है...";
    progressPercent.hidden=true;
    showOverlay();
  }

  function updateProgressUi(mode,percent){
    if(currentMode!=="updating")return;
    if(mode==="determinate"&&typeof percent==="number"&&Number.isFinite(percent)){
      const safePct=Math.max(0,Math.min(100,Math.floor(percent)));
      progressBar.classList.remove("is-indeterminate");
      progressBar.setAttribute("aria-valuenow",String(safePct));
      progressFill.style.width=`${safePct}%`;
      progressLabel.textContent="आपका ऐप तैयार हो रहा है...";
      progressPercent.hidden=false;
      progressPercent.textContent=`${safePct}%`;
    }else{
      progressBar.classList.add("is-indeterminate");
      progressBar.removeAttribute("aria-valuenow");
      progressFill.style.width="42%";
      progressLabel.textContent="तैयारी जारी है...";
      progressPercent.hidden=true;
    }
  }

  function renderSuccessAndReload(version){
    clearStallTimer();
    clearCountdown();
    updateInProgress=false;
    activeRequestId="";
    currentMode="success";

    if(version){
      storageSet(APP_VERSION_KEY,version);
    }

    setIconState("success");
    titleEl.textContent="नया अपडेट तैयार है!";
    descEl.textContent="आपका ऐप सफलतापूर्वक नए संस्करण पर अपडेट हो गया है।";
    noticeEl.hidden=true;
    progressWrap.hidden=true;
    actionsWrap.hidden=true;
    countdownWrap.hidden=false;

    let remaining=COUNTDOWN_SECONDS;
    countdownNum.textContent=String(remaining);
    showOverlay();

    countdownTimer=window.setInterval(()=>{
      remaining-=1;
      if(remaining<=0){
        clearCountdown();
        countdownNum.textContent="0";
        window.location.reload();
        return;
      }
      countdownNum.textContent=String(remaining);
    },1000);
  }

  function finishWithError(reason){
    clearStallTimer();
    clearCountdown();
    updateInProgress=false;
    activeRequestId="";
    currentMode="error";

    setIconState("error");
    noticeEl.hidden=true;
    progressWrap.hidden=true;
    countdownWrap.hidden=true;
    actionsWrap.hidden=false;
    primaryBtn.disabled=false;

    if(reason==="offline"){
      titleEl.textContent="इंटरनेट कनेक्शन उपलब्ध नहीं है";
      descEl.textContent="कृपया अपना इंटरनेट कनेक्शन जाँचें और दोबारा कोशिश करें।";
      primaryBtn.textContent="फिर से कोशिश करें";
      secondaryBtn.hidden=false;
      secondaryBtn.textContent="बाद में";
      primaryActionHandler=startAppUpdate;
    }else if(reason==="busy"){
      titleEl.textContent="अपडेट पहले से चल रहा है";
      descEl.textContent="एक अपडेट प्रक्रिया पहले से जारी है। कृपया थोड़ी देर प्रतीक्षा करें और मौजूदा अपडेट पूरा होने दें।";
      primaryBtn.textContent="ठीक है";
      secondaryBtn.hidden=true;
      primaryActionHandler=()=>{
        currentMode="idle";
        hideOverlay();
      };
    }else if(reason==="activation_failed"||reason==="unavailable"){
      titleEl.textContent="ऐप अभी अपडेट नहीं हो सका";
      descEl.textContent="आपका मौजूदा ऐप सुरक्षित है। कृपया बाद में प्रयास करें।";
      primaryBtn.textContent="ठीक है";
      secondaryBtn.hidden=true;
      primaryActionHandler=()=>{
        dismissedForSession=true;
        currentMode="idle";
        hideOverlay();
      };
    }else{
      titleEl.textContent="अपडेट पूरा नहीं हो पाया";
      descEl.textContent="कृपया कुछ देर बाद दोबारा कोशिश करें।";
      primaryBtn.textContent="दोबारा कोशिश करें";
      secondaryBtn.hidden=false;
      secondaryBtn.textContent="बाद में";
      primaryActionHandler=startAppUpdate;
    }

    showOverlay();
  }

  async function getTargetServiceWorker(){
    if(!("serviceWorker" in navigator))return null;
    if(navigator.serviceWorker.controller){
      return navigator.serviceWorker.controller;
    }
    try{
      const timeout=new Promise(resolve=>window.setTimeout(()=>resolve(null),5000));
      const reg=await Promise.race([navigator.serviceWorker.ready,timeout]);
      if(!reg)return null;
      return reg.active||navigator.serviceWorker.controller||null;
    }catch(_){
      return null;
    }
  }

  function requestActiveVersionFromSw(worker){
    if(!worker)return Promise.resolve("");
    return new Promise(resolve=>{
      const reqId=`ver-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
      let settled=false;

      const done=value=>{
        if(settled)return;
        settled=true;
        window.clearTimeout(timer);
        navigator.serviceWorker.removeEventListener("message",onMessage);
        resolve(value||"");
      };

      const onMessage=event=>{
        const data=event.data;
        if(data&&data.type==="ACTIVE_VERSION_INFO"&&data.requestId===reqId){
          done(typeof data.activeVersion==="string"?data.activeVersion:"");
        }
      };

      const timer=window.setTimeout(()=>done(""),INFO_TIMEOUT_MS);
      navigator.serviceWorker.addEventListener("message",onMessage);
      try{
        worker.postMessage({type:"GET_ACTIVE_VERSION",requestId:reqId});
      }catch(_){
        done("");
      }
    });
  }

  function notifySwClientLifecycle(worker){
    if(!worker)return;
    try{worker.postMessage({type:"REGISTER_CLIENT"});}catch(_){}
    try{worker.postMessage({type:"CLEANUP_OLD_CACHES"});}catch(_){}
  }

  // Single message listener for all update lifecycle messages
  if("serviceWorker" in navigator){
    navigator.serviceWorker.addEventListener("message",event=>{
      const data=event.data;
      if(!data||typeof data!=="object")return;
      if(!activeRequestId||data.requestId!==activeRequestId)return;

      if(data.type==="UPDATE_STARTED"){
        resetStallTimer();
        return;
      }
      if(data.type==="UPDATE_PROGRESS"){
        resetStallTimer();
        updateProgressUi(data.mode,data.percent);
        return;
      }
      if(data.type==="UPDATE_COMPLETE"){
        renderSuccessAndReload(data.version||pendingServerVersion);
        return;
      }
      if(data.type==="UPDATE_FAILED"){
        finishWithError(data.reason||"download_failed");
        return;
      }
      if(data.type==="UPDATE_BUSY"){
        finishWithError("busy");
      }
    });
  }

  async function startAppUpdate(){
    if(updateInProgress||!pendingServerVersion)return;

    if(!navigator.onLine){
      finishWithError("offline");
      return;
    }

    updateInProgress=true;
    renderUpdatingState();

    const worker=await getTargetServiceWorker();
    if(!worker){
      finishWithError("unavailable");
      return;
    }

    activeRequestId=`upd-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    resetStallTimer();

    try{
      worker.postMessage({
        type:"START_UPDATE",
        requestId:activeRequestId,
        version:pendingServerVersion
      });
    }catch(_){
      finishWithError("unavailable");
    }
  }

  primaryBtn.addEventListener("click",()=>{
    if(typeof primaryActionHandler==="function"){
      primaryActionHandler();
    }
  });

  secondaryBtn.addEventListener("click",()=>{
    if(updateInProgress)return;
    dismissedForSession=true;
    currentMode="idle";
    hideOverlay();
  });

  function schedulePromptDisplay(){
    if(dismissedForSession||updateInProgress)return;
    if(isBlockedByExistingUi()){
      if(deferredCheckTimer)clearTimeout(deferredCheckTimer);
      deferredCheckTimer=window.setTimeout(schedulePromptDisplay,1500);
      return;
    }
    renderPromptState();
  }

  async function fetchServerVersion(){
    const response=await fetch(`${VERSION_ENDPOINT}?t=${Date.now()}`,{
      method:"GET",
      cache:"no-store",
      credentials:"same-origin"
    });
    if(!response.ok)return "";
    const data=await response.json();
    if(!data||typeof data.version!=="string")return "";
    return parseVersionParts(data.version)?data.version.trim():"";
  }

  async function checkForUpdateOnFreshLaunch(){
    if(launchCheckStarted)return;
    launchCheckStarted=true;

    const worker=await getTargetServiceWorker();
    if(worker){
      notifySwClientLifecycle(worker);
    }

    // Read current installed version; sync silently if SW already committed a newer cache
    let installedVersion=(storageGet(APP_VERSION_KEY)||"").trim();
    if(worker){
      const activeSwVersion=(await requestActiveVersionFromSw(worker)).trim();
      if(activeSwVersion&&parseVersionParts(activeSwVersion)){
        if(!installedVersion||compareVersions(activeSwVersion,installedVersion)>0){
          installedVersion=activeSwVersion;
          storageSet(APP_VERSION_KEY,activeSwVersion);
        }
      }
    }

    if(!navigator.onLine)return;

    let serverVersion="";
    try{
      serverVersion=await fetchServerVersion();
    }catch(_){
      return;
    }
    if(!serverVersion)return;

    // First-time launch: store baseline silently with no popup
    if(!installedVersion){
      storageSet(APP_VERSION_KEY,serverVersion);
      return;
    }

    // Subsequent fresh launch: prompt strictly when server version is newer
    if(compareVersions(serverVersion,installedVersion)>0){
      pendingServerVersion=serverVersion;
      schedulePromptDisplay();
    }
  }

  // Run strictly ONCE per fresh app launch (no polling, no mid-session re-checks)
  if(document.readyState==="complete"){
    window.setTimeout(checkForUpdateOnFreshLaunch,900);
  }else{
    window.addEventListener("load",()=>window.setTimeout(checkForUpdateOnFreshLaunch,900),{once:true});
  }
})();

