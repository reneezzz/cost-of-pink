import { cardCopy, categoryName, historyText, playerName, resultTitle, spaceName } from './locale.js?v=3';
import { BOARD, CATEGORIES, CARD_BY_ID, FINISH } from './game-data.js';
import { createGame, rollTurn, revealCard, settleCard, exchangeRoles, nextTurn, isValidSave, isComputerTurn } from './game-engine.js?v=3';
import { initLanguage, lang, t } from './language.js';
import { createDie } from './dice.js?v=3';
import { dealCash, settleCash, stopCash, walletMarkup } from './cash.js';
import { total, walletFor } from './wallet.js';

const $ = id => document.getElementById(id);
const KEY = 'cost-of-pink-v1';
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const roleName = p => p.role === 'blue' ? 'Blue' : 'Pink';
const roleColor = p => p.role === 'blue' ? '#4053a5' : '#e653a7';
const money = n => n > 0 ? `+$${n}` : n < 0 ? `−$${-n}` : '$0';
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const displayName = p => escape(playerName(p, lang, gameMode()));
const die = createDie($('dice'), t);
let state = null, busy = false, storageAvailable = true;
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (isValidSave(saved)) {
    state = saved;
    for (const player of state.players) player.bills = walletFor(player);
  }
} catch { storageAvailable = false; }

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); storageAvailable = true; }
  catch { storageAvailable = false; }
}
function primary(text, action, pink = false, warning = '') {
  if (isComputerTurn(state)) return computerControls();
  const label = warning ? `<span class="payment-label">${text}<small>${warning}</small></span>` : text;
  return `<button class="primary${pink ? ' pink' : ''}" data-action="${action}"${busy ? ' disabled' : ''}>${label}<span aria-hidden="true">→</span></button>`;
}

const description = document.querySelector('meta[name="description"]');
const descriptionZh = description.content;
const nameInputs = [...document.querySelectorAll('.name-inputs input')];
let setupMode = state ? state.mode ?? 'local' : 'solo';
let computerTimer;
const gameMode = () => state ? state.mode ?? 'local' : setupMode;
const modes = document.querySelectorAll('.mode-switch');

function computerControls(endsGame = false) {
  const status = {
    roll: t('电脑掷骰子', 'Computer rolls the die'),
    draw: t('电脑抽卡', 'Computer draws a card'),
    settle: endsGame ? t('电脑余额将归零，结算后本局结束', 'Computer runs out of money. Game ends.') : t('电脑自动结算', 'Computer settles the card'),
    switch: t('电脑交换角色', 'Computer swaps roles'),
    next: t('接下来轮到你', 'Your turn is next'),
  };
  const label = state.paused ? t('继续', 'Resume') : t('暂停', 'Pause');
  return `<div class="computer-actions">
    <span>${state.paused && !endsGame ? t('电脑已暂停', 'Computer paused') : status[state.phase]}</span>
    <button type="button" data-computer${busy ? ' disabled' : ''}>${label}</button>
  </div>`;
}

function canAdvance() {
  return isComputerTurn(state) && !state.paused && !busy && !document.hidden && !document.querySelector('dialog[open]');
}

function scheduleComputer() {
  clearTimeout(computerTimer);
  if (!canAdvance()) return;
  // Leave time to read the card. A modal, hidden tab or manual pause stops the clock.
  const delay = { roll: 950, draw: 1000, settle: 4500, switch: 2600, next: 2100 };
  computerTimer = setTimeout(() => {
    if (canAdvance()) takeAction(state.phase);
  }, delay[state.phase]);
}

for (const group of modes) {
  group.innerHTML = `<button type="button" data-mode="local" data-en="Two players">同屏双人</button>
    <button type="button" data-mode="solo" data-en="Vs. computer">单人对电脑</button>`;
  group.addEventListener('click', event => {
    const choice = event.target.closest('[data-mode]')?.dataset.mode;
    if (!choice || busy) return;
    if (group.closest('dialog')) {
      setupMode = choice;
      renderModes();
    } else if (state && gameMode() !== choice) {
      if (state.phase === 'over') {
        openSetup(choice);
        return;
      }
      state.mode = choice;
      state.paused = false;
      save();
      render();
    }
  });
}

