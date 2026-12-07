const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const YEAR = new Date().getFullYear();
const KEY = 'showers-' + YEAR;
const COLORS = ['#4db8ff','#4fc9e8','#3fd2c2','#5fd68f','#a6d65a','#f2c94c','#f5a050','#f27f7f','#e87fb5','#b98aea','#8c8ef0','#5f9df5'];
const $ = id => document.getElementById(id);

/* ---------- Saving on the device (IndexedDB holds photos) ---------- */
const Store = (() => {
  let dbp;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('showers', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => { const db = r.result; db.onversionchange = () => { db.close(); dbp = null; }; res(db); };
    r.onerror = () => rej(r.error);
  }));
  const run = async (mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const q = fn(db.transaction('kv', mode).objectStore('kv'));
      q.onsuccess = () => res(q.result);
      q.onerror = () => rej(q.error);
    });
  };
  const reset = async () => {
    const db = await open();
    db.close(); dbp = null;
    return new Promise(res => { const r = indexedDB.deleteDatabase('showers'); r.onsuccess = r.onerror = r.onblocked = () => res(); });
  };
  return { get: k => run('readonly', s => s.get(k)), set: (k, v) => run('readwrite', s => s.put(v, k)), reset };
})();

/* ---------- State ---------- */
let data = MONTHS.map(() => ({ text: '', word: '', photos: [] }));
let i = 0, finished = false, editing = false, resetting = false;
let musicSel = { id: 'ambient', type: 'ambient' }, userFile = null;
let userName = '';                                  // for the video title: "<name>'s Showers of Blessing for <year>"

const has = b => b.text || b.word || b.photos.length;
const persist = () => resetting ? Promise.resolve() : Store.set(KEY, { year: YEAR, blessings: data, finished, music: musicSel, name: userName })
  .then(() => { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); })
  .catch(e => notify(e && e.name === 'QuotaExceededError'
    ? 'Your phone is out of storage space, so this could not be saved. Free some space or remove a picture.'
    : 'This browser cannot save here (private mode?). Your blessings will be lost when you close the page.'));
const status = msg => { $('writerStatus').textContent = msg || ''; };
const keepText = () => { data[i].text = $('blessingInput').value.trim(); };

/* ---------- Screen for one month ---------- */
function render() {
  const b = data[i];
  $('monthLabel').textContent = MONTHS[i];
  $('writerDrop').style.color = COLORS[i];
  $('monthCount').textContent = (i + 1) + ' / 12';
  $('blessingInput').value = b.text;
  $('prevBtn').style.visibility = i === 0 ? 'hidden' : 'visible';
  $('releaseBtn').textContent = i === 11 ? 'Release The Showers' : 'Release Into The Rain';
  renderWord();
  renderThumbs();
  renderDots();
  status('');
}

function renderThumbs() {
  const box = $('thumbs');
  box.innerHTML = '';
  data[i].photos.forEach((blob, n) => {
    const img = document.createElement('img');
    img.src = URL.createObjectURL(blob);
    img.alt = 'Picture ' + (n + 1) + ', tap to remove';
    img.onclick = () => { data[i].photos.splice(n, 1); renderThumbs(); persist(); };
    box.appendChild(img);
  });
}

function go(n) {
  keepText();
  persist();
  i = Math.max(0, Math.min(11, n));
  render();
  arrive();
}

/* ---------- One word: type it ---------- */
let actx;
const audioCtx = () => actx || (actx = new (window.AudioContext || window.webkitAudioContext)());

function renderWord() {
  const b = data[i];
  $('wordChip').hidden = !b.word;
  $('wordChipText').textContent = b.word || '';
}

const sheet = $('wordSheet');
function openWord() {
  $('wsTitle').textContent = 'Add a phrase or a word that highlights ' + MONTHS[i];
  $('wordInput').value = data[i].word || '';
  sheet.showModal();
}
$('wordBtn').onclick = openWord;
$('wordChip').onclick = openWord;
$('wsDone').onclick = () => sheet.close();
sheet.addEventListener('close', () => {
  renderWord(); renderDots(); persist();
});
$('wordInput').addEventListener('input', e => {
  data[i].word = e.target.value.trim().slice(0, 60);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persist, 800);
});
$('wsClear').onclick = () => {
  data[i].word = '';
  $('wordInput').value = '';
  persist();
};

/* ---------- Pictures (shrunk so they save small) ---------- */
const shrink = file => new Promise(res => {
  const img = new Image();
  img.onload = () => {
    const s = Math.min(1, 800 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(img.src);
    c.toBlob(res, 'image/jpeg', 0.75);
  };
  img.src = URL.createObjectURL(file);
});

$('photoInput').onchange = async e => {
  const room = 3 - data[i].photos.length;
  if (room <= 0) status('Three pictures per month. Tap one to remove it.');
  for (const f of [...e.target.files].slice(0, Math.max(0, room))) data[i].photos.push(await shrink(f));
  e.target.value = '';
  renderThumbs();
  persist();
};

/* ---------- The showers (every blessing is a raindrop) ---------- */
function label(b, m) {
  const t = b.text ? (b.text.length > 28 ? b.text.slice(0, 28) + '...' : b.text) : b.word ? b.word : 'Picture';
  return MONTHS[m] + ': ' + t;
}

function dropEl(tag, color, text, cls) {
  const el = document.createElement(tag);
  el.className = 'rain-drop ' + cls;
  el.style.color = color;
  el.innerHTML = '<svg viewBox="0 0 340 450" preserveAspectRatio="none" aria-hidden="true"><use href="#dropShape"/></svg><span></span>';
  el.lastChild.textContent = text;
  return el;
}

function drizzle(n) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let k = 0; k < n; k++) {
    const el = dropEl('div', '#9fdcff', '', 'drizzle');
    el.style.left = Math.random() * 100 + '%';
    el.style.setProperty('--s', 8 + Math.random() * 12 + 'px');
    el.style.animationDuration = 1.4 + Math.random() * 1.4 + 's';
    el.style.animationDelay = Math.random() * 1.5 + 's';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4500);
  }
}

function renderGarden(pending) {
  const g = $('garden');
  g.innerHTML = '';
  data.forEach((b, m) => {
    if (!has(b)) return;
    const d = dropEl('button', COLORS[m], MONTHS[m].slice(0, 3), 'garden-drop');
    d.type = 'button';
    d.dataset.m = m;
    if (pending) d.classList.add('pending');
    d.setAttribute('aria-label', label(b, m));
    d.onclick = () => openViewer(b, m);
    g.appendChild(d);
  });
}

let viewM = 0, clearArmed = false;
function openViewer(b, m) {
  viewM = m; clearArmed = false;
  $('clearBtn').textContent = 'Clear month';
  const body = $('viewerBody');
  body.innerHTML = '';
  const add = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; body.appendChild(e); };
  add('h2', MONTHS[m]);
  if (b.word) add('p', b.word, 'v-word');
  if (b.text) add('p', b.text);
  b.photos.forEach(ph => { const im = document.createElement('img'); im.src = URL.createObjectURL(ph); im.alt = ''; body.appendChild(im); });
  $('viewer').showModal();
}
$('closeViewer').onclick = () => $('viewer').close();
$('editBtn').onclick = () => editMonth(viewM);
$('clearBtn').onclick = () => {
  if (!clearArmed) { clearArmed = true; $('clearBtn').textContent = 'Tap again to clear'; return; }
  data[viewM] = { text: '', word: '', photos: [] };
  persist(); renderGarden(); renderDots();
  $('viewer').close();
};

