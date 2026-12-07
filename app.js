'use strict';

const roundSize = 10;
const ranges = { kolay: 5, orta: 10, zor: 20 };
const signPatterns = [
  [1, 1], [1, -1], [-1, 1], [-1, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
  [0, 1], [-1, 0]
];
const storageKey = 'carpim-atolyesi-stats-v1';
const get = (id) => document.getElementById(id);
const levelButtons = document.querySelectorAll('[data-level]');
const navLinks = document.querySelectorAll('[data-view]');
let storageAvailable = true;
let stats = readStats();
let level = 'kolay';
let questions = [];
let index = 0;
let correctCount = 0;
let answered = false;
let advanceTimer;
let sound;

function readStats() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Number.isSafeInteger(saved?.total) && Number.isSafeInteger(saved?.correct)
        && saved.correct >= 0 && saved.total >= saved.correct) {
      return saved;
    }
  } catch {
    storageAvailable = false;
  }
  return { total: 0, correct: 0 };
}

function renderStats() {
  get('total-answers').textContent = stats.total.toLocaleString('tr');
  get('total-correct').textContent = stats.correct.toLocaleString('tr');
  get('accuracy').textContent = stats.total
    ? (stats.correct / stats.total).toLocaleString('tr', { style: 'percent' })
    : '—';
  get('storage-note').textContent = storageAvailable
    ? 'Sonuçların bu tarayıcıda saklanır.'
    : 'Bu tarayıcı sonuçları yalnızca bu oturumda gösteriyor.';
}

function randomInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(0, i);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function createQuestions(difficulty) {
  const seen = new Set();
  const min = difficulty === 'zor' ? 6 : 1;
  const max = ranges[difficulty];
  return shuffle([...signPatterns]).map(([leftSign, rightSign]) => {
    let left;
    let right;
    let key;
    do {
      left = leftSign * randomInt(min, max);
      right = rightSign * randomInt(min, max);
      key = [Math.min(left, right), Math.max(left, right)].join(',');
    } while (seen.has(key));
    seen.add(key);
    return { left, right };
  });
}

function numberText(number) {
  return String(number).replace('-', '−');
}

function factorText(factor) {
  return factor < 0 ? '(' + numberText(factor) + ')' : numberText(factor);
}

function answerOptions(left, right) {
  const product = left * right;
  const amount = Math.abs(product) || Math.abs(left || right);
  const sign = product < 0 ? -1 : 1;
  return shuffle(product === 0
    ? [0, amount, -amount, amount + 1]
    : [product, -product, product + sign, product - sign]);
}

function startRound() {
  clearTimeout(advanceTimer);
  questions = createQuestions(level);
  index = 0;
  correctCount = 0;
  for (const button of levelButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.level === level));
  }
  get('result-panel').hidden = true;
  get('question-panel').hidden = false;
  get('round-correct').textContent = '0';
  renderQuestion();
}

function renderQuestion() {
  answered = false;
  const { left, right } = questions[index];
  get('question-count').textContent = 'SORU ' + (index + 1) + ' / ' + roundSize;
  get('round-progress').value = index;
  get('hint-text').hidden = true;
  get('hint-label').textContent = 'İpucu göster';
  get('hint').setAttribute('aria-expanded', 'false');
  get('feedback').textContent = '';
  delete get('feedback').dataset.state;
  renderChoices('equation', 'answers', { left, right }, checkAnswer);
}

function renderChoices(equationId, answersId, { left, right }, onAnswer) {
  get(equationId).textContent = factorText(left) + ' × ' + factorText(right);
  get(equationId).setAttribute('aria-label', left + ' çarpı ' + right);
  get(answersId).replaceChildren(...answerOptions(left, right).map((value, optionIndex) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'answer';
    button.dataset.value = value;
    const letter = document.createElement('span');
    letter.className = 'answer-letter';
    letter.setAttribute('aria-hidden', 'true');
    letter.textContent = 'ABCD'[optionIndex];
    button.append(letter, numberText(value));
    button.addEventListener('click', () => onAnswer(button, value));
    return button;
  }));
}

