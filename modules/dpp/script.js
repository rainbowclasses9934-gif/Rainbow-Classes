/* =========================================================
   GLOBAL QUIZ VARIABLES
========================================================= */
let currentQuestions = [];
let currentQIndex = 0;
let userAnswers = [];
let timerInterval = null;
let timeLeft = 1800;
let quizStartTime = null;
let reviewQuestions = [];
let bookmarkedQuestions = [];
let quizDeadlineAt = null;
let quizTimerPaused = false;
function getQuizFeatureKey(kind){
    return `rainbow_${kind}_${dppStudentSession?.studentId || "unverified"}_${document.getElementById("subject-select")?.value||""}_${document.getElementById("chapter-select")?.value||""}_${document.getElementById("quiz-select")?.value||""}`;
}
function loadQuizFeatures(){
    try{reviewQuestions=JSON.parse(localStorage.getItem(getQuizFeatureKey("review"))||"[]");}catch(e){reviewQuestions=[];}
    try{bookmarkedQuestions=JSON.parse(localStorage.getItem(getQuizFeatureKey("bookmarks"))||"[]");}catch(e){bookmarkedQuestions=[];}
    if(!Array.isArray(reviewQuestions)) reviewQuestions=[];
    if(!Array.isArray(bookmarkedQuestions)) bookmarkedQuestions=[];
}
function saveQuizFeatures(){
    try{
        localStorage.setItem(getQuizFeatureKey("review"),JSON.stringify(reviewQuestions));
        localStorage.setItem(getQuizFeatureKey("bookmarks"),JSON.stringify(bookmarkedQuestions));
    }catch(e){console.warn("Feature save unavailable",e);}
}
function toggleReview(){
    const i=currentQIndex;
    reviewQuestions=reviewQuestions.includes(i)?reviewQuestions.filter(x=>x!==i):[...reviewQuestions,i];
    saveQuizFeatures();updateQuestionTools();renderQuestionPalette();
}
function toggleBookmark(){
    const i=currentQIndex;
    bookmarkedQuestions=bookmarkedQuestions.includes(i)?bookmarkedQuestions.filter(x=>x!==i):[...bookmarkedQuestions,i];
    saveQuizFeatures();updateQuestionTools();renderQuestionPalette();
}
function updateQuestionTools(){
    const r=document.getElementById("btn-review"),b=document.getElementById("btn-bookmark");
    if(!r||!b)return;
    const marked=reviewQuestions.includes(currentQIndex),saved=bookmarkedQuestions.includes(currentQIndex);
    r.classList.toggle("active",marked);r.textContent=marked?"⚑ Marked for Review":"⚑ Mark for Review";
    b.classList.toggle("saved",saved);b.textContent=saved?"★ Bookmarked":"☆ Bookmark";
}

window.currentQuizFinished = false;
window.currentDPP = null;

/* =========================================================
   RAINBOW CLASSES STUDENT SESSION GATE
   Home Screen and DPP must share the same website origin.
========================================================= */
const STUDENT_SESSION_KEY = "rainbowStudentSession";
const STUDENT_API_BASE = "https://rainbow-classes-api.rainbowclasses9934.workers.dev";
let dppStudentSession = null;
let dppAccessReady = false;
let dppVerificationInFlight = null;