/* Edit a month. Before the finale it just jumps to that month. After it, Save returns to the end screen. */
function editMonth(m) {
  $('viewer').close();
  if (!finished) { go(m); $('writer').scrollIntoView({ behavior: 'smooth' }); return; }
  editing = true;
  $('writer').hidden = false;
  $('finaleText').hidden = true;
  $('dots').hidden = true;
  $('endBar').hidden = true;
  $('musicScreen').hidden = true;
  i = m; render(); arrive();
  $('releaseBtn').textContent = 'Save changes';
  $('prevBtn').textContent = 'Back'; $('prevBtn').style.visibility = 'visible';
  $('writer').scrollIntoView({ behavior: 'smooth' });
}
function showEnd() {
  editing = false;
  $('writer').hidden = true;
  $('finaleText').hidden = false;
  $('dots').hidden = false;
  $('prevBtn').textContent = 'Back';
  $('endBar').hidden = false;
  $('musicScreen').hidden = true;
  renderGarden();
}

/* ---------- Music: a soft generated tune, so there are no files or licences to manage ---------- */
const Music = (() => {
  let c, master, mus, bus, timer, k = 0, on = false, lvl = 0.3;
  const hz = st => 261.63 * 2 ** (st / 12);
  const CH = [[0, 4, 7, 11], [-3, 0, 4, 7], [-7, -3, 0, 4], [-5, -1, 2, 7]];
  const PEN = [12, 14, 16, 19, 21, 24, 26, 28];
  const pick = () => PEN[Math.floor(Math.random() * PEN.length)];
  function note(f, t, dur, type, peak, att) {
    const o = c.createOscillator(), e = c.createGain();
    o.type = type; o.frequency.value = f;
    e.gain.setValueAtTime(0.0001, t);
    e.gain.linearRampToValueAtTime(peak, t + att);
    e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e); e.connect(bus); o.start(t); o.stop(t + dur + 0.1);
  }
  function step() {
    const t = c.currentTime + 0.05, ch = CH[Math.floor(k / 4) % 4];
    if (k % 4 === 0) ch.forEach(st => note(hz(st - 12), t, 7.5, 'triangle', 0.05, 2));
    note(hz(pick()), t, 3, 'sine', 0.1, 0.02);
    if (Math.random() < 0.5) note(hz(pick()), t + 0.7, 3, 'sine', 0.07, 0.02);
    k++;
  }
  function build() {
    c = audioCtx();
    master = c.createGain(); master.connect(c.destination);
    mus = c.createGain(); mus.gain.value = lvl; mus.connect(master);
    bus = c.createGain(); bus.connect(mus);
    const d = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter();
    d.delayTime.value = 0.42; fb.gain.value = 0.38; lp.type = 'lowpass'; lp.frequency.value = 1800;
    bus.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(mus);
  }
  const ramp = (g, v, s) => g.gain.setTargetAtTime(v, c.currentTime, s);
  let el, sel = { type: 'ambient' }, playing = false, vd;
  function play() {
    clearInterval(timer);
    if (el) el.pause();
    if (!c) build();
    playing = true;                                   // set before anything async so a queued use() is not lost
    const resumed = c.resume(); if (resumed && resumed.catch) resumed.catch(() => {});   // wake the audio context
    if (sel.type === 'ambient') { step(); timer = setInterval(step, 1500); }
    else if (sel.type !== 'none') {
      if (!el) {
        el = new Audio(); el.loop = true; el.preload = 'auto';
        try { c.createMediaElementSource(el).connect(mus); }   // tap it for music + video, best effort...
        catch (e) { /* ...if we can't tap it, let it play straight to the speakers */ }
      }
      el.src = sel.url;
      try { el.load(); } catch (e) {}
      el.play().catch(() => {});                      // called in the same tick as the tap, not after an await
    }
  }
  return {
    start() { if (!playing) play(); },
    use(x) { sel = x; if (playing) play(); },
    level(v) { lvl = v; if (c) ramp(mus, v, 0.8); },
    mute(m) { if (c) ramp(master, m ? 0 : 1, 0.1); },
    videoTrack() {                                  // audio copy of everything heard, for video capture
      if (!c) build();
      if (!vd) { vd = c.createMediaStreamDestination(); master.connect(vd); }
      return vd.stream.getAudioTracks()[0] || null;
    }
  };
})();
/* ---------- Music screen: soft chimes, your own upload, or no music ---------- */
function applyMusic(o) {
  const t = o.type === 'track' && typeof TRACKS !== 'undefined' && TRACKS.find(x => x.id === o.id);   // bundled tracks are gone; this only covers an old saved choice
  if (o.type === 'file' && o.blob) Music.use({ type: 'file', url: URL.createObjectURL(o.blob) });
  else if (t) Music.use({ type: 'track', url: t.file });
  else if (o.type === 'none') Music.use({ type: 'none' });
  else Music.use({ type: 'ambient' });
}
function musicOptions() {   // exactly three choices: soft chimes, upload your own music, or no music
  return [
    { id: 'ambient', type: 'ambient', name: 'Soft chimes', note: 'Gentle built-in chimes' },
    { id: 'file', type: 'file', name: 'Upload my own music', note: userFile ? userFile.name + (musicSel.id === 'file' ? ' · Tap to change' : '') : 'Pick a song from your device' },
    { id: 'none', type: 'none', name: 'No music', note: 'Watch the showers in silence' }
  ];
}
function renderMusic() {
  const ul = $('musicList');
  ul.innerHTML = '';
  musicOptions().forEach(o => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.className = 'music-row';
    b.setAttribute('aria-pressed', String(o.id === musicSel.id));
    b.innerHTML = '<span><b></b><small></small></span><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
    b.querySelector('b').textContent = o.name;
    b.querySelector('small').textContent = o.note;
    b.onclick = () => {
      if (o.id !== 'file') return chooseMusic(o);
      if (userFile && musicSel.id !== 'file') chooseMusic(userFile); else $('musicFile').click();
    };
    li.appendChild(b); ul.appendChild(li);
  });
}
function chooseMusic(o) {
  musicSel = o.type === 'file' ? o : { id: o.id, type: o.type };
  if (o.type === 'file') userFile = o;
  $('musicNote').textContent = '';
  applyMusic(musicSel); renderMusic(); persist();
}
$('musicFile').onchange = e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  if (f.size > 15e6) { $('musicNote').textContent = 'That song is too big. Pick one under 15 MB.'; return; }
  chooseMusic({ id: 'file', type: 'file', blob: f, name: f.name.replace(/\.[^.]+$/, '') });
};

function openMusic(first) {
  editing = false;
  $('writer').hidden = true; $('endBar').hidden = true; $('finaleText').hidden = true; $('dots').hidden = true;
  $('musicScreen').hidden = false;
  $('musicStartText').textContent = first ? 'Start the showers' : 'Play the showers';
  renderMusic();
  Music.level(0.8); Music.start();
  scrollTo(0, 0);
}
$('musicStart').onclick = () => finale();
$('musicBtn').onclick = () => openMusic(false);

let muted = false;
$('soundBtn').onclick = () => {
  muted = !muted;
  Music.mute(muted);
  $('soundBtn').classList.toggle('muted', muted);
  $('soundBtn').setAttribute('aria-pressed', muted);
};

