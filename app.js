'use strict';

const roundSize = 10;
const maxStrengthLevel = 100;
const xpCurveUnit = 10;
const masterUnlockXP = xpCurveUnit * maxStrengthLevel * (maxStrengthLevel - 1);
const streakXP = 3;
const timedRoundMs = 60_000;
const armTileSize = 240;
const armForms = [
  { level: 1, name: 'İnce Pati' },
  { level: 3, name: 'Kaslı Pati' },
  { level: 10, name: 'Tüylü Pati' },
  { level: 25, name: 'Mavi Bileklik' },
  { level: 45, name: 'Altın Rozet' },
  { level: 65, name: 'Çift Şerit' },
  { level: 85, name: 'Çanlı Pati' },
  { level: 100, name: 'Usta Pati' }
];
const armAtlas = new Image();
const ranges = { kolay: 5, orta: 10, zor: 20 };
const difficultyXP = { kolay: 10, orta: 16, zor: 25 };
const signPatterns = [
  [1, 1], [1, -1], [-1, 1], [-1, -1],
  [1, 1], [1, -1], [-1, 1], [-1, -1],
  [0, 1], [-1, 0]
];
const storageKey = 'carpim-atolyesi-stats-v1';
const get = (id) => document.getElementById(id);
const levelButtons = document.querySelectorAll('[data-level]');
const navLinks = document.querySelectorAll('[data-view]');
const fullscreenButtons = document.querySelectorAll('[data-fullscreen]');
let storageAvailable = true;
let stats = readStats();
let level = 'kolay';
let questions = [];
let index = 0;
let practiceScore = newScore();
let answered = false;
let advanceTimer;
let sound;
let strengthLevel;
let fullscreenView = '';
let nativeFullscreen = false;

function armFormIndex(level) {
  return armForms.findLastIndex(form => level >= form.level);
}

function drawArmForm(canvas, level) {
  if (!armAtlas.naturalWidth) return false;
  const context = canvas.getContext('2d');
  if (!context) return false;
  const formIndex = armFormIndex(level);
  const form = armForms[formIndex];
  const nextLevel = armForms[formIndex + 1]?.level ?? maxStrengthLevel + 1;
  const thickness = 28 * (level - form.level) / Math.max(1, nextLevel - form.level - 1);
  const size = armTileSize;
  const sourceX = (formIndex % 4) * size;
  const sourceY = Math.floor(formIndex / 4) * size;
  context.clearRect(0, 0, size, size);
  if (thickness === 0) {
    context.drawImage(armAtlas, sourceX, sourceY, size, size, 0, 0, size, size);
  } else {
    // Stretch each column around the biceps while holding the fist and elbow in place.
    const upper = 84;
    const center = 153;
    context.drawImage(armAtlas, sourceX, sourceY, size, upper, 0, 0, size, upper);
    for (let x = 0; x < size; x++) {
      const distance = (x / size - .28) / .29;
      const lifted = center - thickness * Math.exp(-distance * distance);
      context.drawImage(armAtlas, sourceX + x, sourceY + upper, 1, center - upper, x, upper, 1, lifted - upper);
      context.drawImage(armAtlas, sourceX + x, sourceY + center, 1, size - center, x, lifted, 1, size - lifted);
    }
  }
  canvas.toggleAttribute('data-slim', formIndex === 0);
  canvas.setAttribute('aria-label', form.name + ', seviye ' + level);
  return true;
}

function renderArm(level) {
  const art = get('arm-form');
  const rendered = drawArmForm(art, level);
  art.hidden = !rendered;
  get('arm-slim').hidden = rendered || level >= 3;
  get('arm-strong').hidden = rendered || level < 3;
  get('strength-form-name').textContent = armForms[armFormIndex(level)].name;
}

function readStats() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Number.isSafeInteger(saved?.total) && Number.isSafeInteger(saved?.correct)
        && saved.correct >= 0 && saved.total >= saved.correct) {
      // The legacy curve used correct answers as its unit. Preserve its level and progress.
      const xp = Number.isSafeInteger(saved.xp) && saved.xp >= 0
        ? saved.xp
        : Math.min(saved.correct * xpCurveUnit, Number.MAX_SAFE_INTEGER);
      return { ...saved, xp };
    }
  } catch {
    storageAvailable = false;
  }
  return { total: 0, correct: 0, xp: 0 };
}

