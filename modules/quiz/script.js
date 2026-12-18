/* =========================================================
   GLOBAL VARIABLES
========================================================= */

window.verifiedStudentId = "SESSION";
window.verifiedStudentName = "";

let currentQuestions = [];
let currentQIndex = 0;
let userAnswers = [];

let timerInterval;

let timeLeft = 600;

let loadedScripts = {};

let paletteOpen = false;

let quizStorageKey = "";

let quizFinished = false;


/* =========================================================
   HOME STUDENT SESSION + LIGHT THEME
========================================================= */
function readQuizStudentSession(){
  try{return JSON.parse(localStorage.getItem("rainbowStudentSession")||"null");}
  catch(e){return null;}
}
function applyQuizStudentSession(){
  const session=readQuizStudentSession();
  const name=(session && session.name) ? String(session.name).trim() : "";
  window.verifiedStudentId=(session && session.studentId) ? String(session.studentId) : "SESSION";
  window.verifiedStudentName=name;
  const el=document.getElementById("top-bar-name");
  if(el) el.textContent=name;
  document.body.classList.add("light-mode");
}
function restoreStudent(){applyQuizStudentSession();}
function openIdModal(){showModal("कृपया Home Screen पर Student ID Verify करें।");}
function closeIdModal(){}
function autoFillName(){}
function checkIdFirst(){}
function verifyId(){applyQuizStudentSession();}
function toggleThemeMenu(){}
function setTheme(){document.body.classList.add("light-mode");}
function loadSavedTheme(){document.body.classList.add("light-mode");}

/* =========================================================
   SUBJECTS
========================================================= */

const subjectsList = {

    1:"भौतिक विज्ञान (Physics)",
    2:"रसायन विज्ञान (Chemistry)",
    3:"गणित (Mathematics)",
    4:"जीव विज्ञान (Biology)",
    5:"हिंदी (Hindi)",
    6:"अंग्रेज़ी (English)"

};


const chaptersData = {

    1:[
        "वैद्युत आवेश तथा क्षेत्र",
        "स्थिरवैद्युत विभव तथा धारिता",
        "विद्युत धारा",
        "गतिमान आवेश और चुंबकत्व",
        "चुंबकत्व एवं द्रव्य",
        "वैद्युतचुंबकीय प्रेरण",
        "प्रत्यावर्ती धारा",
        "वैद्युतचुंबकीय तरंगें",
        "किरण प्रकाशिकी एवं प्रकाशिक यंत्र",
        "तरंग - प्रकाशिकी",
        "विकिरण तथा द्रव्य की द्वैत प्रकृति",
        "परमाणु",
        "नाभिक",
        "अर्धचालक इलेक्ट्रॉनिकी",
        "संचार व्यवस्था"
    ],

    2:[
        "ठोस अवस्था",
        "विलयन",
        "वैद्युत रसायन",
        "रासायनिक बलगतिकी",
        "पृष्ठ रसायन",
        "तत्त्वों के निष्कर्षण के सिद्धांत एवं प्रक्रम",
        "p-ब्लॉक के तत्त्व",
        "d- एवं f-ब्लॉक के तत्त्व",
        "उपसहसंयोजन यौगिक",
        "हैलोऐल्केन तथा हैलोऐरीन",
        "ऐल्कोहॉल, फ़ीनॉल एवं ईथर",
        "ऐल्डिहाइड, कीटोन एवं कार्बोक्सिलिक अम्ल",
        "ऐमीन",
        "जैव-अणु",
        "बहुलक",
        "दैनिक जीवन में रसायन"
    ],

    3:[
        "संबंध एवं फलन",
        "प्रतिलोम त्रिकोणमितीय फलन",
        "आव्यूह",
        "सारणिक",
        "सांतत्य तथा अवकलनीयता",
        "अवकलज के अनुप्रयोग",
        "समाकलन",
        "समाकलनों के अनुप्रयोग",
        "अवकल समीकरण",
        "सदिश बीजगणित",
        "त्रि-विमीय ज्यामिति",
        "रैखिक प्रोग्रामन",
        "प्रायिकता"
    ],

    4:[
        "जीवों में जनन",
        "पुष्पी पादपों में लैंगिक जनन",
        "मानव जनन",
        "जनन स्वास्थ्य",
        "वंशागति तथा विविधता के सिद्धांत",
        "वंशागति के आणविक आधार",
        "विकास",
        "मानव स्वास्थ्य तथा रोग",
        "खाद्य उत्पादन में वृद्धि की कार्यनीति",
        "मानव कल्याण में सूक्ष्म जीव",
        "जैव प्रौद्योगिकी - सिद्धांत व प्रक्रम",
        "जैव प्रौद्योगिकी एवं उसके उपयोग",
        "जीव और समष्टियां",
        "पारितंत्र",
        "जैव विविधता एवं संरक्षण",
        "पर्यावरण के मुद्दे"
    ],

    5:[
        "बातचीत",
        "उसने कहा था",
        "संपूर्ण क्रांति",
        "अर्द्धनारीश्वर",
        "रोज",
        "एक लेख और एक पत्र",
        "ओ सदानीरा",
        "सिपाही की माँ",
        "प्रगीत और समाज",
        "जूठन",
        "हंसते हुए मेरा अकेलापन",
        "तिरछ",
        "शिक्षा",
        "कड़बक",
        "पद (सूरदास)",
        "पद (तुलसीदास)",
        "छप्पय",
        "कवित्त",
        "तुमुल कोलाहल कलह में",
        "पुत्र वियोग",
        "उषा",
        "जन-जन का चेहरा एक",
        "अधिनायक",
        "प्यारे नन्हें बेटे को",
        "हार-जीत",
        "गाँव का घर"
    ],

    6:[
        "Indian Civilization and Culture",
        "Bharat is My Home",
        "A Pinch of Snuff",
        "I Have a Dream",
        "Ideas That Have Helped Mankind",
        "The Artist",
        "A Child is Born",
        "How Free is the Press",
        "The Earth",
        "India Through a Traveler's Eyes",
        "A Marriage Proposal",
        "Sweetest Love I Do Not Goe",
        "Song of Myself",
        "Now the Leaves Are Falling Fast",
        "Ode to Autumn",
        "An Epitaph",
        "The Soldier",
        "Macavity: The Mystery Cat",
        "Fire-Hymn",
        "Snake",
        "My Grandmother's House"
    ]

};