/* ---------- The finale: drops fall with picture and word, then land in the garden ---------- */
function showerDrop(m) {
  const b = data[m], el = dropEl('div', COLORS[m], '', 'shower'), box = el.lastChild;
  box.innerHTML = '';
  const add = (tag, t) => { const e = document.createElement(tag); e.textContent = t; box.appendChild(e); };
  add('b', MONTHS[m]);
  if (b.word) add('em', b.word);          // a phrase or word that highlights the blessing shines on its own
  else if (b.text) add('i', b.text);      // otherwise show the blessing itself
  if (!b.word && !b.text) add('i', 'A picture');
  if (b.photos[0]) {
    const img = document.createElement('img');
    img.className = 'drop-photo'; img.alt = ''; img.src = URL.createObjectURL(b.photos[0]);
    box.before(img);
    box.insertAdjacentHTML('beforebegin', '<svg class="shine" viewBox="0 0 340 450" preserveAspectRatio="none" aria-hidden="true"><use href="#dropShine"/></svg>');
    el.classList.add('has-photo');
  }
  return el;
}

async function land(m, x, my) {
  const b = data[m], el = showerDrop(m);
  el.style.left = x + '%';
  document.body.appendChild(el);
  const slot = $('garden').querySelector('[data-m="' + m + '"]');
  const s = slot.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  const endX = s.left + s.width / 2 - innerWidth * x / 100, endY = s.top + s.height / 2 - h / 2;
  const anim = el.animate([
    { transform: 'translate(0, -30vh) scale(.35)', opacity: 0 },
    { transform: 'translate(0, 2vh) scale(1)', opacity: 1, offset: 0.25 },
    { transform: 'translate(0, ' + innerHeight * 0.38 + 'px) scale(1)', opacity: 1, offset: 0.6 },
    { transform: 'translate(' + endX + 'px, ' + endY + 'px) scale(' + s.width / w + ')', opacity: 1 }
  ], { duration: 4600, easing: 'ease-in-out', fill: 'forwards' });
  await anim.finished;
  el.remove();
  slot.classList.remove('pending');
}

let run = 0;
async function showers() {
  const my = ++run, wait = ms => new Promise(r => setTimeout(r, ms));
  showEnd();
  $('endBar').hidden = true;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { $('endBar').hidden = false; return; }
  renderGarden(true);
  scrollTo(0, 0);
  Music.start(); Music.level(1);
  drizzle(25);
  const lanes = innerWidth < 520 ? [30, 70] : [22, 50, 78];
  let k = 0;
  for (let m = 0; m < 12; m++) {
    if (!has(data[m])) continue;
    if (run !== my) return;
    land(m, lanes[k++ % lanes.length] + Math.random() * 8 - 4, my);
    await wait(1700);
    if (k % 3 === 0) drizzle(12);
  }
  await wait(4800);
  if (run !== my) return;
  Music.level(0.3);
  $('endBar').hidden = false;
}
function finale() { finished = true; persist(); showers(); }
$('replayBtn').onclick = () => showers();

$('releaseBtn').onclick = async () => {
  keepText();
  await persist();
  if (editing) { showEnd(); return; }
  const m = i;
  const slip = has(data[m]) ? slipAway(m) : Promise.resolve();
  if (m < 11) { i++; render(); arrive(); slip.then(renderGarden); }
  else { await slip; renderGarden(); finished = true; persist(); openMusic(true); }
};
$('prevBtn').onclick = () => (editing ? showEnd() : go(i - 1));

/* ---------- Messages ---------- */
function notify(msg, withCopy) {
  const b = $('banner');
  b.innerHTML = '<span></span><button type="button" id="bannerClose">Close</button>';
  b.firstChild.textContent = msg;
  if (withCopy) {
    const c = document.createElement('button');
    c.type = 'button';
    c.textContent = 'Copy link';
    c.onclick = () => navigator.clipboard && navigator.clipboard.writeText(location.href).then(() => { c.textContent = 'Copied'; });
    b.insertBefore(c, $('bannerClose'));
  }
  $('bannerClose').onclick = () => { b.hidden = true; };
  b.hidden = false;
}
if (/FBAN|FBAV|FB_IAB|Instagram|Snapchat|TikTok|musical_ly|Bytedance|Line\/|MicroMessenger|LinkedInApp|Twitter/i.test(navigator.userAgent)) {
  notify('You are in an in-app browser. For saving, open this page in Chrome or Safari.', true);
}

/* ---------- Autosave ---------- */
const NOTE = $('saveNote').textContent;
let saveTimer, noteTimer;
function savedFlash() {
  $('saveNote').textContent = 'Saved.';
  clearTimeout(noteTimer);
  noteTimer = setTimeout(() => { $('saveNote').textContent = NOTE; }, 1500);
}
$('blessingInput').addEventListener('input', () => {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => { keepText(); await persist(); renderDots(); savedFlash(); }, 1200);
});
const flush = () => { if (!resetting) { keepText(); persist(); } };
let armTimer;
$('startOver').onclick = async () => {
  const b = $('startOver');
  if (!b.dataset.armed) {
    b.dataset.armed = '1';
    b.textContent = 'Tap again to erase everything on this device';
    armTimer = setTimeout(() => { delete b.dataset.armed; b.textContent = 'Start over'; }, 4000);
    return;
  }
  clearTimeout(armTimer); clearTimeout(saveTimer);
  resetting = true;
  await Store.reset();
  location.reload();
};
addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

/* ---------- Jump dots ---------- */
function renderDots() {
  const d = $('dots');
  d.innerHTML = '';
  MONTHS.forEach((name, m) => {
    const b = document.createElement('button');
    b.type = 'button';
    const filled = has(data[m]);
    b.setAttribute('aria-label', name + (filled ? ', has a blessing' : ', empty'));
    if (m === i) b.setAttribute('aria-current', 'true');
    if (filled) b.style.setProperty('--c', COLORS[m]);
    b.onclick = () => go(m);
    d.appendChild(b);
  });
}

/* ---------- Release: a small drop slips into the garden ---------- */
function slipAway(m) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
  const f = $('writerDrop').getBoundingClientRect(), g = $('garden').getBoundingClientRect();
  const el = dropEl('div', COLORS[m], MONTHS[m].slice(0, 3), 'slip');
  document.body.appendChild(el);
  const at = (x, y, sc) => `translate(${x - 29}px, ${y - 38}px) scale(${sc})`;
  return el.animate([
    { transform: at(f.left + f.width / 2, f.top + f.height * 0.6, 2.4), opacity: 1 },
    { transform: at(g.left + g.width / 2, g.top + 30, 1), opacity: 1 }
  ], { duration: 800, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }).finished.then(() => el.remove());
}
function arrive() {
  const d = document.querySelector('.drop-shadow');
  d.classList.remove('arriving');
  void d.offsetWidth;
  d.classList.add('arriving');
  d.onanimationend = e => { if (e.animationName === 'arrive') d.classList.remove('arriving'); };
}

/* ---------- Instructions at the start: stay until the person says they've read them ---------- */
const introAck = $('introAck'), introDone = $('introDone'), introBox = $('intro');
if (introAck && introDone) {
  introAck.onchange = () => { introDone.disabled = !introAck.checked; };
  introDone.onclick = () => { if (introAck.checked && introBox) introBox.hidden = true; };
}

/* ---------- Curtain ---------- */
$('enterBtn').onclick = () => {
  $('cover').classList.add('open');
  $('enterBtn').style.display = 'none';
  Music.start(); Music.level(0.3);
  $('soundBtn').hidden = false;
};

