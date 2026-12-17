const A = (name, desc, steps) => ({ name, desc, steps: steps.split('|') });
const ALGOS = [
  A('Linear search', 'Find a value by checking items one by one.', 'Take the list and the target value|Start at the first element|Compare the current element with the target|If they match, return its position|Otherwise move to the next element|If the list ends, report not found'),
  A('Binary search', 'Find a value in a sorted list.', 'Set low to the start and high to the end|Check that low is not greater than high|Find the middle index|If the middle value is the target, return it|If the target is smaller, move high left, else move low right|Repeat from the low and high check'),
  A('Bubble sort', 'Sort a list by swapping neighbours.', 'Start with the first pair of elements|Compare the two neighbours|Swap them if they are in the wrong order|Move to the next pair until the pass ends|Repeat full passes until no swap happens'),
  A('Selection sort', 'Sort by picking the smallest each time.', 'Start at the first position|Assume this element is the smallest|Scan the rest to find a smaller element|Swap the smallest with the current position|Move to the next position and repeat'),
  A('Insertion sort', 'Sort by inserting into the sorted part.', 'Treat the first element as sorted|Pick the next element as the key|Shift larger sorted elements to the right|Insert the key into the empty place|Repeat until no elements remain'),
  A('Factorial (iterative)', 'Compute n! using a loop.', 'Read the number n|Set result to 1|Loop i from 1 to n|Multiply result by i inside the loop|Return result after the loop'),
  A('Euclid\'s GCD', 'Greatest common divisor of two numbers.', 'Take two numbers a and b|If b is 0, return a as the GCD|Compute r = a mod b|Set a = b and b = r|Go back to the zero check'),
  A('Bracket matching', 'Check brackets using a stack.', 'Create an empty stack|Read the next character|Push it if it is an opening bracket|For a closing bracket, pop and compare the pair|Repeat until the string ends|The string is balanced if the stack is empty'),
  A('Breadth-first search', 'Visit a graph level by level.', 'Put the start node in a queue|Mark the start node as visited|Remove the front node from the queue|Add its unvisited neighbours to the queue|Mark those neighbours as visited|Repeat until the queue is empty')
];
const LEVELS = {
  easy: { rounds: 4, time: 80, hints: 3 },
  medium: { rounds: 5, time: 60, hints: 2 },
  hard: { rounds: 6, time: 45, hints: 1 }
};

const $ = id => document.getElementById(id);
let S, timer, token = 0, soundOn = true, audio, dragFrom = null;

function fresh(level = $('level').value) {
  return { level, cfg: LEVELS[level], score: 0, lives: 3, streak: 0, round: 0, won: 0,
    deck: shuffle([...ALGOS]), algo: null, order: [], fixed: new Set(), selected: null,
    marks: null, hints: LEVELS[level].hints, wrong: 0, timeLeft: 0, locked: true, paused: false };
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function getBest(level) {
  try { return Number(localStorage.getItem('algoRace_best_' + level)) || 0; } catch { return 0; }
}
function saveBest() {
  if (S.score <= getBest(S.level)) return;
  S.newBest = true;
  try { localStorage.setItem('algoRace_best_' + S.level, S.score); } catch {}
}

function beep(freq, duration = 0.12, type = 'sine') {
  if (!soundOn) return;
  try {
    audio = audio || new AudioContext();
    const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + duration);
  } catch {}
}

function say(text, kind = '') {
  $('msg').textContent = text;
  $('msg').className = kind;
}

function updateStats() {
  $('score').textContent = S.score;
  $('best').textContent = Math.max(getBest(S.level), S.score);
  $('round').textContent = `${S.round}/${S.cfg.rounds}`;
  $('lives').textContent = S.lives ? '♥'.repeat(S.lives) : '0';
  $('streak').textContent = S.streak;
  const pct = Math.round(S.won / S.cfg.rounds * 100);
  $('youBar').style.width = $('youText').textContent = pct + '%';
  const idle = S.locked || S.paused;
  $('check').disabled = idle;
  $('hint').disabled = idle || !S.hints;
  $('hint').textContent = `Hint (${S.hints})`;
  $('pause').disabled = S.locked;
  $('pause').textContent = S.paused ? 'Resume' : 'Pause';
}

function updateBot() {
  const used = S.algo ? 1 - S.timeLeft / S.cfg.time : 0;
  $('botBar').style.width = used * 100 + '%';
  $('botBar').classList.toggle('low', !!S.algo && S.timeLeft <= 10);
  $('botText').textContent = Math.ceil(S.timeLeft) + 's';
}