function renderModes() {
  for (const group of modes) {
    const mode = group.closest('dialog') ? setupMode : gameMode();
    for (const button of group.children) {
      button.setAttribute('aria-pressed', String(mode === button.dataset.mode));
      button.disabled = busy;
    }
  }
  const solo = setupMode === 'solo';
  nameInputs[1].hidden = nameInputs[1].disabled = solo;
  document.querySelector('.computer-name').hidden = !solo;
  $('setup-hint').textContent = solo
    ? t('你操作 A，电脑自动操作 B。交换颜色后，你仍然是 A。', 'You play as A. The computer plays as B, even when you swap colors.')
    : t('两位玩家在同一台设备上轮流操作 A 和 B。', 'Take turns playing A and B on the same device.');
}

function applyLanguage() {
  description.content = t(descriptionZh, 'Play Cost of Pink against the computer or a friend and explore how roles shape everyday costs and earnings.');
  nameInputs.forEach((input, i) => {
    input.value = playerName({ id: i ? 'B' : 'A', name: input.value }, lang);
  });
  $('toast').hidden = true;
}

function kicker(category) {
  const cell = spaceName(state.players[state.active].position, lang);
  return `<div class="event-kicker"><i class="category-dot" style="--category:${CATEGORIES[category].color}"></i>${cell} · ${categoryName(category, lang)}</div>`;
}
function updateTokens() {
  const markers = $('board-markers');
  if (!state) { markers.innerHTML = ''; return; }
  if (!markers.children.length) {
    markers.innerHTML = state.players.map(p => `<g id="token-${p.id}" class="token"><ellipse class="token-ring" cx="0" cy="24" rx="38" ry="13"/><image class="token-piece" x="-36" y="-70" width="72" height="100" preserveAspectRatio="xMidYMid meet"/><g class="token-badge" transform="translate(24 23)"><circle r="12"/><text>${p.id}</text></g></g>`).join('');
  }
  const same = state.players[0].position === state.players[1].position;
  state.players.forEach((p, i) => {
    const cell = BOARD[p.position], token = $(`token-${p.id}`);
    const offset = same ? (i ? 36 : -36) : 0;
    token.setAttribute('transform', `translate(${cell.x + offset} ${cell.y + 24})`);
    token.setAttribute('aria-label', `${p.id} · ${playerName(p, lang, state.mode)} · ${roleName(p)} · ${spaceName(p.position, lang)}`);
    token.querySelector('.token-piece').setAttribute('href', `./assets/tokens/${p.role}.png`);
    token.querySelector('.token-ring').style.opacity = state.active === i && state.phase !== 'over' ? '1' : '0';
  });
}
function renderPlayers() {
  const players = state?.players ?? ['A', 'B'].map((id, i) => ({
    id, name: `玩家 ${id}`, role: i ? 'pink' : 'blue', balance: 100, position: 0,
  }));
  $('players').innerHTML = players.map((p, i) => {
    const active = state?.active === i && state.phase !== 'over';
    const name = displayName(p);
    return `<article class="player${active ? ' active' : ''}" style="--role:${roleColor(p)}" aria-label="${name} · ${t(`余额 ${p.balance} 美元`, `Balance $${p.balance}`)}">
      <div class="player-top"><span class="player-id">${p.id}</span>
        <span class="player-name" title="${name}">${name}</span>
        <span class="role-label">${state ? roleName(p) : t('待分配', 'Unassigned')}</span>
      </div>
      ${walletMarkup(p, t)}
      <div class="player-bottom"><span>${spaceName(p.position, lang, true)}</span>
        <span>${active ? t('● 当前行动', '● Playing') : t('剩余资金', 'Balance')}</span>
      </div></article>`;
  }).join('');
}

