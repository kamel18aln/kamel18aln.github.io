const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const small = matchMedia('(max-width: 860px)');

/* ---------- Kamel walks to the free side of whichever section you are in ---------- */
const actor = $('#actor'), poseImg = $('.body img', actor), walk = $('.walk', actor), line = $('.bubble p', actor);
const sheets = $$('.sheet');
['stand', 'explain', 'laptop', 'thumb'].forEach(p => { new Image().src = `img/${p}.webp`; });
const strips = { R: 'img/walkR.webp', L: 'img/walkL.webp' };
Object.values(strips).forEach(s => { new Image().src = s; });

let x = null, active = null, raf = 0, resetTimer = 0;

function layout() {
  const vw = document.documentElement.clientWidth, vh = innerHeight;
  if (small.matches) {
    const tablet = matchMedia('(min-width:700px) and (min-height:700px)').matches, edge = tablet ? 68 : 36;
    actor.style.setProperty('--h', tablet ? '138px' : '96px');
    return { left: edge, right: vw - edge };
  }
  const lane = Math.min(400, Math.max(250, vw * .27));
  actor.style.setProperty('--h', Math.round(Math.min(vh * .6, lane * 1.5, 600)) + 'px');
  const edge = Math.max(0, (vw - 1440) / 2);
  return { left: edge + lane * .48, right: vw - edge - lane * .48 };
}
const put = v => { x = v; actor.style.transform = `translate3d(${v}px,0,0)`; };

function strike(pose, text) {
  poseImg.src = `img/${pose}.webp`;
  line.textContent = text;
  actor.classList.remove('hush');
}
function go(sheet, instant) {
  const side = sheet.dataset.side, target = layout()[side];
  cancelAnimationFrame(raf); clearTimeout(resetTimer);
  const arrive = () => {
    put(target);
    actor.classList.remove('walking');
    actor.classList.toggle('flip', side === 'right');
    strike(sheet.dataset.pose, sheet.dataset.say);
  };
  if (instant || calm.matches || Math.abs(target - x) < 4) return arrive();
  const from = x, dist = target - from, ms = Math.min(1500, Math.max(500, Math.abs(dist) * 1.5)), t0 = performance.now();
  walk.style.backgroundImage = `url(${strips[dist > 0 ? 'R' : 'L']})`;
  actor.classList.add('walking');
  const step = now => {
    const t = Math.min(1, (now - t0) / ms);
    const frame = Math.floor((now - t0) / 135) % 4;
    walk.style.backgroundPosition = `${frame * 100 / 3}% 0`;
    put(from + dist * t);
    if (t < 1) raf = requestAnimationFrame(step); else arrive();
  };
  raf = requestAnimationFrame(step);
}
/* A quick reaction, then back to the section's own line. */
function react(pose, text, hold = 6000) {
  if (actor.classList.contains('walking')) return;
  clearTimeout(resetTimer);
  strike(pose, text);
  resetTimer = setTimeout(() => active && strike(active.dataset.pose, active.dataset.say), hold);
}
function track() {
  const mid = innerHeight * .5;
  const now = sheets.find(s => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; }) || active || sheets[0];
  // Long sections have several topics: Kamel's line follows the one you are reading.
  const topics = $$('[data-line]', now);
  if (topics.length) {
    now.dataset.first ??= now.dataset.say;
    const here = topics.filter(t => t.getBoundingClientRect().top < innerHeight * .62).pop();
    const say = here ? here.dataset.line : now.dataset.first;
    if (say !== now.dataset.say) {
      now.dataset.say = say;
      if (now === active && !actor.classList.contains('walking')) { clearTimeout(resetTimer); strike(now.dataset.pose, say); }
    }
  }
  if (now === active) return;
  active = now;
  document.documentElement.style.setProperty('--paper', getComputedStyle(now).backgroundColor);
  const id = now.id === 'story' ? 'shiftly' : now.id;
  $$('.bar nav a').forEach(a => a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  go(now);
}
actor.classList.add('hush');
layout();
put(document.documentElement.clientWidth + 200);
track();
addEventListener('scroll', track, { passive: true });
addEventListener('resize', () => active && go(active, true));

/* ---------- Opening quiz ---------- */
const replies = {
  A: ['True! But there is more to it.', 'True, but keep going!'],
  B: ['True! But that is not everything.', 'Yep, I made that. Keep going!'],
  C: ['True! One more option covers it better.', 'I did! Look at the last one though.'],
  D: ['Correct. Full marks!', 'Full marks! Now scroll down.'],
};
$('#quiz').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const a = b.dataset.a;
  $$('#quiz button').forEach(o => o.classList.toggle('picked', o === b && a !== 'D'));
  $('#quiz [data-a=D]').classList.toggle('right', a === 'D');
  $('.quiz-out').textContent = replies[a][0];
  react(a === 'D' ? 'thumb' : 'explain', replies[a][1]);
});

