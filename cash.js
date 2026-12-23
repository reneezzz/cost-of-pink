import { DENOMINATIONS, TWENTIES, walletFor } from './wallet.js';

const layer = document.getElementById('cash-layer');
const source = value => `./assets/money/${value}.png`;
for (const value of DENOMINATIONS) new Image().src = source(value);

function groups(bills) {
  return DENOMINATIONS.map(value => ({ value, count: bills.filter(n => n === value).length }))
    .filter(group => group.count);
}

// Show separate notes while there is room, then stack matching denominations.
function hand(bills) {
  const slots = bills.length > 5 ? groups(bills) : bills.map(value => ({ value, count: 1 }));
  // Keep the printed value of the top note in each group visible.
  let spread = 0;
  slots.forEach((slot, index) => {
    if (index) spread += slot.value === slots[index - 1].value ? .23 : .87;
    slot.x = spread;
  });
  return slots.map(({ value, count, x }, index) => {
    const offset = x - spread / 2;
    const angle = (index - (slots.length - 1) / 2) * (slots.length > 3 ? 5 : 8);
    return `<span class="note-slot" data-value="${value}" data-count="${count}"
        style="--fan-angle:${angle}deg;--offset:${offset};--spread:${spread};--arc:${Math.abs(angle) * .52}px">
      <img class="banknote" src="${source(value)}" alt="" draggable="false">
      ${count > 1 ? `<span class="stack-count">×${count}</span>` : ''}
    </span>`;
  }).join('');
}

export function walletMarkup(player, t) {
  const bills = walletFor(player);
  const detail = groups(bills).map(({ value, count }) => count > 1 ? `${count} × $${value}` : `$${value}`).join(' · ');
  const label = t('钱包', 'Wallet');
  return `<div class="funds">
      <div class="balance"><small>$</small><span>${player.balance}</span></div>
      <span class="bill-list">${bills.length > 1 ? detail.replaceAll(' × ', '&nbsp;×&nbsp;') : ''}</span>
    </div>
    <div class="wallet" role="img" aria-label="${label} · ${detail || '$0'}">${hand(bills)}</div>`;
}

let current;
export function stopCash() { current?.abort(); }

// State is already committed. Interrupting the visual effect simply reveals
// the final wallets when the caller renders again.
async function play(sequence) {
  if (!layer.animate || matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return;
  const controller = new AbortController();
  current = controller;
  const { signal } = controller;
  for (const event of ['resize', 'scroll', 'pagehide', 'visibilitychange']) {
    window.addEventListener(event, stopCash, { signal });
  }
  try {
    await sequence(signal);
  } catch (err) {
    if (!signal.aborted) console.warn('Cash animation interrupted', err);
  } finally {
    controller.abort();
    layer.replaceChildren();
    current = null;
  }
}

function locationOf(slot) {
  const rect = slot.getBoundingClientRect();
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2,
    width: slot.offsetWidth, angle: parseFloat(getComputedStyle(slot).getPropertyValue('--angle')) || 0 };
}

// Match repeated values from the top of the fan first. A large stack can
// supply several notes from the same starting point.
function pick(wallet, values) {
  const slots = [...wallet.children].reverse().flatMap(slot => Array(Number(slot.dataset.count)).fill(slot));
  return values.map(value => slots.splice(slots.findIndex(slot => +slot.dataset.value === value), 1)[0]);
}

function animate(element, frames, duration, delay, signal) {
  const animation = element.animate(frames, { duration, delay, fill: 'both' });
  const cancel = () => animation.cancel();
  signal.addEventListener('abort', cancel, { once: true });
  return animation.finished.finally(() => {
    signal.removeEventListener('abort', cancel);
    animation.cancel();
  });
}

// Move the notes left on the table from their previous positions to the
// new fan, even when a payment changes the number of visible stacks.
function arrange(wallet, bills, incoming, signal) {
  const previous = [...wallet.children].map(slot => ({ value: +slot.dataset.value, ...locationOf(slot) }));
  wallet.innerHTML = hand(bills);
  const targets = pick(wallet, incoming);
  for (const slot of wallet.children) {
    const entering = targets.filter(s => s === slot).length;
    if (entering === +slot.dataset.count) {
      slot.style.visibility = 'hidden';
      continue;
    }
    const index = previous.findIndex(item => item.value === +slot.dataset.value);
    if (index < 0) continue;
    const from = previous.splice(index, 1)[0], to = locationOf(slot);
    animate(slot, [
      { translate: `${from.x - to.x}px ${from.y - to.y}px`, rotate: `${from.angle - to.angle}deg`, easing: 'ease-out' },
      { translate: '0px 0px', rotate: '0deg' },
    ], 240, 0, signal).catch(() => {});
  }
  return targets;
}