const subPrefixes = {

    1:"physics",
    2:"chemistry",
    3:"mathematics",
    4:"biology",
    5:"hindi",
    6:"english"

};


/* =========================================================
   PAGE LOAD
========================================================= */

window.onload = function(){
  applyQuizStudentSession();
  history.replaceState({screen:"subjects"}, "");
  showScreen("selection-screen");
  renderQuizSubjects();
};


/* =========================================================
   SCREEN
========================================================= */

function showScreen(screenId){
  ["selection-screen","quiz-screen","result-screen"].forEach(id=>document.getElementById(id)?.classList.add("hidden"));
  document.getElementById(screenId)?.classList.remove("hidden");
  const topbar=document.getElementById("top-bar");
  const more=document.getElementById("quiz-options-trigger");
  const back=document.getElementById("quiz-nav-back");
  if(topbar)topbar.classList.remove("hidden");
  if(more)more.classList.toggle("hidden",screenId!=="quiz-screen");
  if(back)back.classList.toggle("hidden",screenId==="result-screen" || (screenId==="selection-screen" && !document.getElementById("quiz-chapter-screen")?.classList.contains("hidden")));
  if(screenId!=="quiz-screen")closeOptionsPanel();
  if(screenId==="quiz-screen" || screenId==="result-screen"){
    applyQuizStudentSession();
    if(back)back.classList.add("hidden");
  }else updateNavigationHeader();
}