function playTransition(isCorrect) {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    sound ??= new Audio();
    const context = sound;
    context.resume().then(() => {
      const now = context.currentTime;
      const tone = context.createOscillator();
      const volume = context.createGain();
      tone.frequency.setValueAtTime(isCorrect ? 470 : 300, now);
      tone.frequency.exponentialRampToValueAtTime(isCorrect ? 710 : 215, now + .12);
      volume.gain.setValueAtTime(.0001, now);
      volume.gain.exponentialRampToValueAtTime(.09, now + .016);
      volume.gain.exponentialRampToValueAtTime(.0001, now + .15);
      tone.connect(volume).connect(context.destination);
      tone.start(now);
      tone.stop(now + .16);
    }).catch(() => {});
  } catch {
    // Sound availability does not affect play.
  }
}

function ruleFor(left, right) {
  if (left === 0 || right === 0) return 'Sıfırla çarpılan her sayı sıfır olur.';
  if (Math.sign(left) === Math.sign(right)) return 'İşaretler aynı olduğunda sonuç pozitiftir.';
  return 'İşaretler farklı olduğunda sonuç negatiftir.';
}

function checkAnswer(button, value) {
  if (answered) return;
  answered = true;
  const { left, right } = questions[index];
  const product = left * right;
  const isCorrect = value === product;
  stats.total++;
  if (isCorrect) {
    stats.correct++;
    correctCount++;
  } else {
    button.dataset.status = 'wrong';
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(stats));
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
  for (const answer of get('answers').children) {
    answer.setAttribute('aria-disabled', 'true');
    if (Number(answer.dataset.value) === product) answer.dataset.status = 'correct';
  }
  get('round-correct').textContent = correctCount;
  get('round-progress').value = index + 1;
  const feedback = get('feedback');
  feedback.dataset.state = isCorrect ? 'correct' : 'wrong';
  feedback.textContent = (isCorrect ? 'Doğru! ' : 'Doğru cevap ' + numberText(product) + '. ') + ruleFor(left, right);
  playTransition(isCorrect);
  advanceTimer = setTimeout(advancePractice, isCorrect ? 480 : 1250);
  renderStats();
}

get('hint').addEventListener('click', () => {
  const { left, right } = questions[index];
  const hint = get('hint-text');
  hint.textContent = ruleFor(left, right) + (left && right
    ? ' Şimdi ' + Math.abs(left) + ' ile ' + Math.abs(right) + ' sayılarını çarp.'
    : '');
  hint.hidden = !hint.hidden;
  get('hint').setAttribute('aria-expanded', String(!hint.hidden));
  get('hint-label').textContent = hint.hidden ? 'İpucu göster' : 'İpucunu gizle';
});

function advancePractice() {
  const isVisible = !get('pratik').hidden;
  if (index < roundSize - 1) {
    index++;
    renderQuestion();
    if (isVisible) get('equation').focus({ preventScroll: true });
    return;
  }
  get('question-panel').hidden = true;
  get('result-panel').hidden = false;
  get('result-text').textContent = roundSize + ' sorudan ' + correctCount + ' tanesini doğru cevapladın.';
  if (isVisible) get('result-title').focus();
}

get('restart').addEventListener('click', () => {
  startRound();
  get('equation').focus();
});

for (const button of levelButtons) {
  button.addEventListener('click', () => {
    const newLevel = button.dataset.level;
    if (newLevel === level) return;
    level = newLevel;
    startRound();
  });
}

const duelRoundMs = 60_000;
let duelScores = [0, 0];
let duelPlayer = 0;
let duelPhase = 'ready';
let duelDeadline = 0;
let duelTimer;
let duelQuestions = [];

function updateDuelScores() {
  get('score-one').textContent = duelScores[0];
  get('score-two').textContent = duelScores[1];
}