/* ---------- Shiftly in miniature. Questions come from Shiftly's own sample file ---------- */
const bank = [
  ['How many sides does a hexagon have?', ['5', '6', '7', '8'], 1],
  ['What is 9 × 7?', ['56', '63', '72', '81'], 1],
  ['What is the largest ocean on Earth?', ['Atlantic', 'Indian', 'Pacific', 'Arctic'], 2],
  ['Water freezes at what temperature?', ['0 °C', '10 °C', '32 °C', '100 °C'], 0],
];
const L = 'ABCD', papers = $('#papers');
const mix = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const plain = () => bank.map((_, q) => ({ q, ch: [0, 1, 2, 3] }));
const keyOf = m => m.map(o => L[o.ch.indexOf(bank[o.q][2])]);

papers.innerHTML = [0, 1, 2].map(p => `<article class="paper" aria-label="Model ${L[p]}"><h3>Model ${L[p]}</h3><ol>${bank.map(([t, c, ok], q) =>
  `<li data-q="${q}"><button type="button" class="q" aria-pressed="false"><b><span class="n"></span>${t}</b><span class="ch">${c.map((v, i) => `<span data-c="${i}"${i === ok ? ' class="ok"' : ''}><span class="l"></span>${v}</span>`).join('')}</span></button></li>`).join('')}</ol><p class="key"></p></article>`).join('');

function lay(models, animate) {
  const moving = $$('li,[data-c]', papers);
  const before = new Map(moving.map(n => [n, [n.offsetLeft, n.offsetTop]]));
  $$('.paper', papers).forEach((paper, p) => {
    const ol = $('ol', paper);
    models[p].forEach((o, i) => {
      const li = $(`li[data-q="${o.q}"]`, ol); ol.append(li);
      $('.n', li).textContent = `${i + 1}. `;
      const box = $('.ch', li);
      o.ch.forEach((c, k) => { const s = $(`[data-c="${c}"]`, box); $('.l', s).textContent = `${L[k]}) `; box.append(s); });
    });
    $('.key', paper).textContent = 'Key: ' + keyOf(models[p]).map((k, i) => `${i + 1}${k}`).join('  ');
  });
  if (!animate || calm.matches) return;
  // Offsets are relative to the paper, so subtract the parent question's own move for choices.
  const after = new Map(moving.map(n => [n, [n.offsetLeft, n.offsetTop]]));
  const d = n => { const a = before.get(n), b = after.get(n); return [a[0] - b[0], a[1] - b[1]]; };
  moving.forEach(n => {
    let [dx, dy] = d(n);
    if (n.dataset.c !== undefined) { const [px, py] = d(n.closest('li')); dx -= px; dy -= py; }
    if (dx || dy) n.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.16,1,.3,1)' });
  });
}
function follow(q) { $$('li', papers).forEach(li => $('.q', li).setAttribute('aria-pressed', li.dataset.q === String(q))); }

lay([plain(), plain(), plain()]);
follow(0);
papers.addEventListener('click', e => {
  const li = e.target.closest('li'); if (!li) return;
  follow(li.dataset.q);
  const spots = $$('.paper', papers).map((p, i) => `${$$('li', p).findIndex(n => n.dataset.q === li.dataset.q) + 1} on Model ${L[i]}`);
  $('#demo-status').textContent = `This question is number ${spots[0]}, ${spots[1]} and ${spots[2]}.`;
});
$('#shuffle').addEventListener('click', e => {
  let m, seen;
  do {
    m = [0, 1, 2].map(() => mix(bank.map((_, q) => ({ q, ch: mix([0, 1, 2, 3]) }))));
    seen = new Set(m.map(o => o.map(k => k.q).join('')));
  } while (seen.size < 3 || new Set(m.map(o => keyOf(o).join(''))).size < 3 || new Set(m.map(o => o.findIndex(k => k.q === 0))).size < 3);
  lay(m, true);
  e.target.textContent = 'Shuffle again';
  $('#demo-status').textContent = 'Same questions, three different papers. Tap one to follow it.';
  $('#shiftly').dataset.say = 'Tap a question. It moves on every paper!';
  react('thumb', 'Done! No shuffling by hand.');
});
$('#showkey').addEventListener('change', e => papers.classList.toggle('showkeys', e.target.checked));

