import { CARDS, CARD_BY_ID, CATEGORIES, FINISH } from './game-data.js';

const categoryNames = {
  health: 'Health', selfcare: 'Self-care', office: 'Office', transport: 'Transportation',
  switch: 'Switch', food: 'Grocery', fashion: 'Fashion',
};

const samePrice = 'Both roles pay the same price for this purchase.';
const bagFee = 'Pink pays $20 in total, including $5 for a bag.';
const englishCards = {
  shampoo: {
    name: 'Shampoo',
    knowledge: 'Shampoo marketed to women can cost more than shampoo marketed to men, even when the ingredients are identical.',
  },
  razor: {
    name: 'Razor',
    knowledge: 'Razors marketed to women can carry a higher price tag than similar razors marketed to men.',
  },
  haircut: {
    name: 'Haircut',
    knowledge: 'Some salons charge women more than men for similar haircuts.',
  },
  'body-wash': {
    name: 'Body Wash',
    knowledge: 'Body washes with similar ingredients can have different prices depending on who they’re marketed to.',
  },
  salary: {
    name: 'Payday',
    detail: 'Pay depends on the current role.',
    knowledge: 'Bias and unequal opportunities to negotiate pay can contribute to wage gaps.',
  },
  performance: {
    name: 'Performance Review',
    detail: 'Blue earns a bonus for showing leadership. Pink loses pay for being seen as too aggressive.',
    knowledge: 'A manager may see the same assertive behavior as leadership in one employee and aggression in another.',
  },
  'dress-code': {
    name: 'Dress Code',
    detail: 'Blue can wear casual clothes. Pink needs formal business attire.',
    knowledge: 'Stricter dress codes at work can mean spending more on clothes.',
  },
  milk: { name: 'Milk', detail: samePrice },
  apple: { name: 'Apple', detail: samePrice },
  yogurt: { name: 'Yogurt', detail: samePrice },
  vegetables: { name: 'Vegetables', detail: samePrice },
  'night-travel': {
    name: 'Getting Home at Night',
    detail: 'Blue walks home. Pink takes a taxi.',
    knowledge: 'People who worry about harassment or their safety when walking alone at night may pay more to get home.',
  },
  'public-transit': {
    name: 'Public Transit',
    detail: 'Blue takes the night bus. Pink uses a rideshare service.',
    knowledge: 'Safety concerns on late-night transit can lead people to pay more for a ride.',
  },
  'car-repair': {
    name: 'Car Repair',
    knowledge: 'Repair shops may quote different prices for the same work depending on the customer’s gender.',
  },
  safety: {
    name: 'Personal Safety',
    detail: 'Blue needs no extra supplies. Pink buys pepper spray.',
    knowledge: 'Buying items to feel safer while traveling adds to the cost of getting around.',
  },
  medical: {
    name: 'Medical Care',
    detail: 'Insurance covers the full bill for Blue and only part of it for Pink.',
    knowledge: 'Insurance may not cover the full cost of some health services that women need.',
  },
  medication: {
    name: 'Medication',
    knowledge: 'Medications for needs such as reproductive health can add to out-of-pocket costs.',
  },
  painkillers: { name: 'Painkillers', detail: samePrice },
  jacket: {
    name: 'Jacket', detail: bagFee,
    knowledge: 'A jacket without usable pockets can mean having to buy a bag, too.',
  },
  jeans: {
    name: 'Jeans', detail: bagFee,
    knowledge: 'When pockets are too small to hold everyday items, carrying them can cost extra.',
  },
  bag: {
    name: 'Bag',
    knowledge: 'Marketing women’s bags as luxury goods can drive up prices.',
  },
  gloves: {
    name: 'Gloves',
    knowledge: 'Gloves marketed to women may emphasize appearance over function. Those design and marketing choices can affect the price.',
  },
};

export function cardCopy(card, lang) {
  return lang === 'en' ? englishCards[card.id] : card;
}

export function categoryName(category, lang) {
  return lang === 'en' ? categoryNames[category] : CATEGORIES[category].name;
}

export function playerName(player, lang, mode) {
  const { id, name } = player;
  if (mode === 'solo' && id === 'B') return lang === 'en' ? 'Computer' : '电脑';
  if (name === '玩家 ' + id || name === 'Player ' + id) {
    return (lang === 'en' ? 'Player ' : '玩家 ') + id;
  }
  return name;
}

export function spaceName(position, lang, padded = false) {
  const en = lang === 'en';
  if (position === 0) return en ? 'Start' : '起点';
  if (position === FINISH) return en ? 'Finish' : '终点';
  const n = padded ? String(position).padStart(2, '0') : position;
  return en ? `Space ${n}` : `第 ${n} 格`;
}