function renderCard(p, category) {
  const card = CARD_BY_ID[state.cardId], amount = card[p.role];
  const auto = isComputerTurn(state);
  const roleLabel = auto ? t('电脑角色', 'Computer') : t('你的角色', 'Your role');
  const { name, detail, knowledge } = cardCopy(card, lang);
  const amounts = ['blue', 'pink'].map(role => `
    <div class="amount ${role}${role === p.role ? ' selected' : ''}">
      ${role === 'blue' ? 'Blue' : 'Pink'}${role === p.role ? `<small>${roleLabel}</small>` : ''}
      <strong>${money(card[role])}</strong>
    </div>`).join('');
  const endsGame = amount < 0 && p.balance + amount <= 0;
  const action = amount > 0 ? t(`确认，领取 $${amount}`, `Collect $${amount}`)
    : amount < 0 ? t(`确认，支付 $${-amount}`, `Pay $${-amount}`)
    : t('确认，无需支付', 'Confirm · No charge');
  const warning = !endsGame ? '' : p.balance + amount < 0
    ? t(`余额 $${p.balance}，不足以支付，结算后本局结束`, `You have $${p.balance} and owe $${-amount}. This ends the game.`)
    : t('余额将为 $0，结算后本局结束', 'Balance will reach $0. This ends the game.');
  return `<div class="card-content">
    <div class="card-heading">
      <div>
        <div class="card-meta">${kicker(category)}
          <button class="art-link" data-art="${card.image}" aria-label="${t('查看原始卡面', 'View original card')}">${t('查看原卡', 'View card')} ↗</button>
        </div>
        <h3>${name}</h3>
      </div>
      <div class="amounts">${amounts}</div>
    </div>
    ${detail ? `<p>${detail}</p>` : ''}
    ${knowledge ? `<div class="knowledge"><b>✦ ${t('想一想', 'Did you know?')}</b> ${knowledge}</div>` : ''}
    </div>${auto ? computerControls(endsGame) : primary(action, 'settle', p.role === 'pink', warning)}`;
}