/* ---------- Tour of the real app ---------- */
const tour = [
  { s: [['app-editor', "Shiftly's question editor: a question with a photo of a plant cell, four choices, and the correct one selected"]], t: 'Write questions with photos and answers', i: ['Multiple choice or written, in the same place', 'Add a photo or paste a screenshot', 'Click the circle next to the right answer, and Shiftly remembers it'] },
  { s: [['app-place', 'A window for placing a photo under, next to or after a question, with a live preview']], t: 'Put the photo exactly where you want it', i: ['Under the question, next to it, or after the answers', 'Drag it, or change its size with the slider', 'The position is the same on every version'] },
  { s: [['app-questions', "Shiftly's main window with easy, medium and hard question files"]], t: 'Pick what goes in the exam', i: ['Keep files such as easy, medium and hard', 'Choose how many to take from each and what they are worth', 'The total adds up by itself, and it warns you if an answer is missing'] },
  { s: [['app-paper', 'Exam paper settings: title, subject, time, instructions and shuffling options']], t: 'Set up the paper and the shuffling', i: ['Make up to 8 versions, Model A to Model H', 'Shuffle the questions, the answers, or both', '“All of the above” always stays last'] },
  { s: [['app-preview', 'Preview of a finished exam paper, Model A, with a photo question at the top']], t: 'Check every version before saving', i: ['Switch between Model A, B and C', 'Not happy? Reshuffle or pull new questions', 'Save the exam, an answered copy and the answer key in Word or PDF'] },
  { s: [['app-report', 'Class report with made-up results: average, median, grade spread and how many students got each question right']], t: 'See how the class did', i: ['Average, median, highest and lowest grade after an online exam', 'Which questions were hard, and the wrong answer most students chose', 'Export it all to Excel (these results are made up for the photo)'] },
  { s: [['phone-exam', 'A student answering a quiz question on a phone'], ['phone-result', 'A quiz result screen showing right and wrong answers']], t: 'Students can take it on their phone', i: ['Answers are saved on the phone as they go', 'A timer, and it submits itself when time is up', 'They see their multiple-choice grade when they submit'] },
];
const caption = i => { $('#tour-cap').innerHTML = `<h4>${tour[i].t}</h4><ul>${tour[i].i.map(l => `<li>${l}</li>`).join('')}</ul>`; };
const tabs = $$('.tour-tabs button');
function show(i) {
  tabs.forEach((t, k) => { t.setAttribute('aria-selected', k === i); t.tabIndex = k === i ? 0 : -1; });
  if (small.matches) tabs[i].scrollIntoView({ block: 'nearest', inline: 'center' });
  $('#tour-panel').setAttribute('aria-labelledby', 't' + i);
  const shots = $('#shots');
  shots.classList.toggle('phones', tour[i].s.length > 1);
  shots.innerHTML = tour[i].s.map(([f, alt]) => `<img src="img/${f}.webp" alt="${alt}">`).join('');
  caption(i);
}
caption(0);
tabs.forEach((t, i) => {
  t.addEventListener('click', () => show(i));
  t.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    e.preventDefault(); const n = (i + d + tabs.length) % tabs.length; show(n); tabs[n].focus();
  });
});

/* ---------- Photo demo: the photo stays with its question and answers ---------- */
const photos = [
  { img: 'cell', alt: 'Plant cell with one part marked X', t: 'The diagram shows a plant cell. What is the part marked X?', a: ['Cell wall', 'Nucleus', 'Vacuole', 'Chloroplast'], ok: 1 },
  { img: 'triangle', alt: 'Right triangle with short sides 3 and 4', t: 'What is the length of the side marked with a question mark?', a: ['5', '6', '7', '12'], ok: 0 },
  { img: 'circuit', alt: 'Circuit with a 12 volt battery and two 3 ohm resistors', t: 'Both resistors are 3 Ω. What current flows from the battery?', a: ['1 A', '2 A', '4 A', '6 A'], ok: 1 },
];
let photo = 0, order = [0, 1, 2, 3];
function drawPhoto() {
  const p = photos[photo], im = $('.sq-i');
  $('.sq-t').textContent = '1. ' + p.t;
  if (!im.src.includes(p.img)) im.src = `img/q-${p.img}.webp`;
  im.alt = p.alt;
  $('.sq-a').innerHTML = order.map((c, k) => `<li${c === p.ok ? ' class="right"' : ''}>${L[k]}) ${p.a[c]}${c === p.ok ? ' <em>correct answer</em>' : ''}</li>`).join('');
}
$('#thumbs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  photo = +b.dataset.p; order = [0, 1, 2, 3];
  $$('#thumbs button').forEach(t => t.setAttribute('aria-pressed', t === b));
  drawPhoto();
});
$('#places').addEventListener('change', e => { $('#sheetq').className = 'sheet-q ' + e.target.value; });
$('#mixone').addEventListener('click', () => {
  const old = order.join(''), at = order.indexOf(photos[photo].ok);
  do order = mix([0, 1, 2, 3]); while (order.join('') === old || order.indexOf(photos[photo].ok) === at);
  drawPhoto();
  react('thumb', 'The right answer moved. Shiftly still knows it!');
});
drawPhoto();