/* =========================================================
   SUBJECT / CHAPTER / SET NAVIGATION
========================================================= */
const quizSubjectNames={1:"Physics",2:"Chemistry",3:"Mathematics",4:"Biology",5:"Hindi",6:"English"};
const quizSubjectIcons={1:"physics",2:"chemistry",3:"mathematics",4:"biology",5:"hindi",6:"english"};
function updateNavigationHeader(){
 const nameEl=document.getElementById("top-bar-name");
 const back=document.getElementById("quiz-nav-back");
 const more=document.getElementById("quiz-options-trigger");
 const subjectScreen=!document.getElementById("quiz-subject-screen").classList.contains("hidden");
 const chapterScreen=!document.getElementById("quiz-chapter-screen").classList.contains("hidden");
 const setScreen=!document.getElementById("quiz-set-screen").classList.contains("hidden");
 if(subjectScreen){
   const s=readQuizStudentSession();
   if(nameEl)nameEl.textContent=(s?.name||"");
   if(back)back.classList.add("hidden");
 }else if(chapterScreen){
   const id=document.getElementById("subject-select").value;
   if(nameEl)nameEl.textContent=quizSubjectNames[id]||"विषय";
   if(back)back.classList.remove("hidden");
 }else if(setScreen){
   const ch=Number(document.getElementById("chapter-select").value);
   const id=document.getElementById("subject-select").value;
   const chapterName=(chaptersData[id]||[])[ch-1]||"Chapter";
   if(nameEl)nameEl.textContent=chapterName;
   if(back)back.classList.remove("hidden");
 }
 if(more)more.classList.add("hidden");
}
function renderQuizSubjects(){
 const grid=document.getElementById("quiz-subject-grid"); if(!grid)return; grid.innerHTML="";
 Object.keys(quizSubjectNames).forEach(id=>{const b=document.createElement("button");b.className="home-tile";b.type="button";const img=document.createElement("img");img.src=`../../icons/${quizSubjectIcons[id]}.png`;img.alt="";img.onerror=()=>{img.hidden=true;};const label=document.createElement("span");label.textContent=quizSubjectNames[id].toUpperCase();b.append(img,label);b.addEventListener("click",()=>openQuizChapters(id));grid.appendChild(b);});
 showQuizNav("subjects");
}
function showQuizNav(which){
 ["quiz-subject-screen","quiz-chapter-screen","quiz-set-screen"].forEach(id=>document.getElementById(id)?.classList.add("hidden"));
 document.getElementById(which==="subjects"?"quiz-subject-screen":which==="chapters"?"quiz-chapter-screen":"quiz-set-screen")?.classList.remove("hidden");
 updateNavigationHeader();
}
function openQuizChapters(id){
 document.getElementById("subject-select").value=id;document.getElementById("chapter-select").value="";document.getElementById("quiz-select").value="";
 const list=document.getElementById("quiz-chapter-list");list.innerHTML="";
 (chaptersData[id]||[]).forEach((name,i)=>{const b=document.createElement("button");b.className="chapter-tile";b.type="button";b.textContent=`अध्याय ${i+1}: ${name}`;b.addEventListener("click",()=>openQuizSets(id,i+1));list.appendChild(b);});
 showQuizNav("chapters");history.pushState({screen:"chapters"},"");
}
function openQuizSets(id,ch){
 document.getElementById("subject-select").value=id;document.getElementById("chapter-select").value=String(ch);
 document.getElementById("quiz-select").value="";
 const fileName=getFileName(id,ch);
 loadQuestionsScript(fileName,success=>{
  const list=document.getElementById("quiz-set-grid");list.innerHTML="";
  const data=window.quizDatabase?.[id]?.[`ch_${ch}`]||{};
  const keys=Object.keys(data).filter(k=>/^set_\d+$/i.test(k)&&Array.isArray(data[k])&&data[k].length);
  keys.sort((a,b)=>Number(a.split("_")[1])-Number(b.split("_")[1]));
  if(!success||!keys.length){list.innerHTML='<p class="empty-msg">इस अध्याय के लिए अभी कोई Quiz SET उपलब्ध नहीं है।</p>'; }
  else keys.forEach(key=>{const n=key.split("_")[1];const b=document.createElement("button");b.className="set-tile";b.type="button";b.textContent=`SET-${n}`;b.addEventListener("click",()=>{document.getElementById("quiz-select").value=key;startQuiz();});list.appendChild(b);});
  showQuizNav("sets");history.pushState({screen:"sets"},"");
 });
}
function openSubjectSelect(){renderQuizSubjects();}
function selectSubject(val){openQuizChapters(val);}
function openChapterSelect(){const id=document.getElementById("subject-select").value;if(id)openQuizChapters(id);}
function selectChapter(val){openQuizSets(document.getElementById("subject-select").value,Number(val));}
function openQuizSelect(){openQuizSets(document.getElementById("subject-select").value,Number(document.getElementById("chapter-select").value));}
function selectQuiz(val){document.getElementById("quiz-select").value=val;startQuiz();}
function goQuizBack(){
  const panel=document.getElementById("options-panel");
  if(panel?.classList.contains("open")){closeOptionsPanel();return;}
  const submit=document.getElementById("submit-confirm-modal");
  if(submit&&!submit.classList.contains("hidden")){closeSubmitConfirmation();return;}
  const custom=document.getElementById("custom-modal");
  if(custom&&!custom.classList.contains("hidden")){closeModal();return;}
  if(!document.getElementById("quiz-screen").classList.contains("hidden")){pauseQuizTimer();saveQuizProgress();}
  history.back();
}

/* =========================================================
   FILE NAME
========================================================= */

function getFileName(
    subjectId,
    chapterNum
){

    let prefix =
        subPrefixes[subjectId];

    let chNum =
        parseInt(
            chapterNum,
            10
        );

    let fileIndex =
        Math.ceil(
            chNum/5
        );


    return `${prefix}${fileIndex}.js`;

}


/* =========================================================
   LOADING
========================================================= */

function toggleLoading(show){

    document
        .getElementById("loading-overlay")
        .classList.toggle(
            "hidden",
            !show
        );

}


function loadQuestionsScript(
    fileName,
    callback
){

    if(loadedScripts[fileName]){

        callback(true);

        return;
    }


    toggleLoading(true);


    let script =
        document.createElement(
            "script"
        );


    script.src =
        "questions/" + fileName;


    script.onload =
        function(){

            loadedScripts[fileName] =
                true;

            toggleLoading(false);

            callback(true);

        };


    script.onerror =
        function(){

            toggleLoading(false);

            callback(false);

        };


    document.body.appendChild(
        script
    );

}


/* =========================================================
   CHAPTER
========================================================= */

function selectChapter(
    val,
    text
){

    document.getElementById(
        "chapter-select"
    ).value = val;


    document.getElementById(
        "chapter-text"
    ).innerText = text;


    history.back();


    let subjectId =
        document.getElementById(
            "subject-select"
        ).value;


    let dynamicFileName =
        getFileName(
            subjectId,
            val
        );


    document.getElementById(
        "quiz-select"
    ).value = "";


    document.getElementById(
        "quiz-text"
    ).innerText =
        "सवालों के सेट खोजे जा रहे हैं...";


    loadQuestionsScript(
        dynamicFileName,
        function(success){

            if(success){

                loadQuizzesCustom();

            }
            else{

                showModal(
                    "यह अध्याय उपलब्ध नहीं है।"
                );

                document.getElementById(
                    "quiz-text"
                ).innerText =
                    "SET उपलब्ध नहीं है";

            }

        }
    );

}