/* ---------- Start: load what was saved on this device ---------- */
(async () => {
  try {
    const saved = await Store.get(KEY);
    if (saved && saved.blessings && saved.blessings.length === 12) {
      const hadVoice = saved.blessings.some(b => b.audio);   // voice notes from before are dropped; text, word and pictures stay
      data = saved.blessings.map(b => ({ text: b.text || '', word: b.word || '', photos: b.photos || [] }));
      if (hadVoice) persist();
      finished = !!saved.finished;
      if (saved.music) { musicSel = saved.music; if (musicSel.type === 'file') userFile = musicSel; if (musicSel.type === 'track' && typeof TRACKS === 'undefined') musicSel = { id: 'ambient', type: 'ambient' }; }
      if (typeof saved.name === 'string') userName = saved.name;
      const ni = $('nameInput'); if (ni) ni.value = userName;
    }
  } catch (e) { /* private mode: it still works, it just won't remember */ }
  applyMusic(musicSel);
  render();
  renderGarden();
  if (finished) showEnd();
})();

/* ---------- Video: render the showers onto a canvas and record it, so the user can save or download it ---------- */
const VID = { W: 720, H: 1280, FPS: 30, SPACING: 1.4, FALL: 5.0, TAIL: 2.2 };
const DROP_D = 'M170 0 C185 55 340 150 340 290 C340 380 262 450 170 450 C78 450 0 380 0 290 C0 150 155 55 170 0 Z';
const FONT_UI = "'Jost','Avenir Next','Segoe UI',sans-serif";
const FONT_DISPLAY = "'Cormorant Garamond','Didot','Georgia',serif";
const FONT_SCRIPT = "'Great Vibes','Snell Roundhand','Segoe Script',cursive";
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const easeOutCubic = p => 1 - Math.pow(1 - p, 3);
let DROP_PATH = null, GLOSS_PATH = null, RIM_PATH = null;
try { DROP_PATH = new Path2D(DROP_D); GLOSS_PATH = new Path2D('M112 128 C76 178 46 238 54 296 C57 318 66 334 80 346 C68 308 74 262 102 206 C116 178 126 154 112 128 Z'); RIM_PATH = new Path2D('M58 396 C104 440 240 444 292 378 C250 424 110 428 58 396 Z'); } catch (e) { /* very old browser */ }

function roundRectPath(ctx, x, y, w, h, r) {
  if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = String(text).replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines = []; let line = '';
  const push = () => { if (line) { lines.push(line); line = ''; } };
  for (let w of words) {
    while (ctx.measureText(w).width > maxWidth && w.length > 1) {          // break a word that is too long
      let cut = w.length;
      while (cut > 1 && ctx.measureText(w.slice(0, cut)).width > maxWidth) cut--;
      push(); lines.push(w.slice(0, cut)); w = w.slice(cut);
      if (lines.length >= maxLines) break;
    }
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) { push(); line = w; } else line = test;
    if (lines.length >= maxLines) break;
  }
  push();
  return lines.slice(0, maxLines);
}

function paintDrop(ctx, x, y, w, h, color, photo) {                        // match the site raindrop (#dropShape + #dropShine)
  if (!DROP_PATH) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); return; }
  paintBaseDrop(ctx, x, y, w, h, color);
  if (photo && photo.width && photo.height) {                              // photo inside the drop...
    try {
      ctx.save();
      const bw = w * 0.93, bh = h * 0.93;
      ctx.translate(x + w * 0.035, y + h * 0.035); ctx.scale(bw / 340, bh / 450);
      ctx.clip(DROP_PATH);
      const s = Math.max(340 / photo.width, 450 / photo.height);
      ctx.drawImage(photo, (340 - photo.width * s) / 2, (450 - photo.height * s) / 2, photo.width * s, photo.height * s);
      ctx.restore();
    } catch (e) { /* photo can't draw, keep plain drop */ }
  }
  paintShine(ctx, x, y, w, h);                                             // ...shine on top, like the site
}

function paintBaseDrop(ctx, x, y, w, h, color) {                           // solid drop + dropShade + soft shadow
  ctx.save();
  ctx.shadowColor = 'rgba(2,100,170,.35)'; ctx.shadowBlur = w * 0.045; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = w * 0.03;
  ctx.translate(x, y); ctx.scale(w / 340, h / 450);
  ctx.fillStyle = color; ctx.fill(DROP_PATH);
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;   // no shadow on the inner shade
  const shade = ctx.createLinearGradient(0, 0, 340, 450);                   // #dropShade
  shade.addColorStop(0, 'rgba(255,255,255,.55)'); shade.addColorStop(0.45, 'rgba(255,255,255,0)');
  shade.addColorStop(0.65, 'rgba(0,58,122,0)'); shade.addColorStop(1, 'rgba(0,58,122,.32)');
  ctx.fillStyle = shade; ctx.fill(DROP_PATH);
  ctx.restore();
}

