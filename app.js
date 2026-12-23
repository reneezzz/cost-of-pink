import { cardCopy, categoryName, historyText, playerName, resultTitle, spaceName } from './locale.js';
import { BOARD, CATEGORIES, CARD_BY_ID, FINISH } from './game-data.js';
import { createGame, rollTurn, revealCard, settleCard, exchangeRoles, nextTurn, isValidSave } from './game-engine.js';
import { createDie } from './dice.js';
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
const LANGUAGE_KEY = 'cost-of-pink-language';
const requested = new URL(location.href).searchParams.get('lang');
let lang = 'zh';
try {
  if (localStorage.getItem(LANGUAGE_KEY) === 'en') lang = 'en';
} catch { /* Storage is optional. */ }
if (requested === 'zh' || requested === 'en') lang = requested;
const t = (zh, en) => lang === 'en' ? en : zh;
const displayName = p => escape(playerName(p, lang));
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
function primary(text, action, pink = false) {
  return `<button class="primary${pink ? ' pink' : ''}" data-action="${action}"${busy ? ' disabled' : ''}>${text}<span aria-hidden="true">→</span></button>`;
}

// Static text stays next to its translation in the page. Save the initial Chinese
// strings once so toggling does not rebuild the form or discard typed names.
const labels = [...document.querySelectorAll('[data-en], [data-en-label]')].map(node => ({
  node, zh: node.dataset.enLabel ? node.getAttribute('aria-label') : node.textContent,
}));
const description = document.querySelector('meta[name="description"]');
const descriptionZh = description.content;
const nameInputs = [...document.querySelectorAll('.name-inputs input')];
for (const group of document.querySelectorAll('.language-switch')) {
  group.innerHTML = `<button type="button" lang="zh-CN" data-lang="zh">中文</button>
    <button type="button" lang="en" data-lang="en">English</button>`;
  group.addEventListener('click', event => {
    const selected = event.target.closest('button')?.dataset.lang;
    if (!selected || selected === lang) return;
    stopCash();
    lang = selected;
    try { localStorage.setItem(LANGUAGE_KEY, lang); } catch { /* Use this tab only. */ }
    const url = new URL(location.href);
    url.searchParams.set('lang', lang);
    history.replaceState(history.state, '', url);
    applyLanguage();
    render();
  });
}

function applyLanguage() {
  document.documentElement.lang = t('zh-CN', 'en');
  description.content = t(descriptionZh, 'Play Cost of Pink on one screen and explore how everyday costs and earnings differ between roles.');
  for (const { node, zh } of labels) {
    if (node.dataset.enLabel) node.setAttribute('aria-label', t(zh, node.dataset.enLabel));
    else node.textContent = t(zh, node.dataset.en);
  }
  document.querySelectorAll('[data-lang]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
  });
  nameInputs.forEach((input, i) => {
    input.value = playerName({ id: i ? 'B' : 'A', name: input.value }, lang);
  });
  document.querySelector('.wordmark').href = `./?lang=${lang}`;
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
    token.setAttribute('aria-label', `${p.id} · ${playerName(p, lang)} · ${roleName(p)} · ${spaceName(p.position, lang)}`);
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
  const { name, detail, knowledge } = cardCopy(card, lang);
  const amounts = ['blue', 'pink'].map(role => `
    <div class="amount ${role}${role === p.role ? ' selected' : ''}">
      ${role === 'blue' ? 'Blue' : 'Pink'}${role === p.role ? `<small>${t('你的角色', 'Your role')}</small>` : ''}
      <strong>${money(card[role])}</strong>
    </div>`).join('');
  let warning = '';
  if (amount < 0 && p.balance + amount <= 0) {
    const reason = p.balance + amount < 0
      ? t(`当前余额 $${p.balance}，不足以支付 $${-amount}。`, `You have $${p.balance} and need $${-amount}. `)
      : t('支付后余额将为 $0。', 'This payment will leave you with $0. ');
    warning = `<p style="margin-top:10px">${reason}${t('按规则，本次结算会结束对局。', 'Confirming will end the game.')}</p>`;
  }
  const action = amount > 0 ? t(`确认，领取 $${amount}`, `Collect $${amount}`)
    : amount < 0 ? t(`确认，支付 $${-amount}`, `Pay $${-amount}`)
    : t('确认，无需支付', 'Confirm · No charge');
  return `<div>${kicker(category)}
    <div class="card-title-row"><h3>${name}</h3>
      <button class="art-link" data-art="${card.image}">${t('查看原始卡面', 'View original card')} ↗</button>
    </div>
    ${detail ? `<p>${detail}</p>` : ''}<div class="amounts">${amounts}</div>
    ${knowledge ? `<div class="knowledge"><b>✦ ${t('KNOWLEDGE · 想一想', 'DID YOU KNOW?')}</b><p>${knowledge}</p></div>` : ''}
    ${warning}</div>${primary(action, 'settle', p.role === 'pink')}`;
}

