const homeBrand=document.getElementById("drawer-open");
const brandLabel=document.getElementById("brand-label");
const innerNav=document.getElementById("inner-nav");
const innerTitle=document.getElementById("inner-title");
const headerBack=document.getElementById("header-back");
const views={
  home:document.getElementById("home-view"),
  subjects:document.getElementById("subject-view"),
  chapters:document.getElementById("chapter-view"),
  resources:document.getElementById("resource-view")
};
const subjectGrid=document.getElementById("subject-grid");
const chapterList=document.getElementById("chapter-list");
const resourceList=document.getElementById("resource-list");
const drawer=document.getElementById("side-drawer");
const scrim=document.getElementById("drawer-scrim");
const nameInput=document.getElementById("student-name");
const nameForm=document.getElementById("name-form");
const nameFeedback=document.getElementById("name-feedback");
const bannerTrack=document.getElementById("banner-track");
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

function getSavedStudentName(){
  try{return localStorage.getItem("rainbowClassesStudentFirstName")||"";}catch(_){return "";}
}
function setBrandName(name){
  brandLabel.textContent=name?`Hi, ${name}`:"RAINBOW CLASSES";
}
setBrandName(getSavedStudentName());

async function loadCatalog(){
  if(catalogCache)return catalogCache;
  const response=await fetch("content/catalog.json",{cache:"no-store"});
  if(!response.ok)throw new Error("catalog.json load नहीं हो पाया");
  catalogCache=await response.json();
  return catalogCache;
}
function showView(view,title,remember=true){
  if(remember&&routeStack.length===0)routeStack.push({view:"home",title:""});
  Object.entries(views).forEach(([key,node])=>node.classList.toggle("active",key===view));
  homeBrand.hidden=view!=="home";
  innerNav.hidden=view==="home";
  if(view!=="home")innerTitle.textContent=title||"";
  window.scrollTo({top:0,behavior:"smooth"});
}
function navigate(view,title){
  const active=Object.keys(views).find(key=>views[key].classList.contains("active"))||"home";
  const activeTitle=active==="home"?"":innerTitle.textContent;
  routeStack.push({view:active,title:activeTitle});
  try{history.pushState({rainbowClassesView:view},"","#"+view+"-"+routeStack.length);}catch(_){}
  showView(view,title,false);
}
function goBack(){
  const previous=routeStack.pop();
  if(!previous){showView("home","",false);return;}
  showView(previous.view,previous.title,false);
}
function openDrawer(){
  if(drawerOpen)return;
  drawerOpen=true;
  nameInput.value=getSavedStudentName();
  nameFeedback.textContent="";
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
nameForm.addEventListener("submit",event=>{
  event.preventDefault();
  const fullName=nameInput.value.trim();
  if(!fullName){nameFeedback.textContent="Please enter your name.";nameInput.focus();return;}
  const firstName=fullName.split(/\s+/)[0];
  try{localStorage.setItem("rainbowClassesStudentFirstName",firstName);}
  catch(_){nameFeedback.textContent="Name could not be saved on this device.";return;}
  setBrandName(firstName);
  nameInput.value=firstName;
  nameFeedback.textContent="Name saved successfully.";
});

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
document.getElementById("home-grid").addEventListener("click",event=>{
  const tile=event.target.closest("[data-action]");if(!tile)return;
  const action=tile.dataset.action;
  if(action==="subjects")openSubjects();
  else if(action==="module:dpp")openModule("dpp");
  else if(action==="module:community")openModule("community");
  else if(action==="module:quiz")openModule("quiz");
  else openPlaceholder(action);
});
window.addEventListener("popstate",()=>{
  if(drawerOpen){closeDrawer();return;}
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
document.getElementById("header-more").addEventListener("click",event=>{
  const button=event.currentTarget;
  button.classList.remove("tap-feedback");
  void button.offsetWidth;
  button.classList.add("tap-feedback");
  window.setTimeout(()=>button.classList.remove("tap-feedback"),220);
});
initializeBanners();