function paintShine(ctx, x, y, w, h) {                                     // #dropShine gloss + rim + sparkle + rim line
  ctx.save();
  ctx.translate(x, y); ctx.scale(w / 340, h / 450);
  const gloss = ctx.createLinearGradient(0, 0, 0, 450);                    // #dropGloss
  gloss.addColorStop(0, 'rgba(255,255,255,.95)'); gloss.addColorStop(1, 'rgba(255,255,255,.1)');
  ctx.fillStyle = gloss; ctx.fill(GLOSS_PATH);
  const rim = ctx.createLinearGradient(0, 0, 340, 0);                      // #dropRim
  rim.addColorStop(0, 'rgba(255,255,255,.1)'); rim.addColorStop(0.5, 'rgba(255,255,255,.55)'); rim.addColorStop(1, 'rgba(255,255,255,.1)');
  ctx.fillStyle = rim; ctx.fill(RIM_PATH);
  ctx.fillStyle = '#fff';
  ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(94, 374, 13, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(126, 388, 10, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineJoin = 'round'; ctx.stroke(DROP_PATH);   // rim line
  ctx.restore();
}

function drawDropText(ctx, x, y, w, h, b, m) {                             // month + phrase/word or blessing inside
  const innerW = w * 0.62, cx = x + w / 2;
  const monthSize = Math.round(w * 0.045);
  const isWord = !!b.word;
  const mainText = b.word ? b.word : (b.text || (b.photos && b.photos.length ? 'A picture' : ''));
  const mainSize = isWord ? Math.round(w * 0.075) : Math.round(w * 0.05);
  const mainFont = (isWord ? '400 ' : '500 ') + mainSize + 'px ' + (isWord ? FONT_SCRIPT : FONT_DISPLAY);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = mainFont;
  const lines = mainText ? wrapLines(ctx, mainText, innerW, 3) : [];
  const lineH = mainSize * 1.15;
  const blockH = monthSize + (lines.length ? 8 + lines.length * lineH : 0);
  const top = y + h * 0.55 - blockH / 2, pad = 10;
  roundRectPath(ctx, cx - innerW / 2 - pad, top - pad, innerW + pad * 2, blockH + pad * 2, 12);
  ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.fill();
  ctx.font = '600 ' + monthSize + 'px ' + FONT_UI; ctx.fillStyle = '#0c3558';
  ctx.fillText(MONTHS[m], cx, top + monthSize / 2);
  ctx.font = mainFont;
  let ty = top + monthSize + 8 + lineH / 2;
  for (const ln of lines) { ctx.fillText(ln, cx, ty); ty += lineH; }
}

function computeSlots(n, VW, VH) {
  const cols = Math.min(6, n), rows = Math.ceil(n / cols);
  const sw = 60, sh = 80, gapX = 10, gapY = 8;
  const x0 = (VW - (cols * sw + (cols - 1) * gapX)) / 2;
  const y0 = VH - 24 - rows * (sh + gapY) + gapY;
  const slots = [];
  for (let k = 0; k < n; k++) slots.push({ cx: x0 + (k % cols) * (sw + gapX) + sw / 2, cy: y0 + Math.floor(k / cols) * (sh + gapY) + sh / 2, x: x0 + (k % cols) * (sw + gapX), y: y0 + Math.floor(k / cols) * (sh + gapY), w: sw, h: sh });
  return slots;
}

function drawSlot(ctx, slot, m, color, filled) {
  paintDrop(ctx, slot.x, slot.y, slot.w, slot.h, filled ? color : 'rgba(255,255,255,.45)', null);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '600 ' + Math.round(slot.w * 0.2) + 'px ' + FONT_UI;
  ctx.fillStyle = filled ? '#0c3558' : 'rgba(45,74,107,.55)';
  ctx.fillText(MONTHS[m].slice(0, 3), slot.cx, slot.y + slot.h * 0.55);
}

function drawVideoHeader(ctx, VW, VH) {
  // centered title, same style as the main page title (.script-line + h1 under .behind): "<name>'s Showers of Blessing for <year>"
  const name = (userName || '').trim();
  const title = name ? name + "'s Showers of Blessing for " + YEAR : 'Showers of Blessing for ' + YEAR;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.font = '400 42px ' + FONT_SCRIPT;           // match .behind .script-line (+h1) main title style
  const lines = wrapLines(ctx, title, VW * 0.86, 3);
  const lineH = 42, blockH = lines.length * lineH;
  let y = (VH - blockH) / 2 + lineH / 2;               // horizontally AND vertically centered (not far off at the top)
  for (const ln of lines) { ctx.fillText(ln, VW / 2, y); y += lineH; }
  // watermark
  ctx.save();
  ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(45,74,107,.5)';
  ctx.font = '12px ' + FONT_UI;
  ctx.fillText('Ruecode', VW - 14, VH - 10);
  ctx.restore();
}

function renderVideoFrame(ctx, t, items, slots, VW, VH) {
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, '#7EC8FF'); g.addColorStop(0.45, '#A8DCFF'); g.addColorStop(1, '#D9F0FF');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  items.forEach((it, k) => drawSlot(ctx, slots[k], it.m, COLORS[it.m], false));     // empty garden slots
  const dw = VW * 0.46, dh = dw * 1.3235;
  const falling = [];
  items.forEach((it, k) => {
    const st = k * VID.SPACING;
    if (t < st) return;
    const p = clampN((t - st) / VID.FALL, 0, 1);
    if (p >= 1) return;
    const slot = slots[k], e = easeOutCubic(p);
    const yStart = -dh * 0.85, yEnd = slot.cy - dh / 2;
    const sway = Math.sin(p * Math.PI * 2) * 6 * (1 - p);
    falling.push({ it, x: slot.cx - dw / 2 + sway, y: yStart + (yEnd - yStart) * e, dw, dh });
  });
  for (const f of falling) { paintDrop(ctx, f.x, f.y, f.dw, f.dh, COLORS[f.it.m], f.it.photo); drawDropText(ctx, f.x, f.y, f.dw, f.dh, f.it.b, f.it.m); }
  items.forEach((it, k) => { if (t >= k * VID.SPACING + VID.FALL) drawSlot(ctx, slots[k], it.m, COLORS[it.m], true); });
  drawVideoHeader(ctx, VW, VH);   // title + watermark on top
}
function videoMime() {
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
  const list = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  for (const m of list) { try { if (MediaRecorder.isTypeSupported(m)) return m; } catch (e) {} }
  return '';
}

let videoRec = null, videoCancelled = false;
async function renderShowerVideo(items, onProgress) {
  const VW = VID.W, VH = VID.H, FPS = VID.FPS;
  const canvas = document.createElement('canvas'); canvas.width = VW; canvas.height = VH;
  const ctx = canvas.getContext('2d');
  try { await document.fonts.ready; } catch (e) {}
  try { await document.fonts.load("16px 'Great Vibes'"); } catch (e) {}
  try { await document.fonts.load('34px "Cormorant Garamond"'); } catch (e) {}
  for (const it of items) {                                                 // load first photo per month
    it.photo = null;
    if (it.b.photos && it.b.photos[0]) { try { it.photo = await createImageBitmap(it.b.photos[0]); } catch (e) {} }
  }
  const slots = computeSlots(items.length, VW, VH);
  const total = (items.length - 1) * VID.SPACING + VID.FALL + VID.TAIL;

  const mime = videoMime();
  const stream = canvas.captureStream(FPS);
  const tracks = [...stream.getVideoTracks()];
  const wasMuted = muted;
  try {                                                                     // include music in the video, best effort
    Music.mute(false); Music.level(1); Music.start();
    const at = Music.videoTrack(); if (at) tracks.push(at);
  } catch (e) {}

  const recOpts = { videoBitsPerSecond: 4000000 };
  if (mime) recOpts.mimeType = mime;
  const rec = new MediaRecorder(new MediaStream(tracks), recOpts);
  videoRec = rec;
  const chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  const stopped = new Promise(res => { rec.onstop = res; });

  renderVideoFrame(ctx, 0, items, slots, VW, VH);
  rec.start();
  const started = performance.now();
  let raf = 0;
  await new Promise(resolve => {
    (function frame() {
      if (videoCancelled) { resolve(); return; }
      const t = (performance.now() - started) / 1000;
      renderVideoFrame(ctx, t, items, slots, VW, VH);
      if (onProgress) onProgress(clampN(t / total, 0, 1));
      if (t < total) raf = requestAnimationFrame(frame); else resolve();
    })();
  });
  cancelAnimationFrame(raf);
  if (rec.state !== 'inactive') { try { rec.stop(); } catch (e) {} }
  await stopped;
  for (const it of items) { if (it.photo && it.photo.close) { try { it.photo.close(); } catch (e) {} } it.photo = null; }
  try { Music.mute(wasMuted); Music.level(0.3); } catch (e) {}
  videoRec = null;
  const type = mime || 'video/webm';
  return { blob: new Blob(chunks, { type }), type, ext: type.indexOf('mp4') >= 0 ? 'mp4' : 'webm' };
}

/* ---------- "Create a video" on the showers ---------- */
let videoRun = 0, videoURL = null;
async function makeVideo() {
  const sheet = $('videoSheet');
  const items = data.map((b, m) => ({ b, m })).filter(x => has(x.b));
  const my = ++videoRun; videoCancelled = false;
  if (videoURL) { URL.revokeObjectURL(videoURL); videoURL = null; }
  $('videoDownload').hidden = true; $('videoSave').hidden = true; $('videoPreview').hidden = true;
  if ($('videoShare')) $('videoShare').hidden = true;
  $('videoMeter').style.width = '0';
  if (!window.MediaRecorder || !window.HTMLCanvasElement || !HTMLCanvasElement.prototype.captureStream || typeof MediaStream === 'undefined') {
    $('videoStatus').textContent = 'Sorry, this browser cannot create videos here. On a phone, update Chrome or Safari — or open this page in Chrome/Safari instead of an in-app browser — or try creating the video on a computer.';
    sheet.showModal(); return;
  }
  if (!items.length) {
    $('videoStatus').textContent = 'Write a blessing, add a phrase or word, or a picture first, then create your video.';
    sheet.showModal(); return;
  }
  $('videoStatus').textContent = 'Creating your video... 0%';
  sheet.showModal();
  try {
    const res = await renderShowerVideo(items, p => {
      if (my !== videoRun) return;
      $('videoMeter').style.width = Math.round(p * 100) + '%';
      $('videoStatus').textContent = 'Creating your video... ' + Math.round(p * 100) + '%';
    });
    if (my !== videoRun) return;
    videoURL = URL.createObjectURL(res.blob);
    const name = 'showers-of-blessings-' + YEAR + '.' + res.ext;
    const dl = $('videoDownload'); dl.href = videoURL; dl.download = name; dl.hidden = false;
    const vid = $('videoPreview'); vid.src = videoURL; vid.hidden = false;
    const file = new File([res.blob], name, { type: res.type });
    const save = $('videoSave');
    save.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
    save.onclick = async () => { try { await navigator.share({ files: [file], title: 'Showers of Blessings' }); } catch (e) {} };
    const vshare = $('videoShare');
    if (vshare) {
      vshare.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
      vshare.onclick = async () => { try { await navigator.share({ files: [file], title: 'Showers of Blessings', text: videoTitle() }); } catch (e) {} };
    }
    $('videoMeter').style.width = '100%';
    $('videoStatus').textContent = 'Your video is ready. Download it, or save it to your device.';
  } catch (e) {
    if (my !== videoRun) return;
    $('videoStatus').textContent = 'Sorry, your browser could not create the video. On a phone, keep this page open in Chrome or Safari while it records (about a minute, screen on), then tap Create a video again.';
  }
}
$('videoBtn').onclick = makeVideo;
$('videoClose').onclick = () => $('videoSheet').close();
$('videoSheet').addEventListener('close', () => {
  videoRun++; videoCancelled = true;
  if (videoRec && videoRec.state === 'recording') { try { videoRec.stop(); } catch (e) {} }
  videoRec = null;
});


/* ---------- Share with friends ---------- */
function videoTitle() {
  const name = (userName || '').trim();
  return name ? name + "'s Showers of Blessing for " + YEAR : 'Showers of Blessing for ' + YEAR;
}
async function shareApp() {
  const shareData = { title: 'Showers of Blessings', text: videoTitle() + ' - share your own showers!', url: location.href };
  if (navigator.share) {
    try { await navigator.share(shareData); return; }
    catch (e) { if (e && e.name === 'AbortError') return; /* fall through to copy link */ }
  }
  try { await navigator.clipboard.writeText(location.href); notify('Link copied. Share it with your friends.'); }
  catch (e) { notify('Copy this link to share with friends: ' + location.href); }
}
const shareBtn = $('shareBtn'); if (shareBtn) shareBtn.onclick = shareApp;

/* ---------- Your name (for the video title) ---------- */
const nameInput = $('nameInput');
if (nameInput) {
  nameInput.addEventListener('input', e => { userName = e.target.value; persist(); });
}

/* Makes the VIDEO drops look and move like the drops on the site.
   Load it AFTER script.js:  <script src="script.js"></script>  <script src="video-drops.js"></script>
   Same function names replace the old ones. Later you can paste these into script.js and delete this file. */

VID.LENGTH = 60;     // the shortest the video will be, in seconds
VID.EXTRA = 20;      // up to this many extra seconds are added when there is more to read or see
VID.SPACING = 1.7;   // set automatically from VID.LENGTH when the video is made
VID.FALL = 7.0;      // seconds each drop takes to fall (the site uses 4.6)
VID.INTRO = 2.2;     // seconds the title sits in the middle before the first drop
VID.TAIL = 2.2 + VID.INTRO + 0.6;   // end hold; also covers the intro, and a little spare so the recorder never clips the last drop

/* colour + soft shadow only. The shade now lives in paintShine, exactly like #dropShine on the site */
function paintBaseDrop(ctx, x, y, w, h, color) {
  ctx.save();
  ctx.shadowColor = 'rgba(2,100,170,.35)'; ctx.shadowBlur = w * 0.047; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = w * 0.035;
  ctx.translate(x, y); ctx.scale(w / 340, h / 450);
  ctx.fillStyle = color; ctx.fill(DROP_PATH);
  ctx.restore();
}

/* shade, gloss, rim, bubbles and outline. Gradients cover the SAME area as on the site (the gloss runs 128 to 346, not the whole drop) */
function paintShine(ctx, x, y, w, h) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(w / 340, h / 450);
  const shade = ctx.createLinearGradient(0, 0, 340, 450);                  // #dropShade
  shade.addColorStop(0, 'rgba(255,255,255,.55)'); shade.addColorStop(0.45, 'rgba(255,255,255,0)');
  shade.addColorStop(0.65, 'rgba(0,58,122,0)'); shade.addColorStop(1, 'rgba(0,58,122,.32)');
  ctx.fillStyle = shade; ctx.fill(DROP_PATH);
  const gloss = ctx.createLinearGradient(0, 128, 0, 346);                  // #dropGloss
  gloss.addColorStop(0, 'rgba(255,255,255,.95)'); gloss.addColorStop(1, 'rgba(255,255,255,.1)');
  ctx.fillStyle = gloss; ctx.fill(GLOSS_PATH);
  const rim = ctx.createLinearGradient(58, 0, 292, 0);                     // #dropRim
  rim.addColorStop(0, 'rgba(255,255,255,.1)'); rim.addColorStop(0.5, 'rgba(255,255,255,.55)'); rim.addColorStop(1, 'rgba(255,255,255,.1)');
  ctx.fillStyle = rim; ctx.fill(RIM_PATH);
  ctx.fillStyle = '#fff';
  ctx.globalAlpha = 0.8; ctx.beginPath(); ctx.arc(94, 374, 13, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(126, 388, 10, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineJoin = 'round'; ctx.stroke(DROP_PATH);
  ctx.restore();
}

/* Text inside the drop, sized from the site's 170px drop (u = 1 CSS pixel there), with the same panels */
function drawDropText(ctx, x, y, w, h, b, m, hasPhoto) {
  const u = w / 170, cx = x + w / 2, boxW = w * 0.68, left = cx - boxW / 2;
  const main = b.word || b.text || 'A picture';
  const bg = hasPhoto ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.42)';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let ty = y + w * 0.44;
  // month
  const mh = 14.4 * u;
  ctx.font = '600 ' + 12 * u + 'px ' + FONT_UI;
  if (hasPhoto) {
    const tw = ctx.measureText(MONTHS[m]).width + 20 * u;
    roundRectPath(ctx, cx - tw / 2, ty, tw, mh + 6 * u, 14 * u); ctx.fillStyle = bg; ctx.fill();
    ty += 3 * u;
  }
  ctx.fillStyle = '#0c3558'; ctx.fillText(MONTHS[m], cx, ty + mh / 2);
  ty += mh + (hasPhoto ? 3 * u : 0);
  if (b.word) {                                                            // the phrase or word shines on its own
    ty += 2 * u;
    ctx.font = '400 ' + 28 * u + 'px ' + FONT_SCRIPT;
    const lh = 29.4 * u, lines = wrapLines(ctx, main, boxW - (hasPhoto ? 20 * u : 0), 3);
    if (hasPhoto) { roundRectPath(ctx, left, ty, boxW, lines.length * lh + 6 * u, 14 * u); ctx.fillStyle = bg; ctx.fill(); ty += 3 * u; }
    ctx.fillStyle = '#0c3558';
    for (const ln of lines) { ctx.fillText(ln, cx, ty + lh / 2); ty += lh; }
  } else {                                                                 // the blessing in a soft panel
    ty += 5 * u;
    ctx.font = '500 ' + 15 * u + 'px ' + FONT_DISPLAY;
    const lh = 18 * u, pv = hasPhoto ? 3 * u : 6 * u;
    const lines = wrapLines(ctx, main, boxW - (hasPhoto ? 20 * u : 16 * u), 3);
    roundRectPath(ctx, left, ty, boxW, lines.length * lh + pv * 2, 14 * u); ctx.fillStyle = bg; ctx.fill();
    ty += pv; ctx.fillStyle = '#0c3558';
    for (const ln of lines) { ctx.fillText(ln, cx, ty + lh / 2); ty += lh; }
  }
}

/* Same path as the site: grows while it falls, holds, then shrinks into its place in the garden */
function dropPose(p, laneX, slot, dw, dh, VH) {
  const e = p * p * (3 - 2 * p);                                           // ease-in-out
  const K = [                                                              // [progress, centre x, top, scale, opacity]
    [0,    laneX,   -0.30 * VH,        0.35,        0],
    [0.25, laneX,    0.02 * VH,        1,           1],
    [0.6,  laneX,    0.38 * VH,        1,           1],
    [1,    slot.cx,  slot.cy - dh / 2, slot.w / dw, 1]
  ];
  let j = 1;
  while (j < K.length - 1 && e > K[j][0]) j++;
  const a = K[j - 1], b = K[j], u = (e - a[0]) / (b[0] - a[0]);
  const L = n => a[n] + (b[n] - a[n]) * u;
  return { cx: L(1), top: L(2), sc: L(3), op: L(4) };
}

/* ---------- Background: sky glow, drifting clouds, sparkles and light rain, like the site ---------- */
let SKY = null;
function skySprites() {
  if (SKY) return SKY;
  const mk = (w, h, blobs) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    blobs.forEach(([bx, by, r]) => {
      const g = x.createRadialGradient(bx, by, 0, bx, by, r);
      g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(bx - r, by - r, r * 2, r * 2);
    });
    return c;
  };
  const drop = document.createElement('canvas'); drop.width = 68; drop.height = 90;
  paintDrop(drop.getContext('2d'), 4, 4, 60, 80, '#9fdcff', null);
  SKY = { cloud: mk(420, 200, [[110, 115, 90], [200, 90, 100], [290, 115, 85], [345, 135, 60], [60, 135, 55]]), spark: mk(32, 32, [[16, 16, 15]]), drop };
  return SKY;
}
const rnd = (i, k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
const CLOUDS = [[.10, 1.0, 22, .0, .8], [.25, .7, 14, .4, .6], [.43, 1.2, 18, .7, .55], [.61, .8, 12, .2, .6], [.79, 1.0, 16, .55, .5]];   // [height, size, speed, start, strength]

function drawSky(ctx, t, VW, VH) {
  const S = skySprites();
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, '#7EC8FF'); g.addColorStop(0.45, '#A8DCFF'); g.addColorStop(1, '#D9F0FF');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  const glow = ctx.createRadialGradient(VW / 2, 0, 0, VW / 2, 0, VH * 0.6);
  glow.addColorStop(0, 'rgba(255,255,255,.45)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 16; i++) {                                           // sparkles floating up
    const f = (t * (0.04 + rnd(i, 1) * 0.07) + rnd(i, 2)) % 1, sz = 12 + rnd(i, 3) * 16;
    ctx.globalAlpha = Math.sin(Math.PI * f) * 0.9;
    ctx.drawImage(S.spark, rnd(i, 4) * VW - sz / 2, VH * (1 - f) - sz / 2, sz, sz);
  }
  for (const [yy, sc, v, ph, a] of CLOUDS) {                               // clouds drifting across
    const w = 420 * sc, x = ((ph * (VW + w) + v * t) % (VW + w)) - w;
    ctx.globalAlpha = a; ctx.drawImage(S.cloud, x, VH * yy - 100 * sc, w, 200 * sc);
  }
  for (let i = 0; i < 26; i++) {                                           // light rain
    const sz = 9 + rnd(i, 5) * 11, sp = 380 + rnd(i, 6) * 320;
    const y = ((t * sp + rnd(i, 7) * (VH + 100)) % (VH + 100)) - 50;
    ctx.globalAlpha = 0.8; ctx.drawImage(S.drop, rnd(i, 8) * VW, y, sz, sz * 1.32);
  }
  ctx.globalAlpha = 1;
}