/* =========================================================
   QUIZ SET
========================================================= */

function loadQuizzesCustom(){

    let sub =
        document.getElementById(
            "subject-select"
        ).value;


    let chNum =
        document.getElementById(
            "chapter-select"
        ).value;


    let qText =
        document.getElementById(
            "quiz-text"
        );


    document.getElementById(
        "quiz-select"
    ).value = "";


    let hasQuizzes = false;


    if(
        window.quizDatabase &&
        window.quizDatabase[sub] &&
        window.quizDatabase[sub][
            `ch_${chNum}`
        ]
    ){

        if(
            Object.keys(
                window.quizDatabase[sub][
                    `ch_${chNum}`
                ]
            ).length > 0
        ){

            hasQuizzes = true;

        }

    }


    if(hasQuizzes){

        qText.innerText =
            "-- SET चुनें --";

    }
    else{

        qText.innerText =
            "-- अभी कोई SET उपलब्ध नहीं है --";

    }

}


function openQuizSelect(){

    let sub =
        document.getElementById(
            "subject-select"
        ).value;


    let chNum =
        document.getElementById(
            "chapter-select"
        ).value;


    if(!sub){

        showModal(
            "कृपया पहले विषय चुनें!"
        );

        return;
    }


    if(!chNum){

        showModal(
            "कृपया पहले अध्याय चुनें!"
        );

        return;
    }


    let list =
        document.getElementById(
            "options-list"
        );

    list.innerHTML = "";


    document.getElementById(
        "options-title"
    ).innerText =
        "SET चुनें";


    let hasQuizzes = false;


    if(
        window.quizDatabase &&
        window.quizDatabase[sub] &&
        window.quizDatabase[sub][
            `ch_${chNum}`
        ]
    ){

        let quizzes =
            window.quizDatabase[sub][
                `ch_${chNum}`
            ];


        if(
            Object.keys(quizzes).length > 0
        ){

            hasQuizzes = true;


            for(let qKey in quizzes){

                let qNum =
                    qKey.replace(
                        "set_",
                        ""
                    );


                list.innerHTML += `

                    <div
                        class="option-card"
                        onclick="
                            selectQuiz(
                                '${qKey}',
                                'SET-${qNum}'
                            )
                        ">

                        SET-${qNum}

                    </div>

                `;

            }

        }

    }


    if(!hasQuizzes){

        list.innerHTML = `

            <div class="empty-msg">

                अभी इस अध्याय में कोई SET नहीं डाला गया है।

                <br><br>

                कृपया बाद में प्रयास करें।

            </div>

        `;

    }


    document
        .getElementById("options-modal")
        .classList.remove("hidden");


    history.pushState(
        {
            screen:
                history.state
                ? history.state.screen
                : "selection",

            optionsModal:true
        },
        ""
    );

}


function selectQuiz(
    val,
    text
){

    document.getElementById(
        "quiz-select"
    ).value = val;


    document.getElementById(
        "quiz-text"
    ).innerText = text;


    history.back();

}


/* =========================================================
   OPTIONS MODAL
========================================================= */

function closeOptionsModal(){

    if(
        history.state &&
        history.state.optionsModal
    ){

        history.back();

    }
    else{

        document
            .getElementById(
                "options-modal"
            )
            .classList.add(
                "hidden"
            );

    }

}


/* =========================================================
   MESSAGE MODAL
========================================================= */

function showModal(msg){

    document.getElementById(
        "modal-text"
    ).innerText = msg;


    document
        .getElementById("custom-modal")
        .classList.remove(
            "hidden"
        );


    history.pushState(
        {
            screen:
                history.state
                ? history.state.screen
                : "selection",

            modal:true
        },
        ""
    );

}


function closeModal(){

    if(
        history.state &&
        history.state.modal
    ){

        history.back();

    }
    else{

        document
            .getElementById(
                "custom-modal"
            )
            .classList.add(
                "hidden"
            );

    }

}


/* =========================================================
   START QUIZ
========================================================= */