// Existing saved games have Chinese card titles and complete sentences in the log.
// Decode only the fixed game wording. Names belong to the players and may contain punctuation.
const cardByTitle = new Map(CARDS.map(c => [c.name, c]));
export function resultTitle(result, lang) {
  const card = CARD_BY_ID[result.cardId] ?? cardByTitle.get(result.name);
  return card ? cardCopy(card, lang).name : (lang === 'en' ? 'Card' : result.name);
}

function readLegacyEntry(text, players) {
  const swap = text.match(/^双方交换角色：A 现在是 (Blue|Pink)，B 现在是 (Blue|Pink)。/);
  if (swap) return { type: 'swap', a: swap[1], b: swap[2] };
  const index = players.findIndex(p => text.startsWith(`${p.id} · ${p.name}`));
  if (index < 0) return null;
  const p = players[index];
  const rest = text.slice(`${p.id} · ${p.name}`.length);
  if (rest.startsWith(' 分配到 Blue')) return { type: 'start', index };
  if (rest.startsWith(' 恰好到达终点')) return { type: 'finish', index };
  if (rest.startsWith(' 无法支付') || rest.startsWith(' 余额耗尽')) {
    return { type: 'bankrupt', index, short: rest.startsWith(' 无法支付') };
  }
  const move = rest.match(/^ 掷出 (\d+) 点(，超出终点后退回)?，到达(?:终点|第 (\d+) 格)。$/);
  if (move) return { type: 'move', index, dice: Number(move[1]), bounced: !!move[2], to: Number(move[3] ?? FINISH) };
  const charge = rest.match(/^（(Blue|Pink)）：([^，]+)，(?:(收入|应付) \$(\d+)|无需支付)，余额 \$(\d+)。$/);
  if (charge) {
    const [, role, name, kind, amount, balance] = charge;
    return { type: 'card', index, role, name, amount: (kind === '应付' ? -1 : 1) * Number(amount ?? 0), balance: Number(balance) };
  }
  return null;
}

export function historyText(entry, players, lang) {
  const en = lang === 'en';
  if (!entry.type && !en) return entry.text;
  const event = entry.type ? entry : readLegacyEntry(entry.text, players);
  if (!event || !['start', 'move', 'finish', 'bankrupt', 'card', 'swap'].includes(event.type)
    || (event.type !== 'swap' && ![0, 1].includes(event.index))) return en ? 'Earlier turn' : entry.text;
  const label = i => {
    const p = players[i];
    if (event.computer && i === 1) return en ? 'Computer' : '电脑';
    const name = playerName(p, lang);
    return en && name === 'Player ' + p.id ? name : `${p.id} · ${name}`;
  };
  const { type, index, a, b, dice, bounced, to, role, amount, balance, short } = event;
  if (type === 'swap') return en
    ? `Roles swapped. A is now ${a} and B is now ${b}. Both players kept their spaces and balances.`
    : `双方交换角色：A 现在是 ${a}，B 现在是 ${b}。位置和余额不变。`;
  const who = label(index);
  switch (type) {
    case 'start': return en
      ? `${who} drew Blue and goes first. Both players start with $100.`
      : `${who} 分配到 Blue，先行动。双方各有 $100。`;
    case 'move': return en
      ? `${who} rolled a ${dice}${bounced ? ', bounced back from Finish,' : ''} and landed on ${spaceName(to, lang)}.`
      : `${who} 掷出 ${dice} 点${bounced ? '，超出终点后退回' : ''}，到达${spaceName(to, lang)}。`;
    case 'finish': return en ? `${who} landed exactly on Finish and won!` : `${who} 恰好到达终点，获胜！`;
    case 'card': {
      const name = resultTitle(event, lang);
      if (en) {
        const action = amount > 0 ? `earned $${amount}` : amount < 0 ? `owed $${-amount}` : 'no charge';
        return `${who} (${role}) · ${name} · ${action} · $${balance} left.`;
      }
      const action = amount > 0 ? `收入 $${amount}` : amount < 0 ? `应付 $${-amount}` : '无需支付';
      return `${who}（${role}）：${name}，${action}，余额 $${balance}。`;
    }
    case 'bankrupt': return en
      ? `${who} ${short ? 'couldn’t cover the cost' : 'ran out of money'}. ${label(1 - index)} won.`
      : `${who} ${short ? '无法支付本次费用' : '余额耗尽'}，${label(1 - index)} 获胜。`;
  }
}