function renderEvent() {
  if (!state) return `<div><div class="intro-art">✦</div>
    <h3>${t('准备好，一起出发。', 'Ready to play?')}</h3>
    <p>${t('同一块棋盘，两种不同的经济条件。<br>每次交换角色，换一个角度继续前进。', 'Share a board and see how earnings and expenses change when you swap roles.')}</p>
    </div>${primary(t('开始双人游戏', 'Start a two-player game'), 'setup')}`;
  const p = state.players[state.active], category = BOARD[p.position].category;
  const pink = p.role === 'pink';
  if (state.phase === 'roll') {
    const title = state.turn === 1 ? t('从这里出发。', 'Let’s get started.') : t('下一步，会遇见什么？', 'What’s next?');
    return `<div class="draw-layout"><div>
      <div class="event-kicker">${t(`轮到 ${p.id}`, `Player ${p.id}`)} · ${roleName(p)}</div>
      <h3>${title}</h3><p class="event-intro">${t('掷出骰子，沿路线前进。<br>根据落点抽卡，看看生活带来什么。', 'Roll the die to move along the board.<br>Draw a card or swap roles where you land.')}</p>
      </div><div class="welcome-cards" aria-hidden="true"><img src="./assets/backs/selfcare.png" alt=""><img src="./assets/backs/health.png" alt=""></div>
      </div>${primary(t('掷骰子', 'Roll the die'), 'roll', pink)}`;
  }
  if (state.phase === 'draw') {
    const deck = categoryName(category, lang);
    const move = state.move?.bounced
      ? t('超出终点的步数已退回。', `You rolled a ${state.dice} and bounced back from Finish.`)
      : t(`掷出 ${state.dice} 点，完成移动。`, `You rolled a ${state.dice}.`);
    return `<div class="draw-layout"><div>${kicker(category)}
      <h3>${t(`来到${deck}。`, `You landed on ${deck}.`)}</h3>
      <p>${move}<br>${t('抽一张卡，阅读当前角色的情境。', `Draw a card and read what happens to ${roleName(p)}.`)}</p>
      </div><img class="card-back" src="./assets/backs/${category}.png" alt="${t(`${deck}卡背`, `Back of a ${deck} card`)}"></div>
      ${primary(t(`抽取${deck}卡`, `Draw ${category === 'office' ? 'an' : 'a'} ${deck} card`), 'draw', pink)}`;
  }
  if (state.phase === 'settle') return renderCard(p, category);
  if (state.phase === 'switch') return `<div>${kicker('switch')}
    <div class="switch-symbol" aria-hidden="true">⇄</div>
    <h3>${t('换个角色，继续前进。', 'Time to swap roles.')}</h3>
    <p>${t('双方交换 Blue／Pink。<br>你的位置、余额和行动顺序都保持不变。', 'Blue and Pink trade roles.<br>Keep your spaces, balances and turn order.')}</p>
    <div class="switch-pills">${state.players.map(q => `<span>${q.id}${t('：', ' · ')}${roleName(q)} → ${q.role === 'blue' ? 'Pink' : 'Blue'}</span>`).join('')}</div>
    </div>${primary(t('确认交换角色', 'Swap roles'), 'switch')}`;
  if (state.phase === 'next') {
    const r = state.lastResult, next = displayName(state.players[1-state.active]);
    const title = r.switch ? t('角色已交换。', 'Roles swapped.') : resultTitle(r, lang) + t(' · 已结算', ' · Complete');
    const change = r.amount < 0 && r.cash?.received.length ? total(r.cash.received) : 0;
    const payment = change ? t(`付出 $${total(r.cash.paid)}，找回 $${change}。`, `You paid with $${total(r.cash.paid)} and got $${change} back. `)
      : r.amount > 0 ? t('收入已到账。', 'You received your money. ')
      : r.amount < 0 ? t('费用已扣除。', 'Payment complete. ') : t('本次无需支付费用。', 'No payment needed. ');
    const summary = r.switch
      ? `<div class="switch-symbol">⇄</div><p>${t(`${p.id} 现在是 ${roleName(p)}，余额仍为 $${p.balance}。`, `Player ${p.id} is now ${roleName(p)} and still has $${p.balance}.`)}</p>`
      : `<div class="result-value">$${r.before} <span style="font-size:24px">→</span> $${r.after}</div>
        <p>${payment}${t('可以和对方聊聊刚才的情境。', 'Take a moment to talk about what happened.')}</p>`;
    return `<div><div class="event-kicker">${t('本回合已完成', 'Turn complete')}</div><h3>${title}</h3>${summary}</div>
      ${primary(t(`交给 ${next} · 下一回合`, `Next turn · ${next}`), 'next')}`;
  }
  const winner = displayName(state.players[state.winner]), loser = displayName(state.players[1-state.winner]);
  const short = state.lastResult?.before + state.lastResult?.amount < 0;
  const reason = state.endReason === 'finish' ? t('恰好到达了终点。', 'An exact roll landed the winning piece on Finish.')
    : t(`${loser} ${short ? '无法支付本次费用' : '余额耗尽'}，本局结束。`, `${loser} ${short ? 'couldn’t cover the cost' : 'ran out of money'}.`);
  return `<div><div class="event-kicker">${t(`本局结束 · 第 ${state.turn} 回合`, `Game over · Turn ${state.turn}`)}</div>
    <div class="intro-art">✦</div><h3>${winner}${t(' 获胜。', ' wins!')}</h3><p>${reason}</p>
    <p style="margin-top:12px">${state.players.map(q => `${displayName(q)}${t(' 剩余 ', ' has ')}$${q.balance}${t('', ' left')}`).join(' · ')}</p>
    </div>${primary(t('再玩一局', 'Play again'), 'setup')}`;
}
function render() {
  renderPlayers();
  updateTokens();
  const over = state?.phase === 'over';
  const turn = state ? `TURN ${String(state.turn).padStart(2, '0')}` : '';
  $('turn-number').textContent = state
    ? turn + (over ? t(' · 本局结束', ' · GAME OVER') : t(' · 当前回合', ''))
    : t('准备开始', 'Ready to play');
  $('turn-name').textContent = !state ? t('邀请一位朋友，一起玩。', 'Invite a friend to play.')
    : over ? t('停下来，聊聊这段经历。', 'What stood out to you?')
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
}