function startQuiz(){

    let sub =
        document.getElementById(
            "subject-select"
        ).value;


    let ch =
        document.getElementById(
            "chapter-select"
        ).value;


    let qKey =
        document.getElementById(
            "quiz-select"
        ).value;


    if(!sub){

        showModal(
            "कृपया विषय चुनें!"
        );

        return;
    }


    if(!ch){

        showModal(
            "कृपया अध्याय चुनें!"
        );

        return;
    }


    if(!qKey){

        showModal(
            "कोई SET चुना नहीं गया है।"
        );

        return;
    }


    const chKey =
        `ch_${ch}`;


    if(
        window.quizDatabase &&
        window.quizDatabase[sub] &&
        window.quizDatabase[sub][chKey] &&
        window.quizDatabase[sub][chKey][qKey]
    ){

        currentQuestions =
            window.quizDatabase[sub][chKey][qKey];


        userAnswers =
            new Array(
                currentQuestions.length
            ).fill(null);


        currentQIndex = 0;
        timeLeft = 600;
        quizFinished = false;
        paletteOpen = false;

        quizStorageKey =
            createStorageKey(
                sub,
                ch,
                qKey
            );


        if(
            restoreQuizProgress()
        ){

            history.pushState(
                {
                    screen:"quiz"
                },
                ""
            );

            showScreen(
                "quiz-screen"
            );

            startOverallTimer();

            loadQuestion();

            updatePalette();

            return;
        }


        history.pushState(
            {
                screen:"quiz"
            },
            ""
        );


        showScreen(
            "quiz-screen"
        );


        startOverallTimer();

        loadQuestion();

        updatePalette();

        saveQuizProgress();

    }
    else{

        showModal(
            "इस SET के सवाल अभी जोड़े नहीं गए हैं!"
        );

    }

}


/* =========================================================
   TIMER
========================================================= */

function updateTimerDisplay(){
 const m=Math.floor(timeLeft/60),s=timeLeft%60;
 const el=document.getElementById("time-left");if(el)el.innerText=`${m<10?"0"+m:m}:${s<10?"0"+s:s}`;
 const box=document.getElementById("timer-box");if(box)box.classList.toggle("timer-warning",timeLeft<=60);
}
function startOverallTimer(){
 clearInterval(timerInterval);
 if(document.getElementById("quiz-screen").classList.contains("hidden"))return;
 updateTimerDisplay();
 timerInterval=setInterval(()=>{
   if(document.hidden || document.getElementById("quiz-screen").classList.contains("hidden")){
     pauseQuizTimer();return;
   }
   timeLeft=Math.max(0,timeLeft-1);
   updateTimerDisplay();
   if(timeLeft%5===0)saveQuizProgress();
   if(timeLeft<=0){
     clearInterval(timerInterval);timerInterval=null;saveQuizProgress();
     showModal("समय समाप्त! आपका SET स्वतः submit किया जा रहा है।");
     setTimeout(()=>submitQuiz(true),700);
   }
 },1000);
}
function pauseQuizTimer(){
 if(timerInterval){clearInterval(timerInterval);timerInterval=null;}
 if(currentQuestions.length&&!quizFinished)saveQuizProgress();
}
function resumeQuizTimer(){
 if(!quizFinished&&currentQuestions.length&&!document.hidden&&!document.getElementById("quiz-screen").classList.contains("hidden")&&!timerInterval)startOverallTimer();
}
window.addEventListener("pagehide",()=>{if(currentQuestions.length&&!quizFinished)saveQuizProgress();pauseQuizTimer();});
document.addEventListener("visibilitychange",()=>{if(document.hidden)pauseQuizTimer();else resumeQuizTimer();});

/* =========================================================
   LOAD QUESTION
========================================================= */

function loadQuestion(){
 if(!currentQuestions.length)return;
 const q=currentQuestions[currentQIndex],total=currentQuestions.length;
 document.getElementById("q-counter").innerText=`${currentQIndex+1} / ${total}`;
 document.getElementById("q-text").innerHTML=`${currentQIndex+1}. ${q.question}`;
 const container=document.getElementById("options-container");container.innerHTML="";
 q.options.forEach((opt,idx)=>{
   const selected=userAnswers[currentQIndex]===idx;
   const item=document.createElement("div");
   item.className=`option-item ${selected?"selected":""}`;
   item.innerHTML=`<div class="option-letter">${String.fromCharCode(65+idx)}</div><div class="option-content">${opt}</div>`;
   item.addEventListener("click",()=>selectOption(idx));
   container.appendChild(item);
 });
 document.getElementById("btn-prev").style.visibility=currentQIndex===0?"hidden":"visible";
 document.getElementById("btn-next").style.display=currentQIndex===total-1?"none":"block";
 document.getElementById("submit-area").style.display=currentQIndex===total-1?"block":"none";
 updatePalette();updateTimerDisplay();
}

function selectOption(idx){
 userAnswers[currentQIndex]=userAnswers[currentQIndex]===idx?null:idx;
 playOptionClickSound();saveQuizProgress();loadQuestion();
}
function nextQuestion(){
 if(currentQIndex<currentQuestions.length-1){currentQIndex++;loadQuestion();saveQuizProgress();window.scrollTo({top:0,behavior:"smooth"});}
}
function prevQuestion(){
 if(currentQIndex>0){currentQIndex--;loadQuestion();saveQuizProgress();window.scrollTo({top:0,behavior:"smooth"});}
}

/* =========================================================
   QUESTION PALETTE
========================================================= */

function togglePalette(){toggleOptionsPanel();}

