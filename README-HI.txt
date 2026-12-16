RAINBOW CLASSES — FOUNDATION VERSION 1

1) ZIP extract करने पर index.html, style.css, script.js सीधे root में मिलेंगे।
2) Home screen पर 3x3 के नौ square buttons हैं।
3) Button icons icons/ folder में रखें। ICON_FILES.txt में exact filenames हैं।
4) Logo के लिए icons/logo.png रखें। अभी logo image उपलब्ध नहीं होने पर text banner दिखाई देगा।
5) Subject panel content/catalog.json से subjects और chapters पढ़ता है।
6) हर chapter का resources.json यहाँ है:
   content/<subject-folder>/chapter-1/resources.json
7) अभी हर subject के पहले chapter में एक DPP PDF sample button रखा गया है।
   उसका url खाली और enabled false है। अपना PDF URL डालने पर:
   "url": "https://your-link-here",
   "enabled": true
8) Modules के खाली folders:
   modules/dpp/
   modules/community/
   modules/quiz/
   इनमें बाद में अपना काम करता हुआ index.html और उसकी CSS/JS/assets रखें।
9) DPP, Community और Quiz home buttons इन्हीं module paths पर जाते हैं।
10) MORE, DPP HOMEWORK, TEST, TEST RESULT और YT CLASSES फिलहाल placeholder panels खोलते हैं।
    MORE panel में आगे WhatsApp, YouTube आदि links जोड़े जा सकते हैं।

IMPORTANT:
- GitHub Pages static hosting पर folders अपने-आप list नहीं होते। नया subject/chapter जोड़ने पर catalog.json update करना होगा।
- नया chapter folder बनाकर उसमें resources.json रखें और catalog.json में chapter entry जोड़ें।
- यह foundation template है; असली module code और icons अभी शामिल नहीं हैं।
- Hindi chapter title को अपने Bihar Board textbook edition से मिलाकर जाँच लें।

UPDATE V1.1:
- Header height reduced to 49px; 12th badge removed from inner pages.
- Tapping RAINBOW CLASSES opens a blank white left drawer.
- Subject opens a full in-app page with six subject square tiles.
- Tapping a subject opens a full page of vertically stacked chapter rows.
- Tapping a chapter opens its resource page.
- Inner pages use a fixed matching header with a solid back-arrow button and current page title.