/* ---------- Title: same look as the page title (script "Showers of" over BLESSINGS) ---------- */
function spacedText(ctx, text, cx, y, gap) {
  const chars = [...text], ws = chars.map(ch => ctx.measureText(ch).width);
  let x = cx - (ws.reduce((a, b) => a + b, 0) + gap * (chars.length - 1)) / 2;
  ctx.textAlign = 'left';
  chars.forEach((ch, n) => { ctx.fillText(ch, x, y); x += ws[n] + gap; });
  ctx.textAlign = 'center';
}
function drawVideoHeader(ctx, VW, VH, t) {
  const E = x => x * x * (3 - 2 * x), cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const mv = E(cl((t - ((VID.INTRO || 0) - 0.7)) / 0.9, 0, 1));          // glides to the top as the first drop starts
  const s = 1 - 0.45 * mv, Y = VH * (0.42 - 0.335 * mv);
  ctx.font = '300 100px ' + FONT_DISPLAY;                                  // fit BLESSINGS to the width
  const w100 = [...'BLESSINGS'].reduce((a, ch) => a + ctx.measureText(ch).width, 0) + 8 * 8;
  const bs = Math.min(110, 100 * (VW * 0.84) / w100) * s, ss = bs * 0.95;
  ctx.save();
  ctx.globalAlpha = cl(t / 0.6, 0, 1);
  ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(45,74,107,.25)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 2;
  ctx.fillStyle = '#fff'; ctx.font = '400 ' + ss + 'px ' + FONT_SCRIPT;
  ctx.fillText('Showers of', VW / 2, Y - bs * 0.55);
  ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#2D4A6B'; ctx.font = '300 ' + bs + 'px ' + FONT_DISPLAY;
  spacedText(ctx, 'BLESSINGS', VW / 2, Y + bs * 0.42, bs * 0.08);
  const name = (userName || '').trim(), sub = ((name ? name + ' \u00B7 ' : '') + YEAR).toUpperCase(), sz = Math.max(20, bs * 0.17);
  ctx.font = '300 ' + sz + 'px ' + FONT_UI; ctx.fillStyle = 'rgba(45,74,107,.85)';
  spacedText(ctx, sub, VW / 2, Y + bs * 1.08, sz * 0.3);
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'right'; ctx.textBaseline = 'bottom'; ctx.fillStyle = 'rgba(45,74,107,.5)'; ctx.font = '12px ' + FONT_UI;
  ctx.fillText('Ruecode', VW - 14, VH - 10);
  ctx.restore();
}

