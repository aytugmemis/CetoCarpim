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
let finished = false;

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

function createQuestions() {
  const seen = new Set();
  const min = level === 'zor' ? 6 : 1;
  const max = ranges[level];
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
  questions = createQuestions();
  index = 0;
  correctCount = 0;
  finished = false;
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
  get('equation').textContent = factorText(left) + ' × ' + factorText(right);
  get('equation').setAttribute('aria-label', left + ' çarpı ' + right);
  get('hint-text').hidden = true;
  get('hint-label').textContent = 'İpucu göster';
  get('hint').setAttribute('aria-expanded', 'false');
  get('feedback').textContent = '';
  delete get('feedback').dataset.state;
  get('next').hidden = true;
  get('answers').replaceChildren(...answerOptions(left, right).map((value, optionIndex) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'answer';
    button.dataset.value = value;
    const letter = document.createElement('span');
    letter.className = 'answer-letter';
    letter.setAttribute('aria-hidden', 'true');
    letter.textContent = 'ABCD'[optionIndex];
    button.append(letter, numberText(value));
    button.addEventListener('click', () => checkAnswer(button, value));
    return button;
  }));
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
  get('next').textContent = index === roundSize - 1 ? 'Sonucu gör →' : 'Sonraki soru →';
  get('next').hidden = false;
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

get('next').addEventListener('click', () => {
  if (!answered || finished) return;
  if (index < roundSize - 1) {
    index++;
    renderQuestion();
    get('equation').focus();
    return;
  }
  finished = true;
  get('question-panel').hidden = true;
  get('result-panel').hidden = false;
  get('result-text').textContent = roundSize + ' sorudan ' + correctCount + ' tanesini doğru cevapladın.';
  get('result-title').focus();
});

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

function showView(focus) {
  const hash = location.hash.slice(1);
  const viewId = ['pratik', 'kurallar', 'ilerleme'].includes(hash) ? hash : 'pratik';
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
