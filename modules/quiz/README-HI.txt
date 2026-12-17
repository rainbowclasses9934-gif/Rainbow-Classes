RAINBOW CLASSES QUIZ MODULE — UPDATED

INSTALLATION
1. ZIP extract करें।
2. इसके अंदर की index.html, script.js, style.css और questions फोल्डर को अपने मुख्य प्रोजेक्ट के modules/quiz/ फोल्डर में रखें।
3. Subject icons मुख्य प्रोजेक्ट के icons/ फोल्डर में ही रहें: physics.png, chemistry.png, mathematics.png, biology.png, hindi.png, english.png
4. Icon paths ../../icons/<subject>.png से load होते हैं।
5. प्रश्न फाइलें questions/ में रखें। फाइल नाम physics1.js, chemistry1.js आदि रखें। मौजूदा format ही उपयोग करें:
   window.quizDatabase[subjectId]["ch_N"]["set_N"] = [{question, options, correct}, ...]

UPDATED UI
- Subject home: सिर्फ student name; back और three-dot menu hidden.
- Subject screen: back arrow के साथ subject name; student name/menu/badges/headings removed.
- Chapter/Set screen: back arrow के साथ selected chapter name; extra labels removed.
- Active Quiz: DPP-style header, timer, question/option cards, selection highlight, right-side QUIZ SETUP question palette.
- Quiz progress and remaining time auto-save होते हैं। SET से बाहर जाकर उसी SET में लौटने पर saved question, answers और remaining time restore होंगे।
- DPP-style option sound, result celebration sound और falling-flower/confetti effect शामिल हैं।
- Result में केवल student name दिखता है; ID नहीं। Answer review में सही उत्तर हरे और चुना गया गलत उत्तर लाल रंग में दिखता है।

SUBJECT IDs: 1 Physics, 2 Chemistry, 3 Mathematics, 4 Biology, 5 Hindi, 6 English.
CHAPTER DATA: मौजूदा Quiz chapter list सुरक्षित रखी गई है।

IMPORTANT CONTENT NOTE
मूल All-Subject-Quiz-main.zip में केवल hindi1.js प्रश्न बैंक उपलब्ध था। इसलिए इस ZIP में वही मूल प्रश्न बैंक रखा गया है। अन्य विषयों के प्रश्न बैंक इस ZIP में उपलब्ध नहीं हैं; उनके SET तभी दिखेंगे जब उनकी संबंधित questions/*.js फाइलें जोड़ी जाएँ।