function renderStats() {
  get('total-answers').textContent = stats.total.toLocaleString('tr');
  get('total-correct').textContent = stats.correct.toLocaleString('tr');
  get('total-wrong').textContent = (stats.total - stats.correct).toLocaleString('tr');
  get('accuracy').textContent = stats.total
    ? (stats.correct / stats.total).toLocaleString('tr', { style: 'percent' })
    : '—';
  get('storage-note').textContent = storageAvailable
    ? 'Sonuçların bu tarayıcıda saklanır.'
    : 'Bu tarayıcı sonuçları yalnızca bu oturumda gösteriyor.';
}

function renderStrength(announce = false) {
  const units = stats.xp / xpCurveUnit;
  const level = Math.min(maxStrengthLevel, Math.floor((1 + Math.sqrt(1 + 4 * units)) / 2));
  const progress = stats.xp - xpCurveUnit * level * (level - 1);
  const goal = 2 * xpCurveUnit * level;
  const unlocked = level === maxStrengthLevel;
  const phase = unlocked ? maxStrengthLevel - 1 : level - 1 + progress / goal;
  const growth = .34 * (1 - Math.exp(-phase / 7)) + .66 * phase / (maxStrengthLevel - 1);
  const panel = get('strength');
  panel.style.setProperty('--arm-growth', growth);
  if (level !== strengthLevel) renderArm(level);
  get('strength-level').textContent = 'Seviye ' + level;
  get('strength-xp-total').textContent = stats.xp.toLocaleString('tr') + ' XP';
  get('strength-progress').max = goal;
  get('strength-progress').value = unlocked ? goal : progress;
  get('strength-detail').hidden = unlocked;
  get('strength-detail').textContent = progress.toLocaleString('tr') + ' / ' + goal.toLocaleString('tr') + ' XP · Sonraki seviye';
  get('strength-unlock').hidden = !unlocked;
  get('master-badge').hidden = unlocked;
  get('master-mode-detail').textContent = unlocked ? 'Tek oyuncu · 60 saniye · Zor' : 'Pati kuvveti 100. seviyede açılır';
  get('master-lock').hidden = unlocked;
  get('master-game').hidden = !unlocked;
  get('master-fullscreen').hidden = !unlocked;
  const remaining = Math.max(0, masterUnlockXP - stats.xp);
  get('master-requirement').textContent = '100. seviyeye ulaşmak için ' + remaining.toLocaleString('tr') + ' XP kaldı.';
  if (announce && level > strengthLevel) {
    get('strength-announcement').textContent = unlocked ? '100. seviye! Usta Turu açıldı.' : 'Pati kuvveti seviye ' + level + ' oldu!';
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      panel.animate(
        [{ boxShadow: '0 0 0 #d695ff00' }, { boxShadow: '0 0 26px #d695ffa0' }, { boxShadow: '0 0 0 #d695ff00' }],
        { duration: 760, easing: 'ease-out' }
      );
    }
  }
  strengthLevel = level;
}

function setFullscreenView(view) {
  fullscreenView = view;
  document.documentElement.classList.toggle('game-fullscreen', Boolean(view));
  for (const button of fullscreenButtons) {
    button.textContent = button.dataset.fullscreen === view ? 'Tam ekrandan çık' : 'Tam ekran';
  }
}

function exitGameFullscreen() {
  setFullscreenView('');
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}

for (const button of fullscreenButtons) {
  button.addEventListener('click', async () => {
    if (fullscreenView) {
      exitGameFullscreen();
      return;
    }
    setFullscreenView(button.dataset.fullscreen);
    window.scrollTo(0, 0);
    // The expanded layout also works on iPhones and in standalone mode.
    if (!document.fullscreenEnabled || navigator.standalone) return;
    try {
      await document.documentElement.requestFullscreen();
      if (!fullscreenView && document.fullscreenElement) await document.exitFullscreen();
    } catch {
      // Keep the expanded layout if browser fullscreen is unavailable.
    }
  });
}

document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement === document.documentElement) {
    nativeFullscreen = true;
  } else if (nativeFullscreen) {
    nativeFullscreen = false;
    setFullscreenView('');
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && fullscreenView && !document.fullscreenElement) exitGameFullscreen();
});

function newScore() {
  return { points: 0, correct: 0, wrong: 0, streak: 0, bestStreak: 0 };
}

function scoreAnswer(score, isCorrect) {
  if (!isCorrect) {
    score.wrong++;
    score.streak = 0;
    return 0;
  }
  score.correct++;
  score.streak++;
  score.bestStreak = Math.max(score.bestStreak, score.streak);
  const gained = 10 + 5 * (score.streak - 1);
  score.points += gained;
  return gained;
}

