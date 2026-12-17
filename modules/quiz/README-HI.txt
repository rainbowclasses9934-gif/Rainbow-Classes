RAINBOW CLASSES QUIZ MODULE — FINAL DPP-ALIGNED BUILD

INSTALLATION
1. ZIP extract करें।
2. index.html, script.js, style.css और questions फोल्डर को अपने मुख्य प्रोजेक्ट के modules/quiz/ फोल्डर में रखें।
3. Subject icons मुख्य प्रोजेक्ट के icons/ फोल्डर में रखें: physics.png, chemistry.png, mathematics.png, biology.png, hindi.png, english.png
4. Icon paths ../../icons/<subject>.png से load होते हैं।
5. प्रश्न फाइलें questions/ में रखें। फाइल नाम physics1.js, chemistry1.js आदि रखें। मौजूदा format:
   window.quizDatabase[subjectId]["ch_N"]["set_N"] = [{question, options, correct}, ...]

FINAL UI / BEHAVIOR
- Quiz home: बाईं ओर सामान्य bold काले टेक्स्ट में विद्यार्थी का नाम; back और three-dot menu नहीं।
- Subject screen: back arrow के साथ subject name; विद्यार्थी का नाम और menu नहीं।
- Chapter/SET screen: back arrow के साथ chapter name; अतिरिक्त badges/headings/buttons हटाए गए।
- Quiz play: DPP से मिलती header, question card, option card, selection highlight, navigation और result review styling।
- प्रश्न संख्या और plain timer एक ही row में; timer के पीछे कोई badge/background नहीं।
- Three-dot menu केवल active quiz में; right-side drawer में “क्विज़ सेटअप” और पूरा question palette।
- Option पर दूसरी बार tap करने से selection हटती है।
- DPP-जैसे option click sound, result celebration sound और falling flower/confetti animation।
- Result review में सही विकल्प हरे और चुना गया गलत विकल्प लाल background में दिखता है।
- Auto-save बिना status message के चलता है। Set छोड़ते समय progress और remaining time save होते हैं; उसी SET में वापस आने पर restore होते हैं और timer वहीं से चलता है।
- Result में विद्यार्थी का नाम दिखता है; Student ID प्रदर्शित नहीं होती।

IMPORTANT CONTENT NOTE
मूल ZIP में केवल questions/hindi1.js उपलब्ध है। इसमें Hindi Chapter 1 के 4 SET और कुल 100 प्रश्न हैं। अन्य विषयों/अध्यायों के question banks इस ZIP में मौजूद नहीं हैं; उन SETs को उपलब्ध कराने के लिए संबंधित questions/*.js फाइलें जोड़नी होंगी। Chapter lists और बाकी UI सुरक्षित हैं।

VALIDATION
- JavaScript syntax check सफल।
- Hindi question bank structure check सफल: 4 SET, 100 प्रश्न; सभी प्रश्नों में options और valid correct index मौजूद।
- SET discovery regex ठीक किया गया ताकि set_1, set_2 आदि सही पहचाने जाएँ।
- ZIP archive integrity check सफल।
- वास्तविक Android APK/WebView runtime, device audio, navigation और resume behavior को इस environment में end-to-end चलाकर प्रमाणित नहीं किया जा सकता; APK में एक बार परीक्षण आवश्यक है।
