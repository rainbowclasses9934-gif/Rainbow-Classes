RAINBOW CLASSES — DPP PORTAL (UPDATED)
======================================

ZIP के अंदर फाइलें
------------------
1. index.html   — पेज की HTML संरचना
2. style.css    — सभी CSS डिजाइन
3. script.js    — DPP कार्ड, क्विज़, टाइमर, ऑटो-सेव, रिज़ल्ट और Google Sheet लॉजिक
4. questions.js — addDPP() और सभी DPP प्रश्न
5. README-HI.txt — यह निर्देश फाइल

क्या बदला गया
-------------
- Student ID verification और उससे जुड़े ID input/modal को हटाया गया।
- ID से जुड़े personal-message bell/notification को भी हटाया गया, क्योंकि उसका संदेश Student ID के आधार पर चुना जाता था।
- पुराने DPP Setup में विषय/अध्याय/DPP चुनने की manual प्रक्रिया हटाई गई।
- मुख्य पेज पर सभी DPP के full-width horizontal cards दिखाई देते हैं।
- हर कार्ड पर Subject, Chapter, DPP title, प्रश्नों की संख्या और Attempt/Resume स्थिति दिखती है।
- Attempt दबाने पर संबंधित DPP सीधे खुलता है।
- मौजूदा प्रश्न, विकल्प और सही उत्तर माइग्रेट किए गए हैं:
    Chemistry — वैद्युत रसायन — 40 प्रश्न
    Hindi — संपूर्ण क्रांति (मौजूदा chapter mapping) — 150 प्रश्न
- मौजूदा quiz timer, question navigation, submit flow, result calculation,
  answer summary, PDF/scorecard और autosave/resume logic को रखा गया है।
- Google Apps Script का URL और भेजे जाने वाले field names रखे गए हैं।

नया DPP कैसे जोड़ें
-------------------
1. questions.js फाइल खोलें।
2. फाइल के सबसे नीचे जाएँ।
3. मौजूदा addDPP({...}); उदाहरण के बाद अपना नया addDPP({...}); ब्लॉक पेस्ट करें।
4. फाइल सेव करें और पेज/ऐप reload करें। नया कार्ड अपने आप दिखेगा।

उदाहरण:

addDPP({
    id: "physics-electric-charge-dpp-01",
    subject: "Physics",
    chapter: "वैद्युत आवेश तथा क्षेत्र",
    dppTitle: "DPP - 01",
    questions: [
        {
            question: "विद्युत आवेश की SI इकाई क्या है?",
            options: ["वोल्ट", "कूलॉम", "एम्पियर", "ओम"],
            answer: 1
        },
        {
            question: "समान प्रकृति के आवेश एक-दूसरे पर क्या बल लगाते हैं?",
            options: ["आकर्षण", "प्रतिकर्षण", "कोई बल नहीं", "गुरुत्व बल"],
            answer: 1
        }
    ]
});

25 प्रश्नों वाला DPP बनाने के लिए questions: [ ... ] के अंदर इसी तरह 25 question objects रखें।
हर प्रश्न object में:
- question: प्रश्न का पूरा text
- options: विकल्पों की array
- answer: सही विकल्प का index (0 से शुरू)

Answer index का अर्थ:
- answer: 0  = पहला विकल्प
- answer: 1  = दूसरा विकल्प
- answer: 2  = तीसरा विकल्प
- answer: 3  = चौथा विकल्प

महत्वपूर्ण नियम
---------------
- हर DPP का id अलग/unique रखें। दो DPP में एक ही id न रखें।
- subject इनमें से लिखें: Physics, Chemistry, Mathematics, Biology, Hindi, English.
  विषय का हिन्दी नाम भी इस्तेमाल कर सकते हैं।
- chapter में अध्याय का नाम लिखें। chapterCode देना वैकल्पिक है; न देने पर
  सिस्टम अध्याय के नाम से key बनाएगा।
- dppTitle में कार्ड पर दिखने वाला नाम लिखें, जैसे "DPP - 02".
- हर property के बीच comma लगाएँ।
- एक question object के बाद अगला question object जोड़ते समय comma लगाएँ।
- आखिरी question object के बाद comma लगाना जरूरी नहीं है।
- questions array को ] से और पूरा DPP block को }); से बंद करें।
- quotes सामान्यतः double quotes में रखें। टेक्स्ट के अंदर double quote हो तो उसे
  escape करें या single quote इस्तेमाल करें।
- सही उत्तर का index options की सीमा के अंदर होना चाहिए।

Attempt / Resume / Attempted
----------------------------
- DPP बीच में छोड़ने पर उसी डिवाइस के localStorage में progress सेव होती है।
- Resume कार्ड पर सेव किए गए उत्तरों की संख्या दिखाई देती है।
- DPP पूरा करने के बाद पुरानी 5 घंटे की cooldown अवधि रखी गई है। इस दौरान
  कार्ड Attempted दिखेगा और बटन disabled रहेगा; समय पूरा होने पर Attempt उपलब्ध होगा।
- बिना Student ID के अब सभी उपयोगकर्ता उसी डिवाइस पर Guest profile साझा करते हैं।
  इसलिए एक ही डिवाइस पर अलग-अलग विद्यार्थियों की progress अलग-अलग पहचान से
  अलग नहीं होगी। अलग-अलग छात्रों की progress अलग चाहिए तो अलग-अलग browser/app
  storage या भविष्य में कोई वैकल्पिक पहचान व्यवस्था चाहिए।

Google Sheet / Apps Script के बारे में जरूरी सूचना
---------------------------------------------------
- पुराना Google Apps Script URL और payload field names सुरक्षित रखे गए हैं।
- क्योंकि Student ID verification हटा दिया गया है, अब Sheet को name = "Guest"
  और id = "Not Required" भेजा जाता है।
- Apps Script का server-side code इस ZIP में नहीं था। इसलिए यह पुष्टि नहीं की जा सकती
  कि server-side script "Not Required" को स्वीकार करेगा या नहीं। यदि Apps Script में
  वास्तविक ID की अनिवार्य जाँच है, तो वहाँ भी अलग बदलाव करना पड़ेगा।

मौजूदा ZIP में student.js फाइल थी ही नहीं। पुरानी Student ID सूची questions.js में
थी और verification का कोड index.html में था; इन्हीं स्थानों से ID व्यवस्था हटाई गई।

जाँच
----
- JavaScript syntax check: पास
- CSS parse check: पास
- HTML structure parse: पास
- addDPP() के साथ 25 प्रश्नों वाला test DPP जोड़कर जाँच: पास
- पुराने प्रश्न सुरक्षित: 40 Chemistry + 150 Hindi = 190 प्रश्न
- ZIP integrity check अलग से किया गया।
- वास्तविक Android device पर live test नहीं किया गया।