function updatePalette(){
 const grid=document.getElementById("question-palette");if(!grid)return;grid.innerHTML="";
 currentQuestions.forEach((q,index)=>{
   const button=document.createElement("button");button.className="palette-btn";button.textContent=index+1;
   if(userAnswers[index]!==null)button.classList.add("answered");
   if(index===currentQIndex)button.classList.add("current");
   button.onclick=()=>{currentQIndex=index;closeOptionsPanel();loadQuestion();saveQuizProgress();};
   grid.appendChild(button);
 });
}
function toggleOptionsPanel(){
 const panel=document.getElementById("options-panel"),scrim=document.getElementById("options-scrim");
 if(!panel||!scrim)return;
 const opening=!panel.classList.contains("open");
 if(opening){history.pushState({...history.state,drawer:true},"");panel.classList.add("open");scrim.classList.add("open");}
 else{closeOptionsPanel();}
 panel.setAttribute("aria-hidden",String(!opening));
}
function closeOptionsPanel(fromPopState=false){
 const panel=document.getElementById("options-panel"),scrim=document.getElementById("options-scrim");
 if(panel?.classList.contains("open")&&!fromPopState&&history.state?.drawer){history.back();return;}
 panel?.classList.remove("open");scrim?.classList.remove("open");panel?.setAttribute("aria-hidden","true");
}

/* =========================================================
   AUTO SAVE
========================================================= */

function createStorageKey(
    subject,
    chapter,
    setKey
){

    return `
        rainbowQuizProgress_
        ${window.verifiedStudentId}_
        ${subject}_
        ${chapter}_
        ${setKey}
    `.replace(/\s+/g,"");

}


function saveQuizProgress(){

    if(
        !quizStorageKey ||
        !currentQuestions.length ||
        quizFinished
    ){

        return;
    }


    const data = {

        studentId:
            window.verifiedStudentId,

        studentName:
            window.verifiedStudentName,

        answers:
            userAnswers,

        currentIndex:
            currentQIndex,

        timeLeft:
            timeLeft,

        savedAt:
            Date.now()

    };


    try{

        localStorage.setItem(
            quizStorageKey,
            JSON.stringify(data)
        );


    }
    catch(error){

        console.warn(
            "Auto-save failed:",
            error
        );

    }

}


function restoreQuizProgress(){

    if(!quizStorageKey){

        return false;
    }


    try{

        const saved =
            localStorage.getItem(
                quizStorageKey
            );


        if(!saved){

            return false;
        }


        const data =
            JSON.parse(saved);


        if(
            data.studentId !==
            window.verifiedStudentId
        ){

            return false;
        }


        if(
            !Array.isArray(
                data.answers
            )
        ){

            return false;
        }


        const age =
            Date.now() -
            (data.savedAt || 0);


        /* 24 HOURS OLD PROGRESS EXPIRE */

        if(
            age >
            24*60*60*1000
        ){

            localStorage.removeItem(
                quizStorageKey
            );

            return false;
        }


        userAnswers =
            new Array(
                currentQuestions.length
            ).fill(null);


        data.answers.forEach(
            function(answer,index){

                if(
                    index <
                    userAnswers.length
                ){

                    userAnswers[index] =
                        answer;

                }

            }
        );


        currentQIndex =
            Math.min(
                Math.max(
                    Number(
                        data.currentIndex
                    ) || 0,
                    0
                ),
                currentQuestions.length-1
            );


        if(
            typeof data.timeLeft ===
            "number" &&
            data.timeLeft > 0
        ){

            timeLeft =
                data.timeLeft;

        }


        showResumeMessage();


        return true;

    }
    catch(error){

        console.warn(
            "Could not restore quiz:",
            error
        );

        return false;

    }

}


/* =========================================================
   RESUME MESSAGE
========================================================= */

function showResumeMessage(){

    setTimeout(
        function(){

            showModal(
                "आपका पिछला Quiz progress restore कर दिया गया है। आप वहीं से जारी रख सकते हैं।"
            );

        },
        300
    );

}


/* =========================================================
   SUBMIT CONFIRMATION
========================================================= */

function openSubmitConfirmation(){

    let unanswered =
        userAnswers.filter(
            function(answer){

                return answer === null;

            }
        ).length;


    let info =
        document.getElementById(
            "submit-confirm-info"
        );


    if(unanswered > 0){

        info.innerHTML = `

            अभी <strong
                style="color:#fbbf24;">
                ${unanswered}
            </strong>
            प्रश्न अनुत्तरित हैं।

            <br>

            क्या आप फिर भी Quiz submit करना चाहते हैं?

        `;

    }
    else{

        info.innerHTML = `

            आपने सभी प्रश्नों के उत्तर दे दिए हैं।

            <br>

            क्या आप अपना Quiz submit करना चाहते हैं?

        `;

    }


    document.getElementById("submit-confirm-modal").classList.remove("hidden");
    history.pushState({...history.state,submitConfirm:true},"");

}


function closeSubmitConfirmation(){
    if(!document.getElementById("submit-confirm-modal")?.classList.contains("hidden") && history.state?.submitConfirm){history.back();return;}
    document.getElementById("submit-confirm-modal")?.classList.add("hidden");
}