function renderEvent() {
  if (!state) return `<div><div class="event-kicker">✦ Cost of Pink</div>
    <h3>${t('准备好，一起出发。', 'Ready to play?')}</h3>
    <p>${t('同一块棋盘，两种不同的经济条件。<br>每次交换角色，换一个角度继续前进。', 'Share a board and see how earnings and expenses change when you swap roles.')}</p>
    </div>${primary(t('开始游戏', 'Start game'), 'setup')}`;
  const p = state.players[state.active], category = BOARD[p.position].category;
  const pink = p.role === 'pink';
  const auto = isComputerTurn(state);
  if (state.phase === 'roll') {
    if (auto) return `<div><div class="event-kicker">${t('电脑', 'Computer')} · ${roleName(p)}</div>
      <h3>${state.turn === 1 ? t('电脑抽到 Blue，先手。', 'The computer drew Blue and goes first.') : t('轮到电脑了。', 'The computer’s turn.')}</h3>
      <p>${t('电脑会自动掷骰、移动和结算。你可以随时暂停阅读卡面。', 'The computer rolls, moves and settles automatically. Pause to read a card.')}</p>
      </div>${computerControls()}`;
    const title = state.turn === 1 ? t('从这里出发。', 'Let’s get started.') : t('下一步，会遇见什么？', 'What’s next?');
    return `<div class="draw-layout"><div>
      <div class="event-kicker">${t(`轮到 ${p.id}`, `Player ${p.id}`)} · ${roleName(p)}</div>
      <h3>${title}</h3><p class="event-intro">${t('掷出骰子，沿路线前进。<br>根据落点抽卡，看看生活带来什么。', 'Roll the die to move along the board.<br>Draw a card or swap roles where you land.')}</p>
      </div><div class="welcome-cards" aria-hidden="true"><img src="./assets/backs/selfcare.png" alt=""><img src="./assets/backs/health.png" alt=""></div>
      </div>${primary(t('掷骰子', 'Roll the die'), 'roll', pink)}`;
  }
  if (state.phase === 'draw') {
    const deck = categoryName(category, lang);
    const subject = auto ? t('电脑', 'The computer') : t('你', 'You');
    const move = state.move?.bounced
      ? t(`${subject}掷出 ${state.dice} 点，超出的步数已退回。`, `${subject} rolled a ${state.dice} and bounced back from Finish.`)
      : t(`${subject}掷出 ${state.dice} 点。`, `${subject} rolled a ${state.dice}.`);
    return `<div class="draw-layout"><div>${kicker(category)}
      <h3>${t(`来到${deck}。`, `${subject} landed on ${deck}.`)}</h3>
      <p>${move}<br>${auto ? t('电脑将从这里抽一张卡。', 'The computer will draw a card here.') : t('抽一张卡，阅读当前角色的情境。', `Draw a card and read what happens to ${roleName(p)}.`)}</p>
      </div><img class="card-back" src="./assets/backs/${category}.png" alt="${t(`${deck}卡背`, `Back of a ${deck} card`)}"></div>
      ${primary(t(`抽取${deck}卡`, `Draw ${category === 'office' ? 'an' : 'a'} ${deck} card`), 'draw', pink)}`;
  }
  if (state.phase === 'settle') return renderCard(p, category);
  if (state.phase === 'switch') return `<div>${kicker('switch')}
    <h3>${t('换个角色，继续前进。', 'Time to swap roles.')} <span class="switch-symbol" aria-hidden="true">⇄</span></h3>
    <p>${t('双方交换 Blue／Pink。<br>你的位置、余额和行动顺序都保持不变。', 'Blue and Pink trade roles.<br>Keep your spaces, balances and turn order.')}</p>
    <div class="switch-pills">${state.players.map(q => `<span>${q.id}${t('：', ' · ')}${roleName(q)} → ${q.role === 'blue' ? 'Pink' : 'Blue'}</span>`).join('')}</div>
    </div>${primary(t('确认交换角色', 'Swap roles'), 'switch')}`;
  if (state.phase === 'next') {
    const r = state.lastResult, next = displayName(state.players[1-state.active]);
    const title = r.switch ? t('角色已交换。', 'Roles swapped.') : resultTitle(r, lang) + t(' · 已结算', ' · Complete');
    const change = r.amount < 0 && r.cash?.received.length ? total(r.cash.received) : 0;
    const payment = auto
      ? change ? t(`电脑付出 $${total(r.cash.paid)}，找回 $${change}。`, `The computer paid with $${total(r.cash.paid)} and got $${change} back.`)
        : r.amount ? t(`电脑${r.amount > 0 ? '收到' : '支付'} $${Math.abs(r.amount)}。`, `The computer ${r.amount > 0 ? 'received' : 'paid'} $${Math.abs(r.amount)}.`)
        : t('电脑无需支付。', 'No payment needed.')
      : change ? t(`付出 $${total(r.cash.paid)}，找回 $${change}。`, `You paid with $${total(r.cash.paid)} and got $${change} back. `)
      : r.amount > 0 ? t('收入已到账。', 'You received your money. ')
      : r.amount < 0 ? t('费用已扣除。', 'Payment complete. ') : t('本次无需支付费用。', 'No payment needed. ');
    const summary = r.switch
      ? `<p>${t(`${p.id} 现在是 ${roleName(p)}，余额仍为 $${p.balance}。`, `Player ${p.id} is now ${roleName(p)} and still has $${p.balance}.`)}</p>`
      : `<div class="result-value">$${r.before} <span style="font-size:24px">→</span> $${r.after}</div>
        <p>${payment}${state.mode === 'solo' ? '' : t('可以和对方聊聊刚才的情境。', 'Take a moment to talk about what happened.')}</p>`;
    return `<div><div class="event-kicker">${t('本回合已完成', 'Turn complete')}</div><h3>${title}${r.switch ? ' <span class="switch-symbol" aria-hidden="true">⇄</span>' : ''}</h3>${summary}</div>
      ${primary(state.mode === 'solo' ? t('进入电脑回合', 'Start computer’s turn') : t(`交给 ${next} · 下一回合`, `Next turn · ${next}`), 'next')}`;
  }
  const winner = displayName(state.players[state.winner]), loser = displayName(state.players[1-state.winner]);
  const short = state.lastResult?.before + state.lastResult?.amount < 0;
  const reason = state.endReason === 'finish' ? t('恰好到达了终点。', 'An exact roll landed the winning piece on Finish.')
    : t(`${loser} ${short ? '无法支付本次费用' : '余额耗尽'}，本局结束。`, `${loser} ${short ? 'couldn’t cover the cost' : 'ran out of money'}.`);
  return `<div class="game-result"><div class="event-kicker">${t(`本局结束 · 第 ${state.turn} 回合`, `Game over · Turn ${state.turn}`)}</div>
    <h3>${winner}${t(' 获胜。', ' wins!')} <span class="intro-art" aria-hidden="true">✦</span></h3><p>${reason}</p>
    <p class="final-balances">${state.players.map(q => `${displayName(q)}${t(' 剩余 ', ' has ')}$${q.balance}${t('', ' left')}`).join(' · ')}</p>
    </div>${primary(t('再玩一局', 'Play again'), 'setup')}`;
}
function render() {
  renderModes();
  renderPlayers();
  updateTokens();
  const over = state?.phase === 'over';
  const turn = state ? `TURN ${String(state.turn).padStart(2, '0')}` : '';
  $('turn-number').textContent = state
    ? turn + (over ? t(' · 本局结束', ' · GAME OVER') : t(' · 当前回合', ''))
    : t('准备开始', 'Ready to play');
  $('turn-name').textContent = !state ? t('准备好了吗？', 'Ready to play?')
    : over ? t('这一局，什么让你印象最深？', 'What stood out to you?')
    : isComputerTurn(state) ? t('电脑的回合', 'Computer’s turn')
    : state.mode === 'solo' ? t('轮到你了', 'Your turn')
    : playerName(state.players[state.active], lang) + t(' 的回合', '’s turn');
  die.show(state?.dice);
  $('event-panel').innerHTML = renderEvent();
  $('history-latest').textContent = state?.history.length ? historyText(state.history.at(-1), state.players, lang) : '';
  $('history').innerHTML = state ? [...state.history].reverse().map(h => `<li>
    <span class="history-turn">${String(h.turn).padStart(2, '0')}</span>
    <span>${escape(historyText(h, state.players, lang))}</span></li>`).join('')
    : `<li>${t('开始游戏后，这里会记录双方的每一步。', 'Your moves will appear here when the game starts.')}</li>`;
  $('position-summary').textContent = state ? state.players.map(p => {
    const atEnd = p.position === 0 || p.position === FINISH;
    return `${p.id} · ${atEnd ? spaceName(p.position, lang) : `${p.position} / ${FINISH}`}`;
  }).join('　') : t('每一步，都有不同的经历。', 'Every turn brings a new experience.');
  $('save-note').textContent = storageAvailable
    ? t('进度自动保存在这台设备的浏览器中', 'Progress is saved automatically in this browser.')
    : t('当前浏览器无法保存进度，请保持此页面打开', 'This browser can’t save your progress. Keep this page open.');
  $('restart-button').disabled = busy;
  $('survey-link').target = storageAvailable ? '_self' : '_blank';
  scheduleComputer();
}