function openSetup() {
  if (busy) return;
  $('setup-cancel').hidden = !state;
  if (state) {
    $('setup-form').elements.playerA.value = playerName(state.players[0], lang);
    $('setup-form').elements.playerB.value = playerName(state.players[1], lang);
  }
  $('setup-dialog').showModal();
}
function showArt(path) {
  stopCash();
  $('art-preview').src = `./${path}`;
  $('art-preview').alt = path.includes('board') ? t('原始棋盘设计', 'Original game board') : t('原始卡牌设计', 'Original card artwork');
  $('art-dialog').classList.toggle('board-art', path.includes('board'));
  $('art-dialog').showModal();
}
function toast(text) {
  $('toast').textContent = text; $('toast').hidden = false;
  setTimeout(() => $('toast').hidden = true, 4000);
}
$('event-panel').addEventListener('click', async event => {
  const art = event.target.closest('[data-art]');
  if (art) { showArt(art.dataset.art); return; }
  const button = event.target.closest('[data-action]');
  if (!button || busy) return;
  const action = button.dataset.action;
  if (action === 'setup') { openSetup(); return; }
  busy = true; button.disabled = true; $('restart-button').disabled = true;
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
  } catch (error) { console.error(error); toast(t('这一步未能完成，请再试一次。', 'That didn’t work. Please try again.')); }
  finally {
    busy = false; $('dice').classList.remove('rolling'); render();
    $('event-panel').querySelector('.primary')?.focus({preventScroll:true});
  }
});
$('setup-form').addEventListener('submit', async e => {
  e.preventDefault(); if (busy) return;
  state = createGame([e.currentTarget.elements.playerA.value,e.currentTarget.elements.playerB.value]);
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
$('restart-button').addEventListener('click', openSetup);
$('rules-button').addEventListener('click', () => { stopCash(); $('rules-dialog').showModal(); });
$('board-zoom').addEventListener('click', () => showArt('assets/board.png'));
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => $(b.dataset.close).close()));
applyLanguage();
render();
if (!state) openSetup();