function render() {
  const list = $('steps');
  list.innerHTML = '';
  list.classList.toggle('paused', S.paused);
  S.order.forEach((v, i) => {
    const li = document.createElement('li');
    li.className = 'step';
    li.dataset.i = i;
    li.tabIndex = 0;
    li.draggable = !S.fixed.has(v) && !S.locked;
    if (S.selected === i) li.classList.add('selected');
    if (S.fixed.has(v)) li.classList.add('fixed');
    if (S.marks) li.classList.add(S.marks[i] ? 'right' : 'wrong');
    li.innerHTML = `<span>${i + 1}</span>${S.algo.steps[v]}`;
    list.appendChild(li);
  });
  updateStats();
}

function swap(a, b) {
  if (S.locked || S.paused || S.fixed.has(S.order[a]) || S.fixed.has(S.order[b])) return;
  [S.order[a], S.order[b]] = [S.order[b], S.order[a]];
  S.selected = S.marks = null;
  beep(440, 0.08);
  render();
}

function pick(i) {
  if (S.locked || S.paused || S.fixed.has(S.order[i])) return;
  if (S.selected !== null && S.selected !== i) return swap(S.selected, i);
  S.selected = S.selected === i ? null : i;
  S.marks = null;
  render();
  $('steps').children[i].focus();
}

function nextRound() {
  S.algo = S.deck[S.round];
  S.round++;
  const order = S.algo.steps.map((_, i) => i);
  do { shuffle(order); } while (order.every((v, i) => v === i));
  Object.assign(S, { order, fixed: new Set(), selected: null, marks: null, wrong: 0,
    timeLeft: S.cfg.time, locked: false, paused: false });
  $('name').textContent = S.algo.name;
  $('desc').textContent = S.algo.desc;
  say('Order the steps from first to last.');
  render();
  updateBot();
  clearInterval(timer);
  timer = setInterval(tick, 100);
  if (document.hidden) togglePause();
}

function tick() {
  const before = Math.ceil(S.timeLeft);
  S.timeLeft = Math.max(0, S.timeLeft - 0.1);
  const now = Math.ceil(S.timeLeft);
  if (now < before && now <= 10 && now > 0) beep(900, 0.05);
  updateBot();
  if (S.timeLeft <= 0) roundLost();
}

function checkOrder() {
  if (S.locked || S.paused) return;
  const right = S.order.map((v, i) => v === i);
  S.marks = right;
  S.selected = null;
  if (right.every(Boolean)) {
    const points = Math.max(20, 100 + Math.floor(S.timeLeft * 2) + S.streak * 10 - S.wrong * 15);
    S.score += points;
    S.streak++;
    S.won++;
    say(`Correct! +${points} points`, 'good');
    [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f), i * 110));
    confetti(40);
    endRound(1800);
  } else {
    S.wrong++;
    S.streak = 0;
    S.score = Math.max(0, S.score - 15);
    say(`${right.filter(Boolean).length} of ${right.length} in place. -15 points`, 'bad');
    beep(130, 0.3, 'sawtooth');
    render();
  }
}

function roundLost() {
  S.lives--;
  S.streak = 0;
  S.order.sort((a, b) => a - b);
  S.marks = S.selected = null;
  say('The bot finished first. Here is the correct order.', 'bad');
  beep(110, 0.5, 'sawtooth');
  endRound(3500);
}

function endRound(delay) {
  clearInterval(timer);
  S.locked = true;
  render();
  const mine = token;
  setTimeout(() => {
    if (mine !== token) return;
    if (!S.lives) finish(false);
    else if (S.round === S.cfg.rounds) finish(true);
    else nextRound();
  }, delay);
}

function useHint() {
  if (S.locked || S.paused || !S.hints) return;
  const pos = S.order.findIndex((v, i) => v !== i);
  if (pos < 0) return say('Everything is in place. Press Check order.');
  const from = S.order.indexOf(pos);
  [S.order[pos], S.order[from]] = [S.order[from], S.order[pos]];
  S.fixed.add(pos);
  S.hints--;
  S.score = Math.max(0, S.score - 20);
  S.selected = S.marks = null;
  say(`Step ${pos + 1} is locked in place. -20 points`);
  beep(600);
  render();
}

function togglePause() {
  if (S.locked) return;
  S.paused = !S.paused;
  clearInterval(timer);
  if (!S.paused) timer = setInterval(tick, 100);
  say(S.paused ? 'Paused. Press Resume or P to continue.' : 'Back in the race.');
  render();
}

function showCard(html) {
  $('card').innerHTML = html;
  $('overlay').classList.add('show');
}