function confirmSubmitQuiz(){
    // Do not call history.back() here: it is asynchronous and can race with
    // submitQuiz() adding the result history entry, leaving the quiz screen visible.
    const modal = document.getElementById("submit-confirm-modal");
    if (modal) modal.classList.add("hidden");

    // Convert the current confirmation entry back into the underlying quiz
    // entry before submitQuiz() pushes the result screen.
    if (history.state && history.state.submitConfirm) {
        const nextState = { ...history.state };
        delete nextState.submitConfirm;
        history.replaceState(nextState, "");
    }

    submitQuiz(false);
}


/* =========================================================
   SUBMIT QUIZ
========================================================= */

function submitQuiz(
    automatic=false
){

    if(quizFinished){

        return;
    }


    quizFinished = true;


    clearInterval(timerInterval);
    timerInterval = null;
    document.getElementById("custom-modal")?.classList.add("hidden");
    document.getElementById("submit-confirm-modal")?.classList.add("hidden");
    closeOptionsPanel();

    let score = 0;

    let unanswered = 0;


    currentQuestions.forEach(
        function(q,idx){

            if(
                userAnswers[idx] ===
                null
            ){

                unanswered++;

            }
            else if(
                userAnswers[idx] ===
                q.correct
            ){

                score++;

            }

        }
    );


    let total =
        currentQuestions.length;


    let wrong =
        total -
        score -
        unanswered;


    let percent =
        total > 0
            ? Math.round(
                (score/total)*100
            )
            : 0;


    /* REMOVE SAVED PROGRESS */

    if(quizStorageKey){

        localStorage.removeItem(
            quizStorageKey
        );

    }


    history.pushState(
        {
            screen:"result"
        },
        ""
    );


    showScreen(
        "result-screen"
    );


    document.getElementById("res-name").innerText = window.verifiedStudentName || "";


    document.getElementById("res-id-display").innerText = "";


    document.getElementById(
        "res-score"
    ).innerText =
        `${score} / ${total}`;


    document.getElementById(
        "res-percent"
    ).innerText =
        `${percent}%`;


    document.getElementById(
        "res-correct"
    ).innerText =
        score;


    document.getElementById(
        "res-wrong"
    ).innerText =
        wrong;


    document.getElementById(
        "res-unanswered"
    ).innerText =
        unanswered;


    document.getElementById(
        "result-student-line"
    ).innerText =
        automatic
            ? "⏰ समय समाप्त — Quiz स्वतः submit हुआ"
            : "आपका परिणाम तैयार है";


    let message =
        getResultMessage(
            percent
        );


    document.getElementById("result-message").innerText = message;
    document.getElementById("result-answer-review")?.replaceChildren();
    launchResultConfetti();
    playResultCelebrationSound();


    window.scrollTo({
        top:0,
        behavior:"smooth"
    });

}




function openResultSummary(){
  const modal=document.getElementById("result-summary-modal");
  const review=document.getElementById("result-answer-review");
  if(!modal||!review)return;
  review.innerHTML='<div class="review-heading">उत्तर समीक्षा</div>';
  (currentQuestions||[]).forEach((q,i)=>{
    const chosen=userAnswers[i];
    const item=document.createElement("section");item.className="review-question";
    const title=document.createElement("div");title.className="review-question-title";
    title.textContent=`प्रश्न ${i+1}. ${q.question}`;item.appendChild(title);
    (q.options||[]).forEach((option,j)=>{
      const row=document.createElement("div");
      row.className="review-option"+(j===q.correct?" review-correct":"")+(chosen===j&&chosen!==q.correct?" review-wrong":"");
      row.textContent=`${String.fromCharCode(65+j)}. ${option}`;item.appendChild(row);
    });
    review.appendChild(item);
  });
  modal.classList.remove("hidden");
  history.pushState({...history.state,screen:"result",summary:true},"");
}
function closeResultSummary(){
  const modal=document.getElementById("result-summary-modal");
  if(modal?.classList.contains("hidden"))return;
  if(history.state?.summary){history.back();return;}
  modal?.classList.add("hidden");
}
function returnToQuizHome(){location.reload();}

/* =========================================================
   RESULT MESSAGE
========================================================= */

function getResultMessage(percent){

    if(percent >= 90){

        return "🏆 शानदार प्रदर्शन! आपकी तैयारी बहुत मजबूत है। ऐसे ही शानदार मेहनत जारी रखें।";

    }


    if(percent >= 75){

        return "🌟 बहुत बढ़िया! आपकी तैयारी अच्छी है। थोड़ी और मेहनत आपको और बेहतर परिणाम दिला सकती है।";

    }


    if(percent >= 60){

        return "👍 अच्छा प्रयास! अब जिन topics में गलती हुई है, उन्हें दोबारा revise करें।";

    }


    if(percent >= 40){

        return "📚 प्रयास अच्छा है, लेकिन revision की जरूरत है। नियमित अभ्यास से आपका score काफी बेहतर हो सकता है।";

    }


    return "💪 निराश मत हों। गलत प्रश्नों को दोबारा पढ़ें, concepts मजबूत करें और फिर से प्रयास करें।";

}


