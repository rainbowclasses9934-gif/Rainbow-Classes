RAINBOW CLASSES — STUDENT VERIFICATION + ADMIN MANAGEMENT

महत्वपूर्ण: इस ZIP में Home app और Cloudflare Worker का source code शामिल है। ZIP अपने-आप आपके Cloudflare खाते में Worker deploy नहीं कर सकता। नीचे दिए Cloudflare चरण पूरे करने के बाद ही Verification/Admin API काम करेंगे।

A. Home App
1) index.html, style.css और script.js को अपने वर्तमान Home project में रखें।
2) icons/, content/ और modules/ जैसे आपके मौजूदा asset/data folders को अपने मूल प्रोजेक्ट से ज्यों का त्यों साथ रखें। इस source ZIP में वे folders उपलब्ध नहीं थे।
3) script.js में API_BASE पहले से आपके दिए Worker URL पर सेट है:
   https://rainbow-classes-api.rainbowclasses9934.workers.dev
4) सभी Home grid buttons पर Student Verification लागू है। सफल ID पर नाम top bar और side drawer में Hi, Name दिखेगा।
5) Side drawer में Student ID verify होगी; Continue के बाद अनुरोधित बटन खुलेगा। Session token localStorage में रहता है और Worker से दोबारा validate होता है।

B. Cloudflare Worker Deploy
1) Cloudflare Dashboard > Workers & Pages > rainbow-classes-api > Edit code खोलें।
2) worker.js का पूरा code Worker editor में paste करके Save and Deploy करें।
3) Settings > Bindings में D1 binding का नाम DB और Database rainbow-classes-db होना चाहिए। आपके screenshot में यह binding पहले से दिख रही है।
4) Settings > Variables and Secrets में ADMIN_ID Secret पहले से मौजूद है; उसकी value अपनी वास्तविक Admin ID होनी चाहिए।
5) उसी जगह JWT_SECRET नाम का नया Secret बनाएँ। कम-से-कम 32 characters का random secret रखें। इसे किसी से साझा न करें।
6) ALLOWED_ORIGIN variable को अपनी Home app की वास्तविक origin पर सेट करें (उदाहरण: https://username.github.io)। Local preview के लिए अस्थायी रूप से * रखा जा सकता है; production में exact origin रखें।
7) Deploy करें। Worker URL खोलने पर JSON में service/status ready दिखना चाहिए, Hello World नहीं।

C. D1 Table
1) D1 > rainbow-classes-db > Console खोलें।
2) schema.sql की पूरी सामग्री Execute करें। यह students table और index बनाएगा।
3) ध्यान दें: CREATE TABLE IF NOT EXISTS मौजूदा table को overwrite नहीं करता। यदि पहले से students नाम की table अलग schema के साथ मौजूद है तो पहले उसका schema जाँचें; बिना backup उसे drop न करें।

D. Admin Panel
1) Home screen के ⋮ > Admin पर जाएँ।
2) ADMIN_ID Secret की value दर्ज करके Login करें।
3) Student Name और Student ID भरकर Add Student करें।
4) नीचे पूरी सूची आएगी। Edit से नाम/ID बदलें; Delete से विद्यार्थी हटाएँ (confirmation आएगा)।
5) Student ID unique है; duplicate ID स्वीकार नहीं होगी।

E. API Routes
POST /api/student/verify
GET  /api/student/session
POST /api/admin/login
GET  /api/admin/students
POST /api/admin/students
PUT  /api/admin/students/:id
DELETE /api/admin/students/:id

F. सुरक्षा और सीमाएँ
- ADMIN_ID और JWT_SECRET केवल Cloudflare Worker Secrets में रखें; इन्हें HTML/JS में न डालें।
- Admin API signed session token माँगती हैं; token लगभग 4 घंटे में expire होता है। Student session token 30 दिन का है, लेकिन हर reload पर Worker/D1 से active ID जाँची जाती है।
- इस संस्करण में Admin ID एक shared secret है; कई admins/roles या password reset workflow नहीं है।
- Worker में अभी advanced rate limiting/Turnstile नहीं जोड़ा गया है। Public deployment से पहले rate limiting जोड़ने की सलाह है।
- Student verification बिना OTP के केवल ID पर आधारित है; ID जानने वाला व्यक्ति उस विद्यार्थी के रूप में verify कर सकता है।
- यह ZIP केवल उपलब्ध home.zip के चार files पर आधारित है। मूल ZIP में icons/, content/catalog.json और modules के source files नहीं थे। उन्हें मूल project से जोड़ें; उन्हें हटाएँ नहीं।
- Google Apps Script / अन्य modules को इस चरण में modify नहीं किया गया है।

G. Test
1) Worker root पर Hello World के बजाय {"ok":true,"service":"Rainbow Classes API","status":"ready"} दिखना चाहिए।
2) Admin Panel से test student जोड़ें।
3) Home app में Student ID verify करें और Continue दबाएँ।
4) गलत ID पर स्पष्ट error आना चाहिए।
5) Admin list से Edit और Delete जाँचें।
