import { lessons } from './english-content.js';

const byId = id => document.getElementById(id);
const select = byId('day');
const next = byId('next');
const prev = byId('prev');
const speak = byId('listen');
const options = byId('options');
const feedback = byId('feedback');
const speechStatus = byId('speech-status');
const progress = byId('progress');
const storageKey = 'kahub.english-work.v1';
let state = { day: 0, passed: [] };
let storageAvailable = true;
let speech;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
  if (saved) {
    if (Number.isInteger(saved.day) && saved.day >= 0 && saved.day < lessons.length) state.day = saved.day;
    if (Array.isArray(saved.passed)) state.passed = [...new Set(saved.passed.filter(d => Number.isInteger(d) && d >= 0 && d < lessons.length))];
  }
} catch { storageAvailable = false; }

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); storageAvailable = true; }
  catch { storageAvailable = false; }
}
function showProgress() {
  progress.textContent = 'ผ่านแบบฝึกหัด ' + state.passed.length + ' / ' + lessons.length + ' บท' + (storageAvailable ? '' : ' · บันทึกไม่ได้ ความคืบหน้าจะหายเมื่อปิดหน้านี้');
}
function markPassed() {
  if (!state.passed.includes(state.day)) {
    state.passed.push(state.day);
    select.options[state.day].textContent += ' ✓';
    save();
    showProgress();
  }
}
for (const [i, lesson] of lessons.entries()) {
  select.add(new Option((i + 1) + '. ' + lesson[0] + (state.passed.includes(i) ? ' ✓' : ''), String(i)));
}
const canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
function localEnglishVoice() {
  if(!canSpeak)return null;
  try{
    const voices=window.speechSynthesis.getVoices().filter(v=>v.localService===true&&/^en(?:[-_]|$)/i.test(v.lang));
    return voices.find(v=>/^en[-_]US$/i.test(v.lang)) ?? voices[0] ?? null;
  }catch{return null;}
}
function stopSpeech() {
  if (speech && canSpeak) {
    speech.onend = speech.onerror = null;
    window.speechSynthesis.cancel();
    speech = undefined;
  }
}
function show() {
  const [title, phrase, translation, usage, question, correct, alternative] = lessons[state.day];
  select.value = String(state.day);
  byId('lesson').textContent = 'วันที่ ' + (state.day + 1) + ' · ' + title;
  byId('phrase').textContent = phrase;
  byId('translation').textContent = translation;
  byId('usage').textContent = usage;
  byId('question').textContent = question;
  feedback.textContent = state.passed.includes(state.day) ? 'ผ่านบทนี้แล้ว ลองตอบซ้ำได้' : '';
  stopSpeech();
  speechStatus.textContent = canSpeak ? '' : 'เครื่องนี้ไม่รองรับการอ่านออกเสียง ลองอ่านประโยคตามข้อความได้เลย';
  speak.hidden = !canSpeak;
  options.replaceChildren();
  const choices = [[correct, true], [alternative, false]];
  if (state.day % 2) choices.reverse();
  for (const [choice, isCorrect] of choices) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'secondary';
    button.lang = 'en';
    button.textContent = choice;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => {
      for (const other of options.children) other.setAttribute('aria-pressed', String(other === button));
      if (isCorrect) {
        markPassed();
        feedback.textContent = 'ถูกต้องค่ะ · ' + usage;
      } else {
        feedback.textContent = 'ยังไม่ตรงกับสถานการณ์ ลองเทียบกับประโยคตัวอย่างแล้วตอบอีกครั้ง';
      }
    });
    options.append(button);
  }
  prev.disabled = state.day === 0;
  next.disabled = state.day === lessons.length - 1;
  showProgress();
}
function changeDay(day, refocus) {
  if (!Number.isInteger(day) || day < 0 || day >= lessons.length) return;
  state.day = day;
  save();
  show();
  if (refocus) {
    const lesson = byId('lesson');
    lesson.tabIndex = -1;
    lesson.focus();
  }
}
select.addEventListener('change', () => changeDay(Number(select.value), false));
prev.addEventListener('click', () => changeDay(state.day - 1, true));
next.addEventListener('click', () => changeDay(state.day + 1, true));
speak.addEventListener('click', () => {
  const voice=localEnglishVoice();
  if(!voice){speechStatus.textContent='ยังไม่มีเสียงภาษาอังกฤษในเครื่อง อ่านตามข้อความได้โดยไม่ต้องใช้อินเทอร์เน็ต';return;}
  stopSpeech();
  try {
    speech = new SpeechSynthesisUtterance(lessons[state.day][1]);
    speech.voice = voice;
    speech.lang = voice.lang;
    speech.rate = 0.85;
    speech.onend = () => { speech = undefined; speechStatus.textContent = ''; };
    speech.onerror = () => { speech = undefined; speechStatus.textContent = 'เล่นเสียงไม่ได้ ลองอ่านตามประโยคตัวอย่าง'; };
    speechStatus.textContent = 'กำลังอ่านประโยค…';
    window.speechSynthesis.speak(speech);
  } catch { speechStatus.textContent = 'เล่นเสียงไม่ได้ ลองอ่านตามประโยคตัวอย่าง'; }
});
byId('download-lessons').addEventListener('click',()=>{
  const content = lessons.map(([title,phrase,translation,usage,question,correct,alternative],i)=>
    [`วันที่ ${i+1} · ${title}`,phrase,translation,usage,`โจทย์: ${question}`,`ตัวเลือก: ${i%2?alternative+' / '+correct:correct+' / '+alternative}`,`คำตอบ: ${correct}`].join('\n')).join('\n\n');
  const status=byId('download-status');
  try {
    const blob=new Blob(['\ufeff'+content],{type:'text/plain;charset=utf-8'});
    const objectUrl=URL.createObjectURL(blob);const link=document.createElement('a');
    link.href=objectUrl;link.download='Kahub-English-30-Lessons.txt';document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(objectUrl),30000);status.textContent='เตรียมไฟล์บทฝึกให้แล้ว ดูในดาวน์โหลดของเบราว์เซอร์';
  }catch{status.textContent='ดาวน์โหลดไม่สำเร็จ ยังฝึกจากหน้าแอปได้ค่ะ';}
});
window.addEventListener('pagehide', stopSpeech);
show();