async function fly(value, from, to, duration, delay, signal, index = 0) {
  const note = document.createElement('img');
  note.src = source(value);
  note.className = 'banknote flying-note';
  note.alt = '';
  layer.append(note);
  const tilt = index % 2 ? -1 : 1;
  const bend = Math.min(52, Math.abs(to.y - from.y) * .17) * tilt;
  const lift = Math.min(86, Math.hypot(to.x - from.x, to.y - from.y) * .23, from.y * .5);
  const frame = (x, y, width, angle, pitch) =>
    `translate3d(${x}px,${y}px,0) translate(-50%,-50%) perspective(570px) rotateZ(${angle}deg) rotateX(${pitch}deg) scale(${width / 140})`;
  const mid = frame((from.x + to.x) / 2 + bend, (from.y + to.y) / 2 - lift,
    Math.max(from.width, to.width, 100) * 1.2, tilt * 13, -24);
  const shadow = '0 3px 6px #2b233438';
  try {
    await animate(note, [
      { offset: 0, transform: frame(from.x, from.y, from.width, from.angle, 0),
        opacity: from.fade ? 0 : 1, boxShadow: shadow, easing: 'ease-in' },
      { offset: .14, opacity: 1 },
      { offset: .43, transform: mid, boxShadow: '0 20px 19px #2b23344d', easing: 'cubic-bezier(.18,.54,.35,1)' },
      { offset: .79, opacity: 1 },
      { offset: .88, transform: frame(to.x, to.y + 3, to.width * .98, to.angle + tilt * 2, 8),
        boxShadow: shadow, easing: 'ease-out' },
      { offset: 1, transform: frame(to.x, to.y, to.width, to.angle, 0), opacity: to.fade ? 0 : 1, boxShadow: shadow },
    ], duration, delay, signal);
  } finally {
    note.remove();
  }
}

async function receive(wallet, bills, incoming, from, duration, signal) {
  const targets = arrange(wallet, bills, incoming, signal);
  await Promise.all(targets.map(async (slot, i) => {
    await fly(incoming[i], from, locationOf(slot), duration, i * 40, signal, i);
    slot.style.visibility = '';
  }));
}

export function dealCash() {
  return play(async signal => {
    const start = { x: innerWidth / 2, y: innerHeight / 2, width: 140, angle: -13, fade: true };
    await Promise.all([...document.querySelectorAll('.player')].map(async (card, i) => {
      const note = card.querySelector('.note-slot'), balance = card.querySelector('.balance span');
      note.style.visibility = 'hidden';
      balance.textContent = '0';
      await fly(100, start, locationOf(note), 790, i * 220, signal, i);
      note.style.visibility = '';
      balance.textContent = '100';
    }));
  });
}

export function settleCash(before, after) {
  const { split, paid, received } = after.lastResult.cash;
  if (!paid.length && !received.length) return;
  return play(async signal => {
    const card = document.querySelectorAll('.player')[before.active];
    const wallet = card.querySelector('.wallet');
    const price = { ...locationOf(document.querySelector('.amount.selected')), width: 72, angle: 5, fade: true };
    const bills = walletFor(before.players[before.active]);
    card.querySelector('.bill-list').textContent = '';
    if (split) {
      const [hundred] = pick(wallet, [100]);
      const start = locationOf(hundred);
      const exchange = { ...locationOf(wallet), width: 116, angle: -6, fade: true };
      exchange.y += 60;
      if (+hundred.dataset.count === 1) hundred.style.visibility = 'hidden';
      await fly(100, start, exchange, 185, 0, signal);
      bills.splice(bills.indexOf(100), 1, ...TWENTIES);
      bills.sort((a, b) => b - a);
      await receive(wallet, bills, TWENTIES, exchange, 280, signal);
      // Let the five notes settle before taking one back out.
      await animate(wallet, [{ translate: '0 -2px', easing: 'ease-out' }, { translate: '0 0' }], 105, 0, signal);
    }
    if (paid.length) {
      const origins = pick(wallet, paid).map(locationOf);
      for (const value of paid) bills.splice(bills.indexOf(value), 1);
      arrange(wallet, bills, [], signal);
      await Promise.all(paid.map((value, i) =>
        fly(value, origins[i], price, split ? 405 : 475, i * 36, signal, i)));
    }
    if (received.length) {
      await receive(wallet, after.players[after.active].bills, received, price, paid.length ? 445 : 665, signal);
    }
  });
}
