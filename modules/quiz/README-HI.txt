RAINBOW CLASSES — QUIZ MODULE

1) ZIP KAHAN EXTRACT / UPLOAD KARNA HAI
- Apne main project ke andar modules/quiz/ folder kholiye.
- Is ZIP ke index.html, script.js aur style.css ko seedhe modules/quiz/ ke andar rakhiye.
- questions naam ka folder bhi modules/quiz/ ke andar rakhiye.
- Main files ko kisi extra nested folder (jaise modules/quiz/All-Subject-Quiz-main/) ke andar mat rakhiye.

2) SUBJECT ICON PATH
Quiz icons ko main project ke icons folder se load karta hai:
../../icons/physics.png
../../icons/chemistry.png
../../icons/mathematics.png
../../icons/biology.png
../../icons/hindi.png
../../icons/english.png
File names aur spelling bilkul isi tarah honi chahiye.

3) STUDENT NAME
Quiz ab apna alag Student ID database ya verification screen use nahi karta. Yeh Home Screen ke localStorage session rainbowStudentSession se studentId aur name leta hai. Quiz ko Home Screen ke QUIZ button se open karein, aur pehle Home par Student ID verify honi chahiye.

4) QUESTION FILES KAHAN RAKHNI HAIN
Saari question JavaScript files modules/quiz/questions/ ke andar rakhein. File naming:
physics1.js, physics2.js, physics3.js
chemistry1.js, chemistry2.js, chemistry3.js
mathematics1.js, mathematics2.js, mathematics3.js
biology1.js, biology2.js, biology3.js
hindi1.js, hindi2.js, hindi3.js
english1.js, english2.js, english3.js

Har file paanch chapters ke liye hoti hai:
- *1.js = Chapter 1 se 5
- *2.js = Chapter 6 se 10
- *3.js = Chapter 11 se 15 (jis subject mein itne chapters hain)
Quiz subject number: 1 Physics, 2 Chemistry, 3 Mathematics, 4 Biology, 5 Hindi, 6 English.

5) EK CHAPTER MEIN NAYA SET KAISE JODEIN
Misaal: Physics Chapter 1 ka pehla set physics1.js mein is format se hota hai:

window.quizDatabase = window.quizDatabase || {};
window.quizDatabase[1] = window.quizDatabase[1] || {};
window.quizDatabase[1]["ch_1"] = window.quizDatabase[1]["ch_1"] || {};
window.quizDatabase[1]["ch_1"]["set_1"] = [
  {
    question: "Yahan question likhein",
    options: ["Option A", "Option B", "Option C", "Option D"],
    correct: 0
  }
];

- Agla set jodne ke liye set_1 ki jagah set_2, phir set_3 likhein.
- Chapter 2 ke liye ch_1 ki jagah ch_2; isi tarah ch_3, ch_4...
- correct mein sahi option ka zero-based number dein: pehla = 0, doosra = 1, teesra = 2, chautha = 3.
- Ek hi chapter ke alag sets ko isi chapter object mein set_1, set_2, set_3... ke roop mein rakhein.
- File ko exact naam se questions folder mein save karein. Uske baad Quiz mein subject > chapter > set select karne par set ka button khud ban jayega. Set par tap karne ke baad Start Quiz dabayein.

6) AAPKE UPLOADED QUESTION BANK KI HAALAT
Original ZIP mein studentid.js aur hindi1.js hi mile. studentid.js ko remove kiya gaya hai kyunki identity Home Screen session se aati hai. hindi1.js ko bina question/answer content badle questions/ folder mein rakha gaya hai. Is file mein Hindi Chapter 1 ke 4 sets maujood hain. Hindi ke Chapter 2-5 ke liye isi hindi1.js mein ch_2 se ch_5 add karne honge. Baaki subjects aur Hindi Chapter 6 onward ke question-bank files aapke upload mein nahi the, isliye unke questions fabricate nahi kiye gaye. Jab tak unki files/sets nahi jodenge, un chapters ke liye set available nahi dikhega.