function readDppStudentSession(){
    try{
        const value = JSON.parse(localStorage.getItem(STUDENT_SESSION_KEY) || "null");
        return value && value.token && value.studentId && value.name ? value : null;
    }catch(e){ return null; }
}
function escapeDppHtml(value){
    return String(value ?? "").replace(/[&<>\"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'\"':"&quot;","'":"&#39;"}[ch]));
}
function setDppStudentName(name){
    const safeName = String(name || "").trim();
    const header = document.getElementById("top-bar-name");
    if(header) header.textContent = safeName;
    dppStudentSession = dppStudentSession ? {...dppStudentSession,name:safeName} : dppStudentSession;
}
function showDppVerificationGate(message){
    const gate = document.getElementById("verification-gate");
    if(gate){
        const msg = document.getElementById("verification-gate-message");
        if(msg) msg.textContent = message;
        gate.classList.remove("hidden");
    }
    dppAccessReady = false;
}
function hideDppVerificationGate(){
    const gate = document.getElementById("verification-gate");
    if(gate) gate.classList.add("hidden");
}
function clearDppStudentSession(){
    dppStudentSession = null;
    try{ localStorage.removeItem(STUDENT_SESSION_KEY); }catch(e){}
    setDppStudentName("RAINBOW CLASSES");
}
async function verifyDppStudentSession(forceServerCheck, showGateOnFailure=false){
    if(dppVerificationInFlight) return dppVerificationInFlight;
    dppVerificationInFlight = (async()=>{
        const cached = readDppStudentSession();
        if(!cached){
            clearDppStudentSession();
            if(showGateOnFailure) showDppVerificationGate("इस DPP को खोलने के लिए पहले Rainbow Classes Home Screen पर Student ID Verify करें।");
            return false;
        }
        dppStudentSession = cached;
        setDppStudentName(cached.name);
        if(!navigator.onLine){
            // Home Screen के तय नियम के अनुसार offline होने पर cached verification जारी रहेगा।
            dppAccessReady = true;
            hideDppVerificationGate();
            return true;
        }
        try{
            const response = await fetch(`${STUDENT_API_BASE}/api/student/session`,{
                method:"GET",
                headers:{Authorization:`Bearer ${cached.token}`},
                cache:"no-store"
            });
            if(response.ok){
                const result = await response.json();
                const updated = {...cached,name:result.name || cached.name,studentId:result.studentId || cached.studentId,verifiedAt:Date.now()};
                localStorage.setItem(STUDENT_SESSION_KEY,JSON.stringify(updated));
                dppStudentSession = updated;
                setDppStudentName(updated.name);
                dppAccessReady = true;
                hideDppVerificationGate();
                return true;
            }
            if([401,403,404].includes(response.status)){
                clearDppStudentSession();
                if(showGateOnFailure) showDppVerificationGate("आपका Student Verification अमान्य या निष्क्रिय है। कृपया Home Screen पर दोबारा Verify करें।");
                return false;
            }
            // अस्थायी सर्वर त्रुटि पर Home Screen की तरह पहले से सेव session को जारी रखें।
            dppAccessReady = true;
            hideDppVerificationGate();
            return true;
        }catch(error){
            // नेटवर्क/अस्थायी समस्या में cached verification को जारी रखें।
            dppAccessReady = true;
            hideDppVerificationGate();
            return true;
        }finally{
            dppVerificationInFlight = null;
        }
    })();
    return dppVerificationInFlight;
}
async function ensureDppAccess(){
    // Attempt/Submit पर ही असफलता की स्थिति में Verification Gate दिखाएँ।
    return await verifyDppStudentSession(true,true);
}
function toggleOptionsPanel(){
    const panel=document.getElementById("options-panel");
    const scrim=document.getElementById("options-scrim");
    if(!panel||!scrim)return;
    const opening=!panel.classList.contains("open");
    if(opening) history.pushState({...history.state,dppOptionsPanel:true}, "");
    panel.classList.toggle("open",opening);
    scrim.classList.toggle("open",opening);
    panel.setAttribute("aria-hidden",String(!opening));
}
function closeOptionsPanel(fromHistory=false){
    const panel=document.getElementById("options-panel");
    const scrim=document.getElementById("options-scrim");
    if(panel?.classList.contains("open") && !fromHistory && history.state?.dppOptionsPanel){
        history.back();
        return;
    }
    if(panel){panel.classList.remove("open");panel.setAttribute("aria-hidden","true");}
    if(scrim)scrim.classList.remove("open");
}
function toggleQuestionPalette(){
    const content=document.getElementById("palette-content");
    const button=document.querySelector(".palette-toggle");
    if(!content||!button)return;
    const opening=content.classList.contains("hidden");
    content.classList.toggle("hidden",!opening);
    button.setAttribute("aria-expanded",String(opening));
    button.classList.toggle("expanded",opening);
}

/* HTML buttons declare data-action; all handlers stay in this script file. */
document.addEventListener("click", function(event){
    const control = event.target.closest("[data-action]");
    if(!control) return;
    const handlers = {
        toggleReview, toggleBookmark, prevQuestion, nextQuestion, submitQuiz,
        toggleFullScreen, startFinalSubmit, downloadScoreCard, openSummaryModal,
        goHome, closeModal, closeOptionsModal, downloadQuestionBankPDF,
        closeSummaryModal, toggleOptionsPanel, closeOptionsPanel,
        toggleQuestionPalette
    };
    const handler = handlers[control.getAttribute("data-action")];
    if(typeof handler === "function") handler();
});

/* =========================================================
   AUTO SAVE
========================================================= */
function getAutosaveKey(){
    const student =
        dppStudentSession?.studentId || "unverified";
    const sub =
        document.getElementById("subject-select")?.value || "";
    const ch =
        document.getElementById("chapter-select")?.value || "";
    const dpp =
        document.getElementById("quiz-select")?.value || "";
    return `dpp_autosave_${student}_${sub}_${ch}_${dpp}`;
}
function updateAutosaveStatus(text, color){
    // Auto-save continues silently; no status text is shown during the test.
}
function saveQuizState(){
    if(!currentQuestions.length) return;
    try{
        const data = {
            answers:userAnswers,
            currentIndex:currentQIndex,
            timeLeft:timeLeft,
            savedAt:Date.now()
        };
        localStorage.setItem(
            getAutosaveKey(),
            JSON.stringify(data)
        );
        updateAutosaveStatus(
            "✓ Auto-saved",
            "#059669"
        );
    }catch(e){
        updateAutosaveStatus(
            "Auto-save unavailable",
            "#dc2626"
        );
    }
}
function loadSavedQuizState(){
    try{
        const raw =
            localStorage.getItem(getAutosaveKey());
        if(!raw) return false;
        const data =
            JSON.parse(raw);
        if(
            !data ||
            !Array.isArray(data.answers) ||
            data.answers.length !== currentQuestions.length
        ){
            return false;
        }
        /*
         * केवल 2 घंटे तक पुराने incomplete session
         * को restore करेंगे।
         */
        if(
            data.savedAt &&
            Date.now() - data.savedAt > 2 * 60 * 60 * 1000
        ){
            localStorage.removeItem(getAutosaveKey());
            return false;
        }
        userAnswers = data.answers;
        currentQIndex =
            Math.min(
                Math.max(0,data.currentIndex || 0),
                currentQuestions.length - 1
            );
        // समय केवल सक्रिय टेस्ट के दौरान घटेगा; ऐप बंद रहने का समय नहीं।
        timeLeft = Math.min(1800,Math.max(0,Number(data.timeLeft ?? 1800)));
        quizDeadlineAt = null;
        return true;
    }catch(e){
        return false;
    }
}
function clearQuizAutosave(){
    try{
        localStorage.removeItem(
            getAutosaveKey()
        );
    }catch(e){}
}
/* =========================================================
   INITIAL LOAD
========================================================= */
window.onload = function(){
    history.replaceState({screen:"selection"}, "");
    showScreen("selection-screen");
    const cached = readDppStudentSession();
    if(cached){
        dppStudentSession = cached;
        setDppStudentName(cached.name);
        dppAccessReady = true;
    }else{
        document.getElementById("top-bar-name").innerText = "RAINBOW CLASSES";
    }
    renderDPPList();
    // प्रारंभिक स्क्रीन पर overlay नहीं; verification background में।
    verifyDppStudentSession(true,false).then(()=>renderDPPList());
};
/* =========================================================
   HISTORY / BACK BUTTON
========================================================= */
window.addEventListener("popstate", function(event){
    const openPanel=document.getElementById("options-panel");
    if(openPanel?.classList.contains("open")){ closeOptionsPanel(true); return; }
    const state = event.state;
    if(!state || (state.screen !== "quiz" && state.screen !== "pre-submit")) pauseQuizTimer();
    ["custom-modal","options-modal","summary-modal"].forEach(id=>{
        const el=document.getElementById(id);
        if(el) el.classList.add("hidden");
    });
    if(state && state.modal) document.getElementById("custom-modal").classList.remove("hidden");
    if(state && state.optionsModal) document.getElementById("options-modal").classList.remove("hidden");
    if(state && state.summaryModal) document.getElementById("summary-modal").classList.remove("hidden");
    if(!state || state.screen === "selection"){
        window.currentQuizFinished = false;
        showScreen("selection-screen");
        renderDPPList();
        return;
    }
    if((state.screen === "quiz" || state.screen === "pre-submit") && window.currentQuizFinished){
        resetSetupScreen();
        window.currentQuizFinished = false;
        history.replaceState({screen:"selection"}, "");
        showScreen("selection-screen");
        renderDPPList();
        return;
    }
    if(state.screen === "quiz"){
        showScreen("quiz-screen");
        resumeQuizTimer();
    }else if(state.screen === "pre-submit"){
        showScreen("pre-submit-screen");
    }else if(state.screen === "result"){
        showScreen("result-screen");
    }else{
        showScreen("selection-screen");
        renderDPPList();
    }
});
/* =========================================================
   SCREEN MANAGEMENT
========================================================= */
function showScreen(screenId){
    ["selection-screen","quiz-screen","pre-submit-screen","result-screen"].forEach(id=>{
        document.getElementById(id).classList.add("hidden");
    });
    document.getElementById("top-bar").classList.remove("hidden");
    document.getElementById(screenId).classList.remove("hidden");
    const menuButton=document.getElementById("quiz-options-trigger");
    if(menuButton) menuButton.classList.toggle("hidden",screenId!=="quiz-screen");
    closeOptionsPanel();
}

/* =========================================================
   ID MODAL
========================================================= */





/* =========================================================
   NOTIFICATION
========================================================= */



/* =========================================================
   SUBJECT
========================================================= */


/* =========================================================
   CHAPTER
========================================================= */


/* =========================================================
   DPP SELECT
========================================================= */



function closeOptionsModal(){
    if(
        history.state &&
        history.state.optionsModal
    ){
        history.back();
    }else{
        document
            .getElementById(
                "options-modal"
            )
            .classList.add("hidden");
    }
}
/* =========================================================
   MODAL
========================================================= */
function showModal(msg){
    document.getElementById(
        "modal-text"
    ).innerText = msg;
    document
        .getElementById(
            "custom-modal"
        )
        .classList.remove("hidden");
    history.pushState(
        {
            screen:
                history.state ?
                history.state.screen :
                "selection",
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
    }else{
        document
            .getElementById(
                "custom-modal"
            )
            .classList.add("hidden");
    }
}
/* =========================================================
   FULLSCREEN
========================================================= */
function toggleFullScreen(){
    closeOptionsPanel();
    if(!document.fullscreenElement){
        document.documentElement.requestFullscreen?.().catch(err=>console.log(err.message));
    }else if(document.exitFullscreen){
        document.exitFullscreen().catch(err=>console.log(err.message));
    }
}
document.addEventListener("fullscreenchange",function(){
    const button=document.querySelector(".fullscreen-square");
    if(button){
        const label=button.querySelector("span:last-child");
        if(label) label.textContent=document.fullscreenElement?"Exit Full Screen":"Full Screen";
    }
});
/* =========================================================
   START DPP
========================================================= */

/* =========================================================
   DYNAMIC DPP CARD LIST
========================================================= */
function getDPPStorageKeys(dpp){
    const subjectCode = String(dpp.subjectCode);
    const chapterCode = String(dpp.chapterCode);
    const dppKey = String(dpp.id);
    return {
        autosave:`dpp_autosave_${dppStudentSession?.studentId || "unverified"}_${subjectCode}_${chapterCode}_${dppKey}`,
        cooldown:`dpp_cooldown_${dppStudentSession?.studentId || "unverified"}_${subjectCode}_${chapterCode}_${dppKey}`
    };
}
function getDPPCardState(dpp){
    const keys = getDPPStorageKeys(dpp);
    let saved = null;
    try{ saved = JSON.parse(localStorage.getItem(keys.autosave) || "null"); }catch(e){}
    const hasResume = !!(saved && Array.isArray(saved.answers) &&
        saved.answers.length === dpp.questions.length && saved.savedAt &&
        Date.now() - saved.savedAt <= 2 * 60 * 60 * 1000);
    if(hasResume){
        return {state:"resume",label:`${saved.answers.filter(v=>v !== null).length} / ${dpp.questions.length} प्रश्न हल किए`,button:"Resume",disabled:false};
    }
    const completedAt = Number(localStorage.getItem(keys.cooldown) || 0);
    const remaining = completedAt ? 5 * 60 * 60 * 1000 - (Date.now() - completedAt) : 0;
    if(remaining > 0){
        const hours = Math.floor(remaining / 3600000);
        const minutes = Math.ceil((remaining % 3600000) / 60000);
        return {state:"attempted",label:`Attempted · ${hours ? `${hours} घंटे ` : ""}${minutes} मिनट बाद फिर उपलब्ध`,button:"Attempted",disabled:true};
    }
    return {state:"new",label:`${dpp.questions.length} Questions`,button:"Attempt",disabled:false};
}
function renderDPPList(){
    const container = document.getElementById("dpp-list");
    if(!container) return;
    container.innerHTML = "";
    const dpps = Array.isArray(window.DPP_LIST) ? window.DPP_LIST : [];
    if(!dpps.length){
        const empty = document.createElement("div");
        empty.className = "dpp-empty";
        empty.textContent = "अभी कोई DPP उपलब्ध नहीं है। questions.js में addDPP({...}) जोड़ें।";
        container.appendChild(empty);
        return;
    }
    dpps.forEach(dpp=>{
        const state = getDPPCardState(dpp);
        const card = document.createElement("article");
        card.className = `dpp-card ${state.state}`;
        const info = document.createElement("div");
        info.className = "dpp-card-info";
        const subject = document.createElement("div");
        subject.className = "dpp-subject";
        subject.textContent = dpp.subject;
        const chapter = document.createElement("div");
        chapter.className = "dpp-chapter";
        chapter.textContent = dpp.chapter;
        const title = document.createElement("div");
        title.className = "dpp-title";
        title.textContent = dpp.dppTitle;
        const meta = document.createElement("div");
        meta.className = "dpp-meta";
        meta.textContent = state.label;
        info.append(subject, chapter, title, meta);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "dpp-attempt-btn";
        button.textContent = state.button;
        button.disabled = state.disabled;
        button.addEventListener("click", ()=>startQuiz(dpp.id));
        card.append(info, button);
        container.appendChild(card);
    });
}

async function startQuiz(dppId){
    if(!(await ensureDppAccess())){
        showDppVerificationGate("Student Verification के बिना DPP Attempt शुरू नहीं किया जा सकता।");
        return;
    }
    const dpp = (window.DPP_LIST || []).find(item => item.id === String(dppId));
    if(!dpp || !Array.isArray(dpp.questions) || !dpp.questions.length){
        showModal("इस DPP में अभी प्रश्न उपलब्ध नहीं हैं।");
        return;
    }
    document.getElementById("subject-select").value = String(dpp.subjectCode);
    document.getElementById("subject-text").innerText = dpp.subject;
    document.getElementById("chapter-select").value = String(dpp.chapterCode);
    document.getElementById("chapter-text").innerText = dpp.chapter;
    document.getElementById("quiz-select").value = dpp.id;
    document.getElementById("quiz-text").innerText = dpp.dppTitle;
    window.currentDPP = dpp;
    currentQuestions = dpp.questions.map(q => ({...q, correct:Number(q.answer !== undefined ? q.answer : q.correct)}));
    userAnswers = new Array(currentQuestions.length).fill(null);
    currentQIndex = 0;
    timeLeft = 1800;
    quizDeadlineAt = null;
    quizTimerPaused = false;
    loadQuizFeatures();
    window.currentQuizFinished = false;
    const restored = loadSavedQuizState();
    history.pushState({screen:"quiz"}, "");
    showScreen("quiz-screen");
    if(restored) showModal("आपका पिछला DPP session restore कर दिया गया है। आप वहीं से जारी रख सकते हैं।");
    startOverallTimer();
    loadQuestion();
}
/* =========================================================
   TIMER
========================================================= */
function startOverallTimer(){
    clearInterval(timerInterval);
    quizTimerPaused = document.hidden || !document.getElementById("quiz-screen") || document.getElementById("quiz-screen").classList.contains("hidden");
    updateTimerDisplay();
    document.getElementById("time-warning").style.display = timeLeft <= 600 ? "block" : "none";
    document.getElementById("timer-ui").classList.toggle("timer-warning",timeLeft <= 600);
    if(quizTimerPaused) return;
    if(timeLeft <= 0){
        timeLeft = 0;
        updateTimerDisplay();
        saveQuizState();
        if(!window.currentQuizFinished){
            setTimeout(()=>{ if(!window.currentQuizFinished) submitQuiz(); },0);
        }
        return;
    }
    timerInterval = setInterval(() => {
        if(document.hidden || document.getElementById("quiz-screen").classList.contains("hidden")){
            pauseQuizTimer();
            return;
        }
        timeLeft = Math.max(0,timeLeft-1);
        updateTimerDisplay();
        if(timeLeft === 600){
            document.getElementById("time-warning").style.display = "block";
            document.getElementById("timer-ui").classList.add("timer-warning");
        }
        if(timeLeft % 10 === 0) saveQuizState();
        if(timeLeft <= 0){
            clearInterval(timerInterval);
            timerInterval = null;
            saveQuizState();
            showModal("समय समाप्त! आपका DPP स्वचालित रूप से submit किया जा रहा है।");
            setTimeout(submitQuiz,700);
        }
    },1000);
}
function pauseQuizTimer(){
    if(timerInterval){clearInterval(timerInterval);timerInterval=null;}
    quizTimerPaused = true;
    if(currentQuestions.length && !window.currentQuizFinished) saveQuizState();
}
function resumeQuizTimer(){
    if(window.currentQuizFinished || !currentQuestions.length) return;
    if(document.getElementById("quiz-screen")?.classList.contains("hidden")) return;
    if(!timerInterval) startOverallTimer();
}
window.addEventListener("pagehide",()=>{if(currentQuestions.length && !window.currentQuizFinished) saveQuizState(); pauseQuizTimer();});
window.addEventListener("beforeunload",()=>{if(currentQuestions.length && !window.currentQuizFinished) saveQuizState();});
document.addEventListener("visibilitychange",()=>{
    if(document.hidden) pauseQuizTimer();
    else resumeQuizTimer();
});
window.addEventListener("pageshow",()=>{if(!document.hidden) resumeQuizTimer();});
function updateTimerDisplay(){
    let m =
        Math.floor(
            timeLeft / 60
        );
    let s =
        timeLeft % 60;
    document.getElementById(
        "time-left"
    ).innerText =
        `${m < 10 ? "0"+m : m}:${s < 10 ? "0"+s : s}`;
}
/* =========================================================
   LOAD QUESTION
========================================================= */
function loadQuestion(){
    if(!currentQuestions.length)
        return;
    let q =
        currentQuestions[
            currentQIndex
        ];
    let total =
        currentQuestions.length;
    let answered =
        userAnswers.filter(
            ans => ans !== null
        ).length;
    let unanswered =
        total - answered;
    /*
     * Counter
     */
    document.getElementById(
        "q-counter"
    ).innerText =
        `प्रश्न ${currentQIndex+1} / ${total}`;
/*
     * Question
     */
    document.getElementById(
        "q-text"
    ).innerHTML =
        `${currentQIndex+1}. ${q.question}`;
    /*
     * Options
     */
    let optsContainer =
        document.getElementById(
            "options-container"
        );
    optsContainer.innerHTML = "";
    q.options.forEach(
        (opt,idx) => {
            let selected =
                userAnswers[
                    currentQIndex
                ] === idx;
            optsContainer.innerHTML += `
                <div
                    class="option-item ${selected ? "selected" : ""}"
                    onclick="selectOption(${idx})">
                    <div class="option-letter">
                        ${String.fromCharCode(65+idx)}
                    </div>
                    <div class="option-content">
                        ${opt}
                    </div>
                </div>
            `;
        }
    );
    /*
     * Previous
     */
    document.getElementById(
        "btn-prev"
    ).style.visibility =
        currentQIndex === 0
        ? "hidden"
        : "visible";
    /*
     * Next / Submit
     */
    if(
        currentQIndex ===
        total - 1
    ){
        document.getElementById(
            "btn-next"
        ).style.display =
            "none";
        document.getElementById(
            "btn-submit"
        ).style.display =
            "block";
    }else{
        document.getElementById(
            "btn-next"
        ).style.display =
            "block";
        document.getElementById(
            "btn-submit"
        ).style.display =
            "none";
    }
    /*
     * Palette
     */
    renderQuestionPalette();

}
/* =========================================================
   QUESTION PALETTE
========================================================= */
function renderQuestionPalette(){
    const palette =
        document.getElementById(
            "question-palette"
        );
    palette.innerHTML = "";
    currentQuestions.forEach(
        (q,index) => {
            const btn =
                document.createElement(
                    "button"
                );
            btn.className =
                "palette-btn";
            btn.innerText =
                index + 1;
            if(
                userAnswers[index] !== null
            ){
                btn.classList.add(
                    "answered"
                );
            }
            if(
                index === currentQIndex
            ){
                btn.classList.add(
                    "current"
                );
            }
            btn.onclick = function(){
                currentQIndex = index;
                closeOptionsPanel();
                loadQuestion();
                saveQuizState();
            };
            palette.appendChild(btn);
        }
    );
}
/* =========================================================
   LIGHTWEIGHT SYNTHESIZED UI SOUNDS + RESULT CELEBRATION
========================================================= */
let dppAudioContext=null;
function unlockDppAudio(){
    try{
        const AudioCtx=window.AudioContext||window.webkitAudioContext;
        if(!AudioCtx)return;
        dppAudioContext=dppAudioContext||new AudioCtx();
        if(dppAudioContext.state==="suspended") dppAudioContext.resume();
    }catch(e){}
}
document.addEventListener("pointerdown",unlockDppAudio,{once:true,passive:true});
function playOptionClickSound(){
    try{
        const AudioCtx=window.AudioContext||window.webkitAudioContext;
        if(!AudioCtx)return;
        dppAudioContext=dppAudioContext||new AudioCtx();
        if(dppAudioContext.state==="suspended") dppAudioContext.resume();
        const now=dppAudioContext.currentTime;
        const osc=dppAudioContext.createOscillator();
        const gain=dppAudioContext.createGain();
        osc.type="sine"; osc.frequency.setValueAtTime(920,now);
        osc.frequency.exponentialRampToValueAtTime(620,now+0.055);
        gain.gain.setValueAtTime(0.0001,now);
        gain.gain.exponentialRampToValueAtTime(0.34,now+0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001,now+0.095);
        osc.connect(gain); gain.connect(dppAudioContext.destination);
        osc.start(now); osc.stop(now+0.10);
    }catch(e){/* Audio is optional; answering must always work. */}
}
function playResultCelebrationSound(){
    try{
        const AudioCtx=window.AudioContext||window.webkitAudioContext;
        if(!AudioCtx)return;
        dppAudioContext=dppAudioContext||new AudioCtx();
        if(dppAudioContext.state==="suspended") dppAudioContext.resume();
        const now=dppAudioContext.currentTime;
        const notes=[523.25,659.25,783.99,1046.5,783.99,1046.5];
        notes.forEach((frequency,i)=>{
            const osc=dppAudioContext.createOscillator();
            const gain=dppAudioContext.createGain();
            const start=now+i*0.36;
            osc.type="triangle"; osc.frequency.setValueAtTime(frequency,start);
            gain.gain.setValueAtTime(0.0001,start);
            gain.gain.exponentialRampToValueAtTime(0.32,start+0.025);
            gain.gain.exponentialRampToValueAtTime(0.0001,start+0.31);
            osc.connect(gain); gain.connect(dppAudioContext.destination);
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

/* =========================================================
   SELECT OPTION (tap selected option again to clear it)
========================================================= */
function selectOption(idx){
    const wasSelected=userAnswers[currentQIndex]===idx;
    userAnswers[currentQIndex]=wasSelected?null:idx;
    playOptionClickSound();
    loadQuestion();
    saveQuizState();
}
/* =========================================================
   NAVIGATION
========================================================= */
function nextQuestion(){
    if(
        currentQIndex <
        currentQuestions.length - 1
    ){
        currentQIndex++;
        loadQuestion();
        saveQuizState();
    }
}
function prevQuestion(){
    if(
        currentQIndex > 0
    ){
        currentQIndex--;
        loadQuestion();
        saveQuizState();
    }
}
/* =========================================================
   SUBMIT
========================================================= */
async function submitQuiz(){
    if(!(await ensureDppAccess())){
        pauseQuizTimer();
        showDppVerificationGate("Student Verification के बिना DPP Submit नहीं किया जा सकता।");
        return;
    }
    clearInterval(
        timerInterval
    );
    saveQuizState();
    let studentName =
        dppStudentSession?.name || "";
    let total =
        currentQuestions.length;
    let attempted =
        userAnswers.filter(
            ans => ans !== null
        ).length;
    let timeTakenSec =
        1800 - timeLeft;
    let m =
        Math.floor(
            timeTakenSec / 60
        );
    let s =
        timeTakenSec % 60;
    let timeTakenStr =
        `${m} मिनट ${s} सेकंड`;
    document.getElementById(
        "pre-submit-details"
    ).innerHTML = `
        <div style="margin-bottom:8px;">
            <strong class="pre-sub-label">
                नाम:
            </strong>
            <span class="pre-sub-val">
                ${escapeDppHtml(studentName)}
            </span>
        </div>
        <div style="margin-bottom:8px;">
            <strong class="pre-sub-label">
                इस DPP में कुल प्रश्न:
            </strong>
            <span class="pre-sub-val">
                ${total}
            </span>
        </div>
        <div style="margin-bottom:8px;">
            <strong class="pre-sub-label">
                आपने अटेम्प्ट किये:
            </strong>
            <span class="attempted-count">
                ${attempted}
            </span>
        </div>
        <div style="margin-bottom:8px;">
            <strong class="pre-sub-label">
                अनुत्तरित:
            </strong>
            <span class="pre-sub-val">
                ${total-attempted}
            </span>
        </div>
        <div style="margin-bottom:8px;">
            <strong class="pre-sub-label">
                कुल लिया गया समय:
            </strong>
            <span class="pre-sub-val">
                ${timeTakenStr}
            </span>
        </div>
    `;
    document
        .getElementById(
            "submit-loader"
        )
        .classList.add("hidden");
    document
        .getElementById(
            "btn-final-submit"
        )
        .classList.remove("hidden");
    history.pushState(
        {screen:"pre-submit"},
        ""
    );
    showScreen(
        "pre-submit-screen"
    );
}
/* =========================================================
   FINAL SUBMIT
========================================================= */
async function startFinalSubmit(){
    if(!(await ensureDppAccess())){
        showDppVerificationGate("Student Verification के बिना Result Submit नहीं किया जा सकता।");
        return;
    }
    document
        .getElementById(
            "btn-final-submit"
        )
        .classList.add("hidden");
    document
        .getElementById(
            "submit-loader"
        )
        .classList.remove("hidden");
    let counter = 5;
    document.getElementById(
        "submit-timer-text"
    ).innerText =
        counter;
    let countdown =
        setInterval(() => {
            counter--;
            document.getElementById(
                "submit-timer-text"
            ).innerText =
                counter;
            if(counter <= 0){
                clearInterval(
                    countdown
                );
                finalizeQuizSubmit();
            }
        },1000);
}
/* =========================================================
   FINALIZE
========================================================= */
function finalizeQuizSubmit(){
    if(!dppStudentSession || !dppStudentSession.token){
        showDppVerificationGate("Student Verification उपलब्ध नहीं है। Result सुरक्षित करने से पहले Verify करें।");
        return;
    }
    window.currentQuizFinished =
        true;
    let score = 0;
    currentQuestions.forEach(
        (q,idx) => {
            if(
                userAnswers[idx] ===
                q.correct
            ){
                score++;
            }
        }
    );
    let total =
        currentQuestions.length;
    let correct =
        score;
    let attempted =
        userAnswers.filter(
            ans => ans !== null
        ).length;
    let wrong =
        attempted - correct;
    let unanswered =
        total - attempted;
    let percent =
        total > 0
        ? Math.round(
            (score / total) * 100
          )
        : 0;
    let studentName =
        dppStudentSession?.name || "";
    let studentId =
        dppStudentSession?.studentId || "";
    let subjectCode =
        document.getElementById(
            "subject-select"
        ).value;
    let subjectName =
        document.getElementById(
            "subject-text"
        ).innerText;
    let chapterCode =
        document.getElementById(
            "chapter-select"
        ).value;
    let chapterName =
        document.getElementById(
            "chapter-text"
        ).innerText;
    let dppKey =
        document.getElementById(
            "quiz-select"
        ).value;
    let dppName =
        document.getElementById(
            "quiz-text"
        ).innerText;
    /*
     * Cooldown
     */
    let cooldownKey =
        `dpp_cooldown_${studentId}_${subjectCode}_${chapterCode}_${dppKey}`;
    localStorage.setItem(
        cooldownKey,
        Date.now().toString()
    );
    /*
     * Auto-save clear
     */
    clearQuizAutosave();
    /*
     * Google Sheet
     */
    let sheetData = {
        name:studentName,
        id:"Not Required",
        score:`${score} / ${total}`,
        percentage:percent,
        correct:correct,
        wrong:wrong,
        unanswered:unanswered,
        subjectCode:subjectCode,
        subjectName:subjectName,
        chapterName:chapterName,
        dppName:dppName
    };
    const GOOGLE_SHEET_URL =
        'https://script.google.com/macros/s/AKfycbxZVqprhQ_Y4pdg0xwRixDZUHavrTVDkdbMlprX6hCsqvAboITOaOVHBZYfCZO1O2yySw/exec';
    if(GOOGLE_SHEET_URL){
        fetch(
            GOOGLE_SHEET_URL,
            {
                method:"POST",
                keepalive:true,
                body:JSON.stringify(sheetData)
            }
        ).catch(
            e => console.log(e)
        );
    }
    /*
     * Result screen
     */
    history.replaceState(
        {screen:"result"},
        ""
    );
    showScreen(
        "result-screen"
    );
    launchResultConfetti();
    playResultCelebrationSound();
    /*
     * Result details
     */
    document.getElementById(
        "res-name"
    ).innerHTML =
        `<span class="res-label">Name:</span> ${escapeDppHtml(studentName)}`;
    document.getElementById(
        "res-chapter"
    ).innerHTML =
        `<span class="res-label">Chapter:</span> ${chapterName}`;
    document.getElementById(
        "res-dpp"
    ).innerHTML =
        `<span class="res-label">DPP:</span> ${dppName}`;
    document.getElementById(
        "res-score"
    ).innerText =
        `${score} / ${total}`;
    document.getElementById(
        "res-percent"
    ).innerText =
        `कुल प्राप्तांक: ${percent}%`;
    /*
     * Statistics
     */
    document.getElementById(
        "res-correct"
    ).innerText =
        correct;
    document.getElementById(
        "res-wrong"
    ).innerText =
        wrong;
    document.getElementById(
        "res-unanswered"
    ).innerText =
        unanswered;
    /*
     * Performance message
     */
    let performance = "";
    if(percent >= 90){
        performance =
            "🔥 Outstanding Performance! आपने शानदार प्रदर्शन किया है।";
    }
    else if(percent >= 75){
        performance =
            "🎉 Excellent! आपका प्रदर्शन बहुत अच्छा रहा।";
    }
    else if(percent >= 60){
        performance =
            "👍 Good Job! थोड़ी और practice से आप और बेहतर कर सकते हैं।";
    }
    else if(percent >= 40){
        performance =
            "📚 अच्छा प्रयास! जिन questions में गलती हुई है उन्हें जरूर revise करें।";
    }
    else{
        performance =
            "💪 Keep Practicing! हार मत मानिए, नियमित DPP practice से improvement जरूर होगा।";
    }
    document.getElementById(
        "performance-message"
    ).innerText =
        performance;
    generateSummary();
}
/* =========================================================
   HOME
========================================================= */
function goHome(){
    pauseQuizTimer();
    resetSetupScreen();
    window.currentQuizFinished = false;
    history.pushState({screen:"selection"}, "");
    showScreen("selection-screen");
    renderDPPList();
}
function resetSetupScreen(){
    ["subject-select","chapter-select","quiz-select"].forEach(id=>{
        const el=document.getElementById(id);
        if(el) el.value="";
    });
    ["subject-text","chapter-text","quiz-text"].forEach(id=>{
        const el=document.getElementById(id);
        if(el) el.innerText="";
    });
    window.currentDPP = null;
}
/* =========================================================
   SUMMARY
========================================================= */
function openSummaryModal(){
    document
        .getElementById(
            "summary-modal"
        )
        .classList.remove("hidden");
    history.pushState(
        {
            screen:
                history.state ?
                history.state.screen :
                "result",
            summaryModal:true
        },
        ""
    );
}
function closeSummaryModal(){
    if(
        history.state &&
        history.state.summaryModal
    ){
        history.back();
    }else{
        document
            .getElementById(
                "summary-modal"
            )
            .classList.add("hidden");
    }
}
function generateSummary(){
    let container =
        document.getElementById(
            "summary-content"
        );
    container.innerHTML = "";
    currentQuestions.forEach(
        (q,idx) => {
            let userAnsIdx =
                userAnswers[idx];
            let isAttempted =
                userAnsIdx !== null;
            let isCorrect =
                isAttempted &&
                userAnsIdx === q.correct;
            let mark =
                isCorrect
                ? "✅ सही"
                : isAttempted
                    ? "❌ गलत"
                    : "⚪ अनुत्तरित";
            let markClass =
                isCorrect
                ? "ans-correct"
                : "ans-wrong";
            let userAnsText =
                isAttempted
                ? String.fromCharCode(
                    65+userAnsIdx
                  ) +
                  ") " +
                  q.options[userAnsIdx]
                : "उत्तर नहीं दिया गया";
            let correctAnsText =
                String.fromCharCode(
                    65+q.correct
                ) +
                ") " +
                q.options[q.correct];
            let optionsHtml =
                `<div
                    style="
                        margin:10px 0;
                        font-size:.95rem;
                        line-height:1.6;
                        color:#444;
                    ">`;
            q.options.forEach(
                (opt,oIdx) => {
                    optionsHtml += `
                        <div>
                            ${String.fromCharCode(65+oIdx)})
                            ${opt}
                        </div>
                    `;
                }
            );
            optionsHtml +=
                "</div>";
            let html = `
                <div class="summary-item">
                    <div
                        style="
                            margin-bottom:5px;
                            font-size:1.05rem;
                        ">
                        <strong>
                            प्रश्न ${idx+1}:
                        </strong>
                        ${q.question}
                        <span
                            class="${markClass}">
                            (${mark})
                        </span>
                    </div>
                    ${optionsHtml}
                    <div
                        style="
                            background:rgba(255,255,255,.6);
                            border:1px solid rgba(255,255,255,.8);
                            padding:10px;
                            border-radius:8px;
                            margin-top:10px;
                        ">
                        <div
                            style="
                                font-size:.95rem;
                                margin-bottom:5px;
                            ">
                            <strong
                                style="color:#555;">
                                आपका उत्तर 👉
                            </strong>
                            <span
                                style="
                                    ${
                                        isCorrect
                                        ? "color:#059669;"
                                        : "color:#dc2626;"
                                    }
                                    font-weight:700;
                                ">
                                ${userAnsText}
                            </span>
                        </div>
                        <div
                            style="
                                color:#059669;
                                font-size:.95rem;
                            ">
                            <strong
                                style="color:#555;">
                                असली उत्तर 👉
                            </strong>
                            <span style="font-weight:700;">
                                ${correctAnsText}
                            </span>
                        </div>
                    </div>
                </div>
            `;
            container.innerHTML +=
                html;
        }
    );
}
/* =========================================================
   A4 QUESTION BANK PDF
   Uses the browser's print-to-PDF engine so Hindi text remains sharp.
========================================================= */
function escapePdfText(value){
    return String(value ?? "").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function downloadQuestionBankPDF(){
    if(!Array.isArray(currentQuestions) || !currentQuestions.length){
        alert("इस DPP के प्रश्न उपलब्ध नहीं हैं।"); return;
    }
    let root=document.getElementById("print-question-bank");
    if(!root){root=document.createElement("section");root.id="print-question-bank";document.body.appendChild(root);}
    const subject=window.currentDPP?.subject || "";
    const chapter=window.currentDPP?.chapter || "";
    const dpp=window.currentDPP?.dppTitle || "";
    let html=`<header class="pdf-header"><h1>RAINBOW CLASSES — प्रश्न बैंक</h1><p>${escapePdfText(subject)}${chapter?" · "+escapePdfText(chapter):""}${dpp?" · "+escapePdfText(dpp):""}</p><p>कुल प्रश्न: ${currentQuestions.length} | सही उत्तर सहित अभ्यास प्रति</p></header>`;
    currentQuestions.forEach((q,i)=>{
        const opts=Array.isArray(q.options)?q.options:[];
        const correct=Number(q.correct);
        html+=`<article class="pdf-question"><div class="pdf-qtitle">प्रश्न ${i+1}. ${escapePdfText(q.question)}</div>`;
        opts.forEach((opt,j)=>{html+=`<div class="pdf-option">${String.fromCharCode(65+j)}. ${escapePdfText(opt)}</div>`;});
        const answer=Number.isInteger(correct)&&correct>=0&&correct<opts.length?`${String.fromCharCode(65+correct)}. ${escapePdfText(opts[correct])}`:"उत्तर उपलब्ध नहीं";
        html+=`<div class="pdf-answer">सही उत्तर: ${answer}</div></article>`;
    });
    html+='<div class="pdf-footer">RAINBOW CLASSES · DPP Question Bank</div>';
    root.innerHTML=html;
    const oldTitle=document.title;
    document.title="RAINBOW_CLASSES_Question_Bank";
    window.print();
    setTimeout(()=>{document.title=oldTitle;},1000);
}
window.addEventListener("afterprint",()=>{const root=document.getElementById("print-question-bank");if(root)root.innerHTML="";});

/* =========================================================
   DOWNLOAD SCORE CARD
========================================================= */
function downloadScoreCard(){
    let scoreCardWrapper =
        document.getElementById(
            "download-wrapper"
        );
    let canvasBgColor =
        "#e0c3fc";
    html2canvas(
        scoreCardWrapper,
        {
            scale:3,
            backgroundColor:
                canvasBgColor,
            useCORS:true
        }
    )
    .then(canvas => {
        let studentName =
            dppStudentSession?.name || "Student";
        let link =
            document.createElement("a");
        link.download =
            studentName +
            "_DPP_Result.png";
        link.href =
            canvas.toDataURL(
                "image/png"
            );
        link.click();
    })
    .catch(err => {
        console.error(
            "Error generating score card:",
            err
        );
        alert(
            "स्कोरकार्ड डाउनलोड करने में कोई समस्या आई। कृपया फिर से प्रयास करें।"
        );
    });
}
window.RAINBOW_DPP_BUILD="Advanced-Professional-1.1-TimerPause-A4PDF";