function renderScore(id, score, gained = 0) {
  const panel = get(id);
  for (const stat of panel.querySelectorAll('[data-stat]')) {
    stat.textContent = score[stat.dataset.stat];
  }
  const effect = panel.querySelector('.combo-effect');
  effect.replaceChildren();
  if (gained <= 10) return;
  const burst = document.createElement('span');
  const bell = document.createElement('span');
  bell.className = 'bell';
  burst.className = 'combo-burst';
  burst.append(bell, score.streak + '’li seri · +' + gained + ' puan');
  effect.append(burst);
  burst.addEventListener('animationend', () => burst.remove(), { once: true });
}

function answerFeedback(isCorrect, product, gained, streak) {
  if (!isCorrect) return 'Doğru cevap ' + numberText(product) + '.';
  if (streak > 1) return streak + '’li seri! +' + gained + ' puan.';
  return 'Doğru! +' + gained + ' puan.';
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
  practiceScore = newScore();
  for (const button of levelButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.level === level));
  }
  get('result-panel').hidden = true;
  get('question-panel').hidden = false;
  renderScore('practice-score', practiceScore);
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

function playTransition(isCorrect, streak) {
  try {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    sound ??= new Audio();
    const context = sound;
    context.resume().then(() => {
      const combo = streak > 1;
      const notes = combo ? [659, 880, streak >= 4 ? 1319 : 1047] : [isCorrect ? 880 : 320];
      for (const [index, frequency] of notes.entries()) {
        const now = context.currentTime + index * .07;
        const tone = context.createOscillator();
        const volume = context.createGain();
        tone.type = isCorrect ? 'triangle' : 'sine';
        tone.frequency.setValueAtTime(frequency, now);
        if (!isCorrect) tone.frequency.exponentialRampToValueAtTime(215, now + .12);
        volume.gain.setValueAtTime(.0001, now);
        volume.gain.exponentialRampToValueAtTime(isCorrect ? .065 : .09, now + .012);
        volume.gain.exponentialRampToValueAtTime(.0001, now + .15);
        tone.connect(volume).connect(context.destination);
        tone.start(now);
        tone.stop(now + .16);
      }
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
  const gained = scoreAnswer(practiceScore, isCorrect);
  let earnedXP = 0;
  stats.total++;
  if (isCorrect) {
    stats.correct++;
    earnedXP = difficultyXP[level] + streakXP * (practiceScore.streak - 1);
    stats.xp = Math.min(stats.xp + earnedXP, Number.MAX_SAFE_INTEGER);
    renderStrength(true);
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
  renderScore('practice-score', practiceScore, gained);
  get('round-progress').value = index + 1;
  const feedback = get('feedback');
  feedback.dataset.state = isCorrect ? 'correct' : 'wrong';
  feedback.textContent = answerFeedback(isCorrect, product, gained, practiceScore.streak)
    + (earnedXP ? ' +' + earnedXP + ' XP. ' : ' ') + ruleFor(left, right);
  playTransition(isCorrect, practiceScore.streak);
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
  get('result-text').textContent = 'En iyi serin ' + practiceScore.bestStreak + ' doğru cevap.';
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

let timedTurn = null;

function stopTimedTurn() {
  clearInterval(timedTurn.timer);
  timedTurn = null;
}

function updateTimedTurn(turn) {
  if (timedTurn !== turn) return false;
  const remaining = Math.max(0, turn.deadline - Date.now());
  const label = Math.ceil(remaining / 1000) + ' sn';
  const timer = get(turn.prefix + '-time');
  if (timer.textContent !== label) timer.textContent = label;
  if (remaining > 0) return true;
  stopTimedTurn();
  turn.onFinish();
  return false;
}

function renderTimedQuestion(turn) {
  const { prefix, difficulty, score, scoreId } = turn;
  if (turn.questions.length === 0) turn.questions = createQuestions(difficulty);
  const question = turn.questions.shift();
  renderChoices(prefix + '-equation', prefix + '-answers', question, (button, value) => {
    if (timedTurn !== turn || !button.isConnected || !updateTimedTurn(turn)) return;
    const product = question.left * question.right;
    const isCorrect = value === product;
    const gained = scoreAnswer(score, isCorrect);
    renderScore(scoreId, score, gained);
    const feedback = get(prefix + '-feedback');
    feedback.dataset.state = isCorrect ? 'correct' : 'wrong';
    feedback.textContent = isCorrect
      ? answerFeedback(true, product, gained, score.streak)
      : 'Önceki sorunun cevabı ' + numberText(product) + '.';
    playTransition(isCorrect, score.streak);
    renderTimedQuestion(turn);
  });
  get(prefix + '-equation').focus({ preventScroll: true });
}

function startTimedTurn(config) {
  if (timedTurn) return;
  const turn = { ...config, questions: [], deadline: Date.now() + timedRoundMs };
  timedTurn = turn;
  const feedback = get(turn.prefix + '-feedback');
  feedback.textContent = '';
  delete feedback.dataset.state;
  updateTimedTurn(turn);
  turn.timer = setInterval(() => updateTimedTurn(turn), 100);
  renderTimedQuestion(turn);
}

let duelScores = [newScore(), newScore()];
let duelPlayer = 0;
let duelPhase = 'ready';

function updateDuelScores() {
  for (const [index, score] of duelScores.entries()) {
    const id = 'duel-score-' + (index + 1);
    renderScore(id, score);
    get(id).toggleAttribute('data-active', duelPhase === 'playing' && duelPlayer === index);
  }
}

function showDuelMessage(message, buttonLabel, focus = true) {
  get('duel-play').hidden = true;
  get('duel-intermission').hidden = false;
  get('duel-status').textContent = message;
  get('duel-start').textContent = buttonLabel;
  if (focus && !get('duello').hidden) get('duel-status').focus();
}

function finishDuelTurn() {
  if (duelPlayer === 0) {
    duelPhase = 'ready';
    duelPlayer = 1;
    updateDuelScores();
    showDuelMessage('Sıra 2. oyuncuda!', '2. oyuncuyu başlat');
    return;
  }
  duelPhase = 'finished';
  updateDuelScores();
  const [first, second] = duelScores.map(score => score.points);
  const result = first === second ? 'Berabere!' : (first > second ? '1.' : '2.') + ' oyuncu kazandı!';
  showDuelMessage(result, 'Yeniden oyna');
}

get('duel-start').addEventListener('click', () => {
  if (timedTurn) return;
  if (duelPhase === 'finished') {
    duelScores = [newScore(), newScore()];
    duelPlayer = 0;
  }
  duelPhase = 'playing';
  updateDuelScores();
  get('duel-intermission').hidden = true;
  get('duel-play').hidden = false;
  get('duel-player').textContent = (duelPlayer + 1) + '. OYUNCU';
  startTimedTurn({
    prefix: 'duel', difficulty: 'orta', score: duelScores[duelPlayer],
    scoreId: 'duel-score-' + (duelPlayer + 1), onFinish: finishDuelTurn
  });
});

function showMasterMessage(status, buttonLabel) {
  get('master-play').hidden = true;
  get('master-ready').hidden = false;
  get('master-status').textContent = status;
  get('master-start').textContent = buttonLabel;
}

get('master-start').addEventListener('click', () => {
  if (strengthLevel < maxStrengthLevel || timedTurn) return;
  const score = newScore();
  renderScore('master-score', score);
  get('master-score').hidden = false;
  get('master-ready').hidden = true;
  get('master-play').hidden = false;
  startTimedTurn({
    prefix: 'master', difficulty: 'zor', score, scoreId: 'master-score',
    onFinish() {
      showMasterMessage('Süre doldu!', 'Yeniden oyna');
      get('master-status').focus();
    }
  });
});

function showView(focus) {
  const hash = location.hash.slice(1);
  const viewId = ['pratik', 'duello', 'usta', 'kurallar', 'ilerleme'].includes(hash) ? hash : 'baslangic';
  if (fullscreenView && fullscreenView !== viewId) exitGameFullscreen();
  if (viewId !== 'duello' && duelPhase === 'playing') {
    stopTimedTurn();
    duelPhase = 'ready';
    duelScores[duelPlayer] = newScore();
    updateDuelScores();
    const player = (duelPlayer + 1) + '. oyuncu';
    showDuelMessage(player + ' hazır mı?', player + 'yu başlat', false);
  }
  if (viewId !== 'usta' && timedTurn?.prefix === 'master') {
    stopTimedTurn();
    get('master-score').hidden = true;
    showMasterMessage('Hazır mısın?', 'Usta turunu başlat');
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
armAtlas.addEventListener('load', () => renderArm(strengthLevel));
armAtlas.src = './carpim-atolyesi-pati-formlari.webp';
get('xp-rates').textContent = 'Kolay ' + difficultyXP.kolay + ' · Orta ' + difficultyXP.orta + ' · Zor ' + difficultyXP.zor + ' XP';
get('xp-streak-rule').textContent = 'Seride her ardışık doğru bir öncekinden ' + streakXP + ' XP daha fazla kazandırır.';
renderStats();
renderStrength();
startRound();
showView(false);

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error) => {
    console.warn('Çevrimdışı kullanım başlatılamadı.', error);
  });
}
