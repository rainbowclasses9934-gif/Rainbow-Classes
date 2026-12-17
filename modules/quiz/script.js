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
  const name=(session && session.name) ? String(session.name).trim() : "RAINBOW CLASSES";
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

    document
        .getElementById("selection-screen")
        .classList.add("hidden");

    document
        .getElementById("quiz-screen")
        .classList.add("hidden");

    document
        .getElementById("result-screen")
        .classList.add("hidden");


    document
        .getElementById(screenId)
        .classList.remove("hidden");

}


/* =========================================================
   SUBJECT / CHAPTER / SET NAVIGATION
========================================================= */
const quizSubjectNames={1:"Physics",2:"Chemistry",3:"Mathematics",4:"Biology",5:"Hindi",6:"English"};
const quizSubjectIcons={1:"physics",2:"chemistry",3:"mathematics",4:"biology",5:"hindi",6:"english"};
function renderQuizSubjects(){
 const grid=document.getElementById("quiz-subject-grid"); if(!grid)return; grid.innerHTML="";
 Object.keys(quizSubjectNames).forEach(id=>{const b=document.createElement("button");b.className="home-tile";b.type="button";const img=document.createElement("img");img.src=`../../icons/${quizSubjectIcons[id]}.png`;img.alt="";img.onerror=()=>{img.hidden=true;};const label=document.createElement("span");label.textContent=quizSubjectNames[id].toUpperCase();b.append(img,label);b.addEventListener("click",()=>openQuizChapters(id));grid.appendChild(b);});
 showQuizNav("subjects");
}
function showQuizNav(which){
 ["quiz-subject-screen","quiz-chapter-screen","quiz-set-screen"].forEach(id=>document.getElementById(id)?.classList.add("hidden"));
 document.getElementById(which==="subjects"?"quiz-subject-screen":which==="chapters"?"quiz-chapter-screen":"quiz-set-screen")?.classList.remove("hidden");
 const title=document.getElementById("top-bar-name"); const s=readQuizStudentSession(); if(title)title.textContent=(s?.name||"RAINBOW CLASSES");
 const sub=document.getElementById("quiz-nav-subtitle"); if(sub)sub.textContent=which==="subjects"?"विषय चुनें":which==="chapters"?quizSubjectNames[document.getElementById("subject-select").value]+" — Chapters":"उपलब्ध Quiz Sets";
 const chapterHeading=document.getElementById("quiz-chapter-heading"); if(chapterHeading)chapterHeading.textContent=quizSubjectNames[document.getElementById("subject-select").value]+" — Chapters";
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
 if(!document.getElementById("quiz-screen").classList.contains("hidden")){showScreen("selection-screen");showQuizNav("sets");return;}
 if(!document.getElementById("quiz-set-screen").classList.contains("hidden")){showQuizNav("chapters");return;}
 if(!document.getElementById("quiz-chapter-screen").classList.contains("hidden")){renderQuizSubjects();return;}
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

        quizFinished = false;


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

function startOverallTimer(){

    clearInterval(
        timerInterval
    );


    timeLeft = 600;


    updateTimerDisplay();


    timerInterval =
        setInterval(
            function(){

                timeLeft--;

                updateTimerDisplay();

                saveQuizProgress();


                if(timeLeft <= 0){

                    clearInterval(
                        timerInterval
                    );


                    showModal(
                        "समय समाप्त! आपका SET स्वतः submit किया जा रहा है।"
                    );


                    setTimeout(
                        function(){

                            submitQuiz(true);

                        },
                        700
                    );

                }

            },
            1000
        );

}


function updateTimerDisplay(){

    let m =
        Math.floor(
            timeLeft/60
        );


    let s =
        timeLeft%60;


    document.getElementById(
        "time-left"
    ).innerText =
        `${m<10?"0"+m:m}:${s<10?"0"+s:s}`;


    const timerBox =
        document.getElementById(
            "timer-box"
        );


    timerBox.classList.remove(
        "warning",
        "danger"
    );


    if(timeLeft <= 60){

        timerBox.classList.add(
            "danger"
        );

    }
    else if(timeLeft <= 180){

        timerBox.classList.add(
            "warning"
        );

    }

}


/* =========================================================
   LOAD QUESTION
========================================================= */

function loadQuestion(){

    if(!currentQuestions.length){

        return;
    }


    let q =
        currentQuestions[
            currentQIndex
        ];


    document.getElementById(
        "q-counter"
    ).innerHTML =
        `प्रश्न ${currentQIndex+1} / ${currentQuestions.length}`;


    let selected =
        userAnswers[
            currentQIndex
        ];


    document.getElementById(
        "question-state"
    ).innerText =
        selected !== null
            ? "✓ उत्तर सेव है"
            : "उत्तर नहीं दिया गया";


    document.getElementById(
        "q-text"
    ).innerHTML =
        `${currentQIndex+1}. ${q.question}`;


    let progress =
        (
            (currentQIndex+1) /
            currentQuestions.length
        ) * 100;


    document.getElementById(
        "progress-bar"
    ).style.width =
        `${progress}%`;


    let optsContainer =
        document.getElementById(
            "options-container"
        );


    optsContainer.innerHTML = "";


    q.options.forEach(
        function(opt,idx){

            let isSelected =
                userAnswers[
                    currentQIndex
                ] === idx
                    ? "selected"
                    : "";


            optsContainer.innerHTML += `

                <div
                    class="option-item ${isSelected}"
                    onclick="
                        selectOption(${idx})
                    ">

                    ${String.fromCharCode(65+idx)})
                    ${opt}

                </div>

            `;

        }
    );


    document.getElementById(
        "btn-prev"
    ).style.visibility =
        currentQIndex === 0
            ? "hidden"
            : "visible";


    if(
        currentQIndex ===
        currentQuestions.length-1
    ){

        document.getElementById(
            "btn-next"
        ).style.display =
            "none";


        document.getElementById(
            "submit-area"
        ).style.display =
            "block";

    }
    else{

        document.getElementById(
            "btn-next"
        ).style.display =
            "block";


        document.getElementById(
            "submit-area"
        ).style.display =
            "none";

    }


    updatePalette();

}


/* =========================================================
   ANSWER
========================================================= */

function selectOption(idx){

    userAnswers[
        currentQIndex
    ] = idx;


    saveQuizProgress();


    loadQuestion();

}


/* =========================================================
   NEXT
========================================================= */

function nextQuestion(){

    if(
        currentQIndex <
        currentQuestions.length-1
    ){

        currentQIndex++;

        loadQuestion();

        saveQuizProgress();

        window.scrollTo({
            top:0,
            behavior:"smooth"
        });

    }

}


/* =========================================================
   PREVIOUS
========================================================= */

function prevQuestion(){

    if(currentQIndex > 0){

        currentQIndex--;

        loadQuestion();

        saveQuizProgress();

        window.scrollTo({
            top:0,
            behavior:"smooth"
        });

    }

}


/* =========================================================
   QUESTION PALETTE
========================================================= */

function togglePalette(){

    paletteOpen =
        !paletteOpen;


    const panel =
        document.getElementById(
            "palette-panel"
        );


    const toggle =
        document.getElementById(
            "palette-toggle"
        );


    if(paletteOpen){

        panel.classList.remove(
            "hidden"
        );

        toggle.classList.add(
            "open"
        );

    }
    else{

        panel.classList.add(
            "hidden"
        );

        toggle.classList.remove(
            "open"
        );

    }

}


function updatePalette(){

    const grid =
        document.getElementById(
            "question-grid"
        );


    grid.innerHTML = "";


    let answered = 0;


    currentQuestions.forEach(
        function(q,index){

            let button =
                document.createElement(
                    "button"
                );


            button.className =
                "palette-btn";


            button.innerText =
                index+1;


            if(
                userAnswers[index] !==
                null
            ){

                answered++;

                button.classList.add(
                    "answered"
                );

            }
            else{

                button.classList.add(
                    "unanswered"
                );

            }


            if(
                index ===
                currentQIndex
            ){

                button.classList.add(
                    "current"
                );

            }


            button.onclick =
                function(){

                    jumpToQuestion(
                        index
                    );

                };


            grid.appendChild(
                button
            );

        }
    );


    document.getElementById(
        "answered-count"
    ).innerText =
        `${answered}/${currentQuestions.length}`;

}


function jumpToQuestion(index){

    currentQIndex =
        index;


    loadQuestion();

    saveQuizProgress();


    window.scrollTo({
        top:0,
        behavior:"smooth"
    });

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


        updateSaveStatus(
            false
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


function updateSaveStatus(
    saving
){

    const status =
        document.getElementById(
            "save-status"
        );


    const saveTime =
        document.getElementById(
            "save-time"
        );


    if(saving){

        status.classList.add(
            "saving"
        );


        status.innerHTML = `

            <i class="save-dot"></i>

            Saving...

        `;

    }
    else{

        status.classList.remove(
            "saving"
        );


        status.innerHTML = `

            <i class="save-dot"></i>

            Auto-saved

        `;


        const now =
            new Date();


        saveTime.innerText =
            now.toLocaleTimeString(
                "hi-IN",
                {
                    hour:"2-digit",
                    minute:"2-digit"
                }
            );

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


    document
        .getElementById(
            "submit-confirm-modal"
        )
        .classList.remove(
            "hidden"
        );

}


function closeSubmitConfirmation(){

    document
        .getElementById(
            "submit-confirm-modal"
        )
        .classList.add(
            "hidden"
        );

}


function confirmSubmitQuiz(){

    closeSubmitConfirmation();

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


    clearInterval(
        timerInterval
    );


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


    history.replaceState(
        {
            screen:"result"
        },
        ""
    );


    showScreen(
        "result-screen"
    );


    document.getElementById(
        "res-name"
    ).innerText =
        `विद्यार्थी: ${window.verifiedStudentName}`;


    document.getElementById(
        "res-id-display"
    ).innerText =
        `ID: ${window.verifiedStudentId}`;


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
            : "आपका परिणाम सफलतापूर्वक तैयार है";


    let message =
        getResultMessage(
            percent
        );


    document.getElementById(
        "result-message"
    ).innerText =
        message;


    window.scrollTo({
        top:0,
        behavior:"smooth"
    });

}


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

window.addEventListener(
    "popstate",
    function(event){

        const state =
            event.state;


        document
            .getElementById(
                "custom-modal"
            )
            .classList.add(
                "hidden"
            );


        document
            .getElementById(
                "options-modal"
            )
            .classList.add(
                "hidden"
            );


        document
            .getElementById(
                "id-modal"
            )
            .classList.add(
                "hidden"
            );


        document
            .getElementById(
                "submit-confirm-modal"
            )
            .classList.add(
                "hidden"
            );


        if(!state){

            showScreen(
                "selection-screen"
            );

            clearInterval(
                timerInterval
            );

            return;
        }


        if(state.modal){

            document
                .getElementById(
                    "custom-modal"
                )
                .classList.remove(
                    "hidden"
                );

        }


        if(state.optionsModal){

            document
                .getElementById(
                    "options-modal"
                )
                .classList.remove(
                    "hidden"
                );

        }


        if(state.screen === "selection"){

            showScreen(
                "selection-screen"
            );

            clearInterval(
                timerInterval
            );

        }
        else if(state.screen === "quiz"){

            showScreen(
                "quiz-screen"
            );

            loadQuestion();

        }
        else if(state.screen === "result"){

            showScreen(
                "result-screen"
            );

        }

    }
);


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


function toggleQuizHeaderMenu(){document.getElementById("quiz-header-menu")?.classList.toggle("hidden");}
function closeQuizHeaderMenu(){document.getElementById("quiz-header-menu")?.classList.add("hidden");}
function showQuizInfo(){showModal("Quiz में उपलब्ध प्रश्नों को हल करें। Timer, Auto Save और Question Palette उपलब्ध हैं।");}
window.addEventListener("popstate",()=>{if(!document.getElementById("quiz-screen").classList.contains("hidden"))return; if(!document.getElementById("quiz-set-screen").classList.contains("hidden"))showQuizNav("chapters");else if(!document.getElementById("quiz-chapter-screen").classList.contains("hidden"))renderQuizSubjects();});