function startCard() {
  const level = $('level').value;
  const options = Object.entries(LEVELS).map(([k, c]) =>
    `<label><input type="radio" name="lv" value="${k}" ${k === level ? 'checked' : ''}> ${k[0].toUpperCase() + k.slice(1)}<br>${c.rounds} rounds, ${c.time}s, ${c.hints} hint${c.hints > 1 ? 's' : ''}</label>`).join('');
  showCard(`<h2>Algorithm Race</h2>
    <p>Each round shows the steps of a well-known algorithm in random order. Arrange them before the bot reaches the finish line.</p>
    <ol><li>Click two steps to swap them, or drag one onto another.</li>
    <li>Press Check order. Correct steps turn green, wrong ones red.</li>
    <li>A correct answer scores 100 points, plus 2 per second left and 10 per streak.</li>
    <li>Wrong checks cost 15 points and hints cost 20. Timing out costs a life.</li></ol>
    <div class="options">${options}</div>
    <button class="primary" data-start>Start race</button>`);
}

function reinit() {
  token++;
  clearInterval(timer);
  $('count').classList.remove('show');
  $('overlay').classList.remove('show');
  S = fresh();
  $('name').textContent = 'Press Start to begin';
  $('desc').textContent = 'Your algorithms will appear here.';
  say('');
  render();
  updateBot();
}

function startGame() {
  reinit();
  const mine = token;
  let n = 3;
  (function count() {
    if (mine !== token) return;
    $('count').classList.toggle('show', n > 0);
    if (!n) return nextRound();
    $('count').innerHTML = `<span>${n}</span>`;
    beep(500);
    n--;
    setTimeout(count, 800);
  })();
}

function finish(win) {
  saveBest();
  const avg = S.score / S.cfg.rounds;
  const rank = avg >= 170 ? 'Algorithm Master' : avg >= 110 ? 'Code Runner' : 'Rookie Coder';
  const box = (label, value) => `<div>${label}<b>${value}</b></div>`;
  showCard(`<h2 style="color:var(--${win ? 'green' : 'red'})">${win ? 'You win!' : 'Game over'}</h2>
    <p>${win ? 'You reached the finish line with lives to spare.' : 'The bot ran out of patience before you ran out of steps.'}</p>
    <p>Rank: <b>${rank}</b></p>
    <div class="result">${box('Final score', S.score)}${box('Best', getBest(S.level))}${box('Rounds won', `${S.won}/${S.cfg.rounds}`)}${box('Lives left', S.lives)}</div>
    ${S.newBest ? '<b>New high score!</b>' : ''}
    <button class="primary" data-start>Play again</button>`);
  if (win) confetti(120);
}

function confetti(count) {
  const colors = ['#2546f0', '#ffc233', '#12805c', '#ff5964'];
  for (let i = 0; i < count; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = Math.random() * 0.6 + 's';
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 3200);
  }
}

$('steps').addEventListener('click', e => {
  const li = e.target.closest('.step');
  if (li) pick(Number(li.dataset.i));
});
$('steps').addEventListener('dragstart', e => {
  const li = e.target.closest('.step');
  if (!li) return;
  dragFrom = Number(li.dataset.i);
  e.dataTransfer.setData('text/plain', dragFrom);
});
$('steps').addEventListener('dragover', e => e.preventDefault());
$('steps').addEventListener('drop', e => {
  e.preventDefault();
  const li = e.target.closest('.step');
  if (li && dragFrom !== null && dragFrom !== Number(li.dataset.i)) swap(dragFrom, Number(li.dataset.i));
});
$('steps').addEventListener('dragend', () => dragFrom = null);

$('check').addEventListener('click', checkOrder);
$('hint').addEventListener('click', useHint);
$('pause').addEventListener('click', togglePause);
$('restart').addEventListener('click', startGame);
$('level').addEventListener('change', () => { reinit(); startCard(); });
$('card').addEventListener('change', e => { $('level').value = e.target.value; reinit(); startCard(); });
$('card').addEventListener('click', e => { if (e.target.closest('[data-start]')) startGame(); });
$('sound').addEventListener('click', () => {
  soundOn = !soundOn;
  $('sound').textContent = soundOn ? 'Sound on' : 'Sound off';
});

let resetArmed;
$('reset').addEventListener('click', () => {
  const btn = $('reset');
  if (!resetArmed) {
    btn.textContent = 'Click again to reset';
    resetArmed = setTimeout(() => { btn.textContent = 'Reset'; resetArmed = null; }, 3000);
    return;
  }
  clearTimeout(resetArmed);
  resetArmed = null;
  btn.textContent = 'Reset';
  try { Object.keys(LEVELS).forEach(k => localStorage.removeItem('algoRace_best_' + k)); } catch {}
  reinit();
  startCard();
});

document.addEventListener('keydown', e => {
  const key = e.key.toLowerCase();
  const step = e.target.closest('.step');
  if (key === ' ' && step) { e.preventDefault(); pick(Number(step.dataset.i)); }
  else if (key === 'enter' && !e.target.closest('button, select, input')) checkOrder();
  else if (key === 'h') useHint();
  else if (key === 'p') togglePause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !S.paused) togglePause();
});

reinit();
startCard();