/* ---------- Email assistant practice run ---------- */
const mails = [
  { from: 'Study group', sub: 'Still on for Thursday?', body: 'Hi! Are we still meeting Thursday at 4 in the library?', draft: 'Hi! Yes, Thursday at 4 in the library works. See you there.' },
  { from: 'New customer', sub: 'How much would it cost?', body: 'Hello, how much would this cost for 30 people, and can you do it by Monday?', draft: 'Hello, thanks for asking! It should be about $300, and Monday is no problem.', why: 'Not sure: the price and the deadline are guesses' },
  { from: 'Workshop guest', sub: 'Thank you!', body: 'Thanks for the session today. Could you send me the notes?', draft: 'Thank you for coming! I will send you the notes later today.' },
];
const inbox = $('#inbox'), msg = $('#msg'), flow = $$('#flow li');
let typing = 0, open = 0;
const stage = n => flow.forEach((li, i) => { li.className = i < n ? 'done' : i === n ? (n === 4 ? 'done' : 'now') : ''; });
inbox.innerHTML = mails.map((m, i) => `<button type="button" data-i="${i}" aria-pressed="false"><b>${m.from}</b><small>${m.sub}</small></button>`).join('');

function openMail(i, quiet) {
  clearInterval(typing); open = i;
  const m = mails[i];
  $$('button', inbox).forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  msg.innerHTML = `<h3>${m.sub}</h3><p>${m.body}</p><span class="tag${m.why ? ' unsure' : ''}">${m.why || 'Routine reply, looks safe'}</span><div class="draft"></div><div class="actions"><button type="button" class="btn solid" data-do="send">Approve and send</button><button type="button" class="btn" data-do="own">Write my own</button></div><p role="status" class="hint"></p>`;
  const box = $('.draft', msg);
  if (quiet || calm.matches) { box.textContent = m.draft; stage(3); return; }
  stage(2);
  const words = m.draft.split(' '); let n = 0;
  typing = setInterval(() => {
    box.textContent = words.slice(0, ++n).join(' ');
    if (n >= words.length) { clearInterval(typing); stage(3); if (m.why) react('explain', "See? It guessed a price. Don't send that!"); }
  }, 55);
}
inbox.addEventListener('click', e => { const b = e.target.closest('button'); if (b) openMail(+b.dataset.i); });
msg.addEventListener('click', e => {
  const act = e.target.dataset.do; if (!act) return;
  const m = mails[open], out = $('[role=status]', msg);
  clearInterval(typing);
  if (act === 'own') {
    const t = document.createElement('textarea');
    t.className = 'draft'; t.setAttribute('aria-label', 'Your reply'); t.placeholder = 'Type your reply here';
    $('.draft', msg).replaceWith(t); t.focus();
    e.target.remove(); $('[data-do=send]', msg).textContent = 'Send my version';
    out.textContent = 'AI draft thrown away.'; stage(3);
    return;
  }
  const own = $('textarea', msg);
  if (own && !own.value.trim()) { out.textContent = 'Your reply is empty. Type something first.'; own.focus(); return; }
  const text = own ? own.value : m.draft, box = document.createElement('div');
  box.className = 'draft'; box.textContent = text; $('.draft', msg).replaceWith(box);
  $('.actions', msg).innerHTML = '<button type="button" class="btn" data-do="again">Try it again</button>';
  $('[data-do]', msg).onclick = ev => { ev.stopPropagation(); openMail(open); };
  stage(4);
  out.textContent = own ? 'Sent, in your own words.' : 'Sent (well, pretend sent).';
  react('thumb', own ? 'Your words, your call. Nice.' : m.why ? 'Bold. I would have checked that price!' : 'Done in two seconds!');
});
openMail(0, true);

/* ---------- Copy email, and the demo button ---------- */
const copyEmail = (btn, out) => $(btn).addEventListener('click', async () => {
  try { await navigator.clipboard.writeText('kalnasser07@gmail.com'); $(out).textContent = 'Copied. Paste it into your email app.'; react('thumb', 'Got it! Talk soon.'); }
  catch { $(out).textContent = "Couldn't copy it here. Select the address above instead."; }
});
copyEmail('#copy', '#copied');
copyEmail('#demo-copy', '#demo-copied');
$('#demo').addEventListener('click', e => {
  const box = $('#demo-box');
  box.hidden = !box.hidden;
  e.currentTarget.setAttribute('aria-expanded', !box.hidden);
  if (!box.hidden) { box.focus({ preventScroll: true }); box.scrollIntoView({ block: 'nearest' }); react('thumb', "Email me and I'll show you!"); }
});