function renderVideoFrame(ctx, t, items, slots, VW, VH) {
  drawSky(ctx, t, VW, VH);
  items.forEach((it, k) => drawSlot(ctx, slots[k], it.m, COLORS[it.m], false));        // empty garden places
  const dw = VW * 0.46, dh = dw * 1.3235, lanes = [VW * 0.27, VW * 0.73], T0 = VID.INTRO || 0;
  items.forEach((it, k) => {
    const p = Math.max(0, Math.min(1, (t - T0 - k * VID.SPACING) / VID.FALL));
    if (p <= 0 || p >= 1) return;
    const q = dropPose(p, lanes[k % 2], slots[k], dw, dh, VH);
    const w = dw * q.sc, h = dh * q.sc, x = q.cx - w / 2, y = q.top + dh / 2 - h / 2;
    ctx.save(); ctx.globalAlpha = q.op;
    paintDrop(ctx, x, y, w, h, COLORS[it.m], it.photo);
    drawDropText(ctx, x, y, w, h, it.b, it.m, !!it.photo);
    ctx.restore();
  });
  items.forEach((it, k) => { if (t >= T0 + k * VID.SPACING + VID.FALL) drawSlot(ctx, slots[k], it.m, COLORS[it.m], true); });
  drawVideoHeader(ctx, VW, VH, t);
}