function showDuelMessage(message, buttonLabel, focus = true) {
  get('duel-play').hidden = true;
  get('duel-intermission').hidden = false;
  get('duel-status').textContent = message;
  get('duel-start').textContent = buttonLabel;
  if (focus && !get('duello').hidden) get('duel-status').focus();
}

function finishDuelTurn() {
  clearInterval(duelTimer);
  if (duelPlayer === 0) {
    duelPhase = 'ready';
    duelPlayer = 1;
    showDuelMessage('Sıra 2. oyuncuda!', '2. oyuncuyu başlat');
    return;
  }
  duelPhase = 'finished';
  const [first, second] = duelScores;
  const result = first === second ? 'Berabere!' : (first > second ? '1.' : '2.') + ' oyuncu kazandı!';
  showDuelMessage(result, 'Yeniden oyna');
}

function updateDuelTime() {
  const remaining = duelDeadline - Date.now();
  get('duel-time').textContent = Math.max(0, Math.ceil(remaining / 1000)) + ' sn';
  if (remaining <= 0) finishDuelTurn();
}

function renderDuelQuestion() {
  if (duelQuestions.length === 0) duelQuestions = createQuestions('orta');
  const question = duelQuestions.shift();
  renderChoices('duel-equation', 'duel-answers', question, (button, value) => {
    if (duelPhase !== 'playing' || !button.isConnected) return;
    if (Date.now() >= duelDeadline) {
      finishDuelTurn();
      return;
    }
    const product = question.left * question.right;
    const isCorrect = value === product;
    if (isCorrect) duelScores[duelPlayer]++;
    updateDuelScores();
    const feedback = get('duel-feedback');
    feedback.dataset.state = isCorrect ? 'correct' : 'wrong';
    feedback.textContent = isCorrect ? 'Doğru! +1 puan' : 'Doğru cevap ' + numberText(product) + '.';
    playTransition(isCorrect);
    renderDuelQuestion();
  });
  get('duel-equation').focus({ preventScroll: true });
}

get('duel-start').addEventListener('click', () => {
  if (duelPhase === 'finished') {
    duelScores = [0, 0];
    duelPlayer = 0;
    updateDuelScores();
  }
  duelPhase = 'playing';
  duelDeadline = Date.now() + duelRoundMs;
  duelQuestions = [];
  get('duel-intermission').hidden = true;
  get('duel-play').hidden = false;
  get('duel-player').textContent = (duelPlayer + 1) + '. OYUNCU';
  get('duel-feedback').textContent = '';
  delete get('duel-feedback').dataset.state;
  updateDuelTime();
  duelTimer = setInterval(updateDuelTime, 100);
  renderDuelQuestion();
});

function showView(focus) {
  const hash = location.hash.slice(1);
  const viewId = ['pratik', 'duello', 'kurallar', 'ilerleme'].includes(hash) ? hash : 'baslangic';
  if (viewId !== 'duello' && duelPhase === 'playing') {
    clearInterval(duelTimer);
    duelPhase = 'ready';
    duelScores[duelPlayer] = 0;
    updateDuelScores();
    const player = (duelPlayer + 1) + '. oyuncu';
    showDuelMessage(player + ' hazır mı?', player + 'yu başlat', false);
  }
  for (const section of document.querySelectorAll('.view')) section.hidden = section.id !== viewId;
  for (const link of navLinks) {
    if (link.dataset.view === viewId) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (focus && viewId === 'pratik') get('main').scrollIntoView();
  if (focus && viewId !== 'pratik') get(viewId).querySelector('h1').focus();
}

get('install').addEventListener('click', () => get('install-dialog').showModal());
document.querySelector('.skip').addEventListener('click', (event) => {
  event.preventDefault();
  get('main').focus();
});
window.addEventListener('hashchange', () => showView(true));
renderStats();
startRound();
showView(false);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error) => {
    console.warn('Çevrimdışı kullanım başlatılamadı.', error);
  });
}
