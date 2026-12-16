const homeBrand=document.getElementById("drawer-open");
const innerNav=document.getElementById("inner-nav");
const classTag=document.getElementById("class-tag");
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
let catalogCache=null;
let routeStack=[];
let currentSubject=null;
let currentChapter=null;

async function loadCatalog(){
  if(catalogCache)return catalogCache;
  const response=await fetch("content/catalog.json",{cache:"no-store"});
  if(!response.ok)throw new Error("catalog.json load नहीं हो पाया");
  catalogCache=await response.json();
  return catalogCache;
}
function showView(view,title,remember=true){
  if(remember && routeStack.length===0)routeStack.push({view:"home",title:""});
  Object.entries(views).forEach(([key,node])=>node.classList.toggle("active",key===view));
  homeBrand.hidden=view!=="home";
  innerNav.hidden=view==="home";
  classTag.hidden=view!=="home";
  if(view!=="home")innerTitle.textContent=title||"";
  window.scrollTo({top:0,behavior:"smooth"});
}
function navigate(view,title){
  const active=Object.keys(views).find(key=>views[key].classList.contains("active"))||"home";
  const activeTitle=active==="home"?"":innerTitle.textContent;
  routeStack.push({view:active,title:activeTitle});
  // A real history entry lets Android/WebView Back follow the same in-app route stack.
  try{history.pushState({rainbowClassesView:view},"","#"+view+"-"+(routeStack.length));}catch(_){}
  showView(view,title,false);
}
function goBack(){
  const previous=routeStack.pop();
  if(!previous){showView("home","",false);return;}
  showView(previous.view,previous.title,false);
}
function openDrawer(){drawer.classList.add("open");scrim.classList.add("open");}
function closeDrawer(){drawer.classList.remove("open");scrim.classList.remove("open");}
document.getElementById("drawer-open").addEventListener("click",openDrawer);
scrim.addEventListener("click",closeDrawer);
headerBack.addEventListener("click",()=>{
  if(routeStack.length){history.back();}
  else goBack();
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
  note.textContent=`${title} अभी उपलब्ध नहीं है। ${title} का पैनल बाद में जोड़ा जाएगा।`;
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
  if(routeStack.length)goBack();
  else showView("home","",false);
});