/* ---------- Recording: steady timer, 1-second pieces, and a retry if the browser's recorder gives up early ---------- */
/* Frame timer for recording: a Worker keeps ticking when the tab is covered, but some phone
   browsers (and in-app WebViews) block or throttle blob workers, which used to leave the
   recording stuck at 0% forever. Fall back to setInterval if the worker errors or goes quiet. */
function startFrameTicker(intervalMs, onTick) {
  let worker = null, interval = null, stopped = false, watchdog = null;
  const armWatchdog = ms => { clearTimeout(watchdog); watchdog = setTimeout(fallback, ms); };
  function fallback() {
    if (stopped || interval) return;
    if (worker) { try { worker.terminate(); } catch (e) {} worker = null; }
    interval = setInterval(onTick, intervalMs);
  }
  const stop = () => {
    if (stopped) return; stopped = true;
    clearTimeout(watchdog); clearInterval(interval); interval = null;
    if (worker) { try { worker.postMessage(0); } catch (e) {} try { worker.terminate(); } catch (e) {} worker = null; }
  };
  try {
    worker = new Worker(URL.createObjectURL(new Blob(['let id;onmessage=e=>{clearInterval(id);if(e.data>0)id=setInterval(()=>postMessage(0),e.data)}'], { type: 'text/javascript' })));
    worker.onmessage = () => { onTick(); armWatchdog(2500); };   // ticks keep resetting the watchdog
    worker.onerror = fallback;
    worker.postMessage(intervalMs);
  } catch (e) { fallback(); }
  if (worker) armWatchdog(1500);   // no tick within 1.5s (blocked/throttled worker) -> plain timer
  return stop;
}

async function recordOnce(items, tier, onProgress) {
  const VW = VID.W, VH = VID.H, FPS = tier.fps;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(VW * tier.k); canvas.height = Math.round(VH * tier.k);   // smaller picture on the retry, same layout
  const ctx = canvas.getContext('2d');
  const slots = computeSlots(items.length, VW, VH);
  const total = VID.INTRO + (items.length - 1) * VID.SPACING + VID.FALL + 2.8;
  const mime = videoMime();
  const videoTracks = [...canvas.captureStream(FPS).getVideoTracks()];
  const tracks = [...videoTracks];
  const wasMuted = muted;
  try { Music.mute(false); Music.level(1); Music.start(); const at = musicSel.type === 'none' ? null : Music.videoTrack(); if (at) tracks.push(at); } catch (e) {}   // no silent audio track when No music was chosen: some phone recorders reject the mix
  const opts = { videoBitsPerSecond: tier.bps };
  if (mime) opts.mimeType = mime;
  let rec;
  try { rec = new MediaRecorder(new MediaStream(tracks), opts); }
  catch (e) {   // some phone browsers throw for the requested mime/audio combination: retry plain, then video-only
    try { rec = new MediaRecorder(new MediaStream(tracks)); }
    catch (e2) { rec = new MediaRecorder(new MediaStream(videoTracks)); }
  }
  videoRec = rec;
  const chunks = [];
  let ending = false, failed = false;
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.onerror = () => { failed = true; };
  const stopped = new Promise(res => { rec.onstop = () => { if (!ending) failed = true; res(); }; });   // stopped before the end = failed
  const draw = t => { ctx.setTransform(tier.k, 0, 0, tier.k, 0, 0); renderVideoFrame(ctx, t, items, slots, VW, VH); };
  draw(0);
  rec.start(1000);                                                          // save a piece every second
  const started = performance.now();
  let stopTicker = () => {};
  await new Promise(resolve => {                                            // worker timer when available (keeps going if the tab is covered), plain timer otherwise
    let last = 0;
    stopTicker = startFrameTicker(1000 / FPS, () => {
      if (videoCancelled || failed) { resolve(); return; }
      const now = performance.now();
      if (now - last < 800 / FPS) return;
      last = now;
      const t = (now - started) / 1000;
      draw(Math.min(t, total));
      if (onProgress) onProgress(Math.min(1, t / total));
      if (t >= total) resolve();
    });
  });
  stopTicker();
  ending = true;
  if (rec.state !== 'inactive') { try { rec.requestData(); rec.stop(); } catch (e) {} }
  await stopped;
  videoRec = null;
  try { Music.mute(wasMuted); Music.level(0.3); } catch (e) {}
  const type = rec.mimeType || mime || 'video/webm';   // the recorder's actual container (it may normalise or fall back)
  return { ok: !failed && !videoCancelled, blob: new Blob(chunks, { type }), type, ext: type.indexOf('mp4') >= 0 ? 'mp4' : 'webm' };
}

async function renderShowerVideo(items, onProgress) {
  try { await document.fonts.ready; } catch (e) {}
  try { await document.fonts.load("16px 'Great Vibes'"); } catch (e) {}
  try { await document.fonts.load('34px "Cormorant Garamond"'); } catch (e) {}
  for (const it of items) {
    it.photo = null;
    if (it.b.photos && it.b.photos[0]) { try { it.photo = await createImageBitmap(it.b.photos[0]); } catch (e) {} }
  }
  const n = items.length;                                                   // 1 minute, plus up to VID.EXTRA seconds when there is more to read or see
  const shown = it => (it.b.word || it.b.text || '').length;
  const extra = items.reduce((sum, it) => sum + Math.min(1.5, shown(it) / 40 * 0.5) + (it.photo ? 1 : 0), 0);
  const target = VID.LENGTH + Math.min(VID.EXTRA, extra);
  VID.SPACING = n > 1 ? Math.max(1.2, Math.min(8, (target - VID.INTRO - VID.FALL - 2.8) / (n - 1))) : 0;
  const secs = VID.INTRO + (n - 1) * VID.SPACING + VID.FALL + 2.8, hint = $('videoHint');
  if (hint) hint.textContent = 'Your video will be about ' + Math.floor(secs / 60) + ':' + String(Math.round(secs % 60)).padStart(2, '0') + '. Keep this page open until it is ready.';
  let out = null;
  const phoneLike = matchMedia('(max-width: 600px)').matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 3;
  const tiers = phoneLike   // phones first try a smaller, lighter recording (desktop settings often stall mobile encoders) and step down if it gives up
    ? [{ k: 0.66, fps: 24, bps: 2e6 }, { k: 0.5, fps: 20, bps: 1.2e6 }, { k: 0.34, fps: 15, bps: 7e5 }]
    : [{ k: 1, fps: 30, bps: 4e6 }, { k: 0.75, fps: 24, bps: 2.5e6 }];
  for (const tier of tiers) {
    try { out = await recordOnce(items, tier, onProgress); }
    catch (e) { out = { ok: false }; }   // a failed attempt (e.g. recorder threw) just moves on to the next, lighter tier
    if (out.ok || videoCancelled) break;
  }
  for (const it of items) { if (it.photo && it.photo.close) { try { it.photo.close(); } catch (e) {} } it.photo = null; }
  if (!out.ok) throw new Error('The recorder stopped early');
  return out;
}

(function () {
  const m = $('videoMeter');
  if (m && m.parentNode) m.parentNode.insertAdjacentHTML('afterend', '<p id="videoHint" style="margin:0 0 6px;font:400 12px/1.4 var(--font-ui);opacity:.8">Keep this page open until your video is ready (about a minute).</p>');
})();