/* =========================================================
   BROWSER BACK NAVIGATION
========================================================= */

window.addEventListener("popstate",function(event){
  const state=event.state||{};
  const summary=document.getElementById("result-summary-modal");
  if(summary)summary.classList.add("hidden");
  ["custom-modal","options-modal","id-modal","submit-confirm-modal"].forEach(id=>document.getElementById(id)?.classList.add("hidden"));
  if(document.getElementById("options-panel")?.classList.contains("open"))closeOptionsPanel(true);
  if(state.summary){summary?.classList.remove("hidden");return;}
  if(state.screen==="quiz"){showScreen("quiz-screen");loadQuestion();resumeQuizTimer();return;}
  if(state.screen==="result"){showScreen("result-screen");return;}
  if(state.screen==="sets"){pauseQuizTimer();showScreen("selection-screen");showQuizNav("sets");return;}
  if(state.screen==="chapters"){pauseQuizTimer();showScreen("selection-screen");showQuizNav("chapters");return;}
  pauseQuizTimer();showScreen("selection-screen");renderQuizSubjects();
});

/* =========================================================
   ACCIDENTAL REFRESH / PAGE LEAVE
========================================================= */

window.addEventListener(
    "beforeunload",
    function(){

        if(
            currentQuestions.length &&
            !quizFinished
        ){

            saveQuizProgress();

        }

    }
);


/* =========================================================
   KEYBOARD NAVIGATION
========================================================= */

document.addEventListener(
    "keydown",
    function(event){

        if(
            document
            .getElementById("quiz-screen")
            .classList.contains("hidden")
        ){

            return;
        }


        if(
            event.key === "ArrowRight"
        ){

            nextQuestion();

        }


        if(
            event.key === "ArrowLeft"
        ){

            prevQuestion();

        }

    }
);


/* DPP-matched subtle answer sound and result celebration */
let quizAudioContext=null;
function playOptionClickSound(){
    try{
        const AudioCtx=window.AudioContext||window.webkitAudioContext;
        if(!AudioCtx)return;
        quizAudioContext=quizAudioContext||new AudioCtx();
        if(quizAudioContext.state==="suspended") quizAudioContext.resume();
        const now=quizAudioContext.currentTime;
        const osc=quizAudioContext.createOscillator();
        const gain=quizAudioContext.createGain();
        osc.type="sine"; osc.frequency.setValueAtTime(920,now);
        osc.frequency.exponentialRampToValueAtTime(620,now+0.055);
        gain.gain.setValueAtTime(0.0001,now);
        gain.gain.exponentialRampToValueAtTime(0.34,now+0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001,now+0.095);
        osc.connect(gain); gain.connect(quizAudioContext.destination);
        osc.start(now); osc.stop(now+0.10);
    }catch(e){/* Audio is optional; answering must always work. */}
}
function playResultCelebrationSound(){
    try{
        const AudioCtx=window.AudioContext||window.webkitAudioContext;
        if(!AudioCtx)return;
        quizAudioContext=quizAudioContext||new AudioCtx();
        if(quizAudioContext.state==="suspended") quizAudioContext.resume();
        const now=quizAudioContext.currentTime;
        const notes=[523.25,659.25,783.99,1046.5,783.99,1046.5];
        notes.forEach((frequency,i)=>{
            const osc=quizAudioContext.createOscillator();
            const gain=quizAudioContext.createGain();
            const start=now+i*0.36;
            osc.type="triangle"; osc.frequency.setValueAtTime(frequency,start);
            gain.gain.setValueAtTime(0.0001,start);
            gain.gain.exponentialRampToValueAtTime(0.32,start+0.025);
            gain.gain.exponentialRampToValueAtTime(0.0001,start+0.31);
            osc.connect(gain); gain.connect(quizAudioContext.destination);
            osc.start(start); osc.stop(start+0.33);
        });
    }catch(e){/* Audio is optional; result rendering must always work. */}
}
function launchResultConfetti(){
    const layer=document.getElementById("result-confetti");
    if(!layer)return;
    layer.innerHTML=""; layer.classList.add("active");
    const pieces=["🌸","🎉","✨","🌼","🎊","💐","⭐"];
    for(let i=0;i<30;i++){
        const item=document.createElement("span");
        item.textContent=pieces[i%pieces.length];
        item.style.left=(Math.random()*100)+"%";
        item.style.animationDelay=(Math.random()*0.8)+"s";
        item.style.setProperty("--fall-duration",(2.2+Math.random()*0.9)+"s");
        item.style.fontSize=(18+Math.random()*14)+"px";
        layer.appendChild(item);
    }
    setTimeout(()=>{layer.classList.remove("active");layer.innerHTML="";},3600);
}
function toggleQuizHeaderMenu(){toggleOptionsPanel();}
function showQuizInfo(){showModal("Quiz में उपलब्ध प्रश्नों को हल करें। Timer, Auto Save और Question Palette उपलब्ध हैं।");}