function openSetup(mode = gameMode()) {
  if (busy) return;
  setupMode = mode;
  renderModes();
  $('setup-cancel').hidden = !state;
  if (state) {
    $('setup-form').elements.playerA.value = playerName(state.players[0], lang);
    $('setup-form').elements.playerB.value = playerName(state.players[1], lang);
  }
  $('setup-dialog').showModal();
  scheduleComputer();
}
function showArt(path) {
  stopCash();
  $('art-preview').src = `./${path}`;
  $('art-preview').alt = path.includes('board') ? t('原始棋盘设计', 'Original game board') : t('原始卡牌设计', 'Original card artwork');
  $('art-dialog').classList.toggle('board-art', path.includes('board'));
  $('art-dialog').showModal();
  scheduleComputer();
}
function toast(text) {
  $('toast').textContent = text; $('toast').hidden = false;
  setTimeout(() => $('toast').hidden = true, 4000);
}
$('event-panel').addEventListener('click', event => {
  const art = event.target.closest('[data-art]');
  if (art) { showArt(art.dataset.art); return; }
  if (busy) return;
  if (event.target.closest('[data-computer]') && isComputerTurn(state)) {
    state.paused = !state.paused;
    save();
    render();
    $('event-panel').querySelector('[data-computer]').focus({preventScroll:true});
    return;
  }
  const button = event.target.closest('[data-action]');
  if (!button || isComputerTurn(state)) return;
  const action = button.dataset.action;
  if (action === 'setup') { openSetup(); return; }
  takeAction(action);
});

// Both modes use the same engine, dice, wallet and save path.
async function takeAction(action) {
  if (busy || action !== state?.phase) return;
  busy = true;
  clearTimeout(computerTimer);
  const control = $('event-panel').querySelector('[data-action], [data-computer]');
  control.disabled = true;
  $('restart-button').disabled = true;
  renderModes();
  try {
    if (action === 'roll') {
      const rolled = rollTurn(state);
      await die.roll(rolled.dice);
      state = rolled;
      save(); render(); await wait(reducedMotion ? 0 : 650);
    } else if (action === 'draw') state = revealCard(state);
    else if (action === 'settle') {
      const before = state;
      state = settleCard(before);
      save();
      await settleCash(before, state);
      return;
    } else if (action === 'switch') state = exchangeRoles(state);
    else if (action === 'next') state = nextTurn(state);
    save();
  } catch (error) {
    state.paused = isComputerTurn(state);
    console.error(error);
    toast(t('这一步未能完成，请再试一次。', 'That didn’t work. Please try again.'));
  }
  finally {
    busy = false; $('dice').classList.remove('rolling'); render();
    if (!document.querySelector('dialog[open]') && document.activeElement === document.body) {
      $('event-panel').querySelector('.primary')?.focus({preventScroll:true});
    }
  }
}
$('setup-form').addEventListener('submit', async e => {
  e.preventDefault(); if (busy) return;
  state = createGame([nameInputs[0].value, setupMode === 'solo' ? '玩家 B' : nameInputs[1].value], Math.random, setupMode);
  busy = true;
  save(); $('setup-dialog').close(); render();
  try { await dealCash(); }
  finally {
    busy = false; render();
    $('event-panel').querySelector('.primary')?.focus({preventScroll:true});
  }
});
$('setup-cancel').addEventListener('click', () => $('setup-dialog').close());
$('setup-dialog').addEventListener('cancel', e => { if (!state) e.preventDefault(); });
$('restart-button').addEventListener('click', () => openSetup());
$('rules-button').addEventListener('click', () => { stopCash(); $('rules-dialog').showModal(); scheduleComputer(); });
$('board-zoom').addEventListener('click', () => showArt('assets/board.png'));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => $(b.dataset.close).close()));
document.querySelectorAll('dialog').forEach(dialog => dialog.addEventListener('close', scheduleComputer));
document.addEventListener('visibilitychange', scheduleComputer);
window.addEventListener('pagehide', () => clearTimeout(computerTimer));
window.addEventListener('pageshow', scheduleComputer);
initLanguage(() => { stopCash(); applyLanguage(); render(); });
applyLanguage();
render();
if (!state) openSetup();
