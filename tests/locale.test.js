import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, CATEGORIES } from '../game-data.js';
import { createGame, rollTurn, settleCard, exchangeRoles } from '../game-engine.js';
import { cardCopy, categoryName, historyText, playerName, resultTitle } from '../locale.js';

const han = /\p{Script=Han}/u;

test('all cards and categories have English copy, including the same details as the Chinese deck', () => {
  for (const id of Object.keys(CATEGORIES)) {
    assert.doesNotMatch(categoryName(id, 'en'), han);
  }
  for (const card of CARDS) {
    const en = cardCopy(card, 'en');
    for (const field of ['name', 'detail', 'knowledge']) {
      assert.equal(!!en[field], !!card[field], card.id + ' ' + field);
      assert.doesNotMatch(en[field] || '', han);
    }
    assert.equal(resultTitle({ name: card.name }, 'en'), en.name);
  }
});

test('old Chinese logs keep the original roles, names, roll and cost in English', () => {
  const players = [{ id: 'A', name: 'Jo · Lee' }, { id: 'B', name: '玩家 B' }];
  const legacy = [
    ['A · Jo · Lee 分配到 Blue，先行动。双方各有 $100。', /Jo · Lee drew Blue.*\$100/],
    ['A · Jo · Lee 掷出 5 点，超出终点后退回，到达第 37 格。', /rolled a 5.*bounced.*Space 37/],
    ['A · Jo · Lee（Pink）：夹克，应付 $20，余额 $47。', /Jo · Lee \(Pink\).*Jacket.*\$20.*\$47/],
    ['B · 玩家 B（Blue）：发薪日，收入 $100，余额 $134。', /Player B \(Blue\).*Payday.*\$100.*\$134/],
    ['B · 玩家 B（Blue）：夜晚回家，无需支付，余额 $34。', /no charge.*\$34/],
    ['双方交换角色：A 现在是 Pink，B 现在是 Blue。位置和余额不变。', /A is now Pink and B is now Blue/],
    ['B · 玩家 B 掷出 2 点，到达终点。', /rolled a 2.*Finish/],
    ['B · 玩家 B 恰好到达终点，获胜！', /Player B.*won/],
    ['A · Jo · Lee 无法支付本次费用，B · 玩家 B 获胜。', /couldn’t cover.*Player B won/],
    ['B · 玩家 B 余额耗尽，A · Jo · Lee 获胜。', /ran out.*Jo · Lee won/],
  ];
  for (const [text, expected] of legacy) {
    const entry = { text, turn: 1 };
    const en = historyText(entry, players, 'en');
    assert.match(en, expected);
    assert.doesNotMatch(en, han);
    assert.equal(historyText(entry, players, 'zh'), text);
  }
  assert.equal(playerName({id:'A',name:'小林'},'en'), '小林');
});

test('a role change does not rewrite the cost or role in earlier bilingual history', () => {
  let game = createGame(['Rae', 'Sam'], () => 0);
  game = rollTurn(game, () => .2);
  game.cardId = 'shampoo';
  game.decks.selfcare.pile = game.decks.selfcare.pile.filter(id => id !== game.cardId);
  game.phase = 'settle';
  game = settleCard(game);
  game.phase = 'switch';
  game.players[0].position = 5;
  game = exchangeRoles(game);
  const original = structuredClone(game);
  const history = lang => game.history.map(entry => historyText(entry, game.players, lang));
  assert.match(history('en')[2], /Rae \(Blue\).*Shampoo.*\$7.*\$93/);
  assert.match(history('zh')[2], /Rae（Blue）.*洗发水.*\$7.*\$93/);
  assert.match(history('en')[3], /A is now Pink/);
  assert.deepEqual(game, original);
});

test('switching control of B keeps human and computer history separate', () => {
  let s = createGame(['Ari','Sam'], () => .8);
  assert.equal(playerName(s.players[1], 'zh', 'solo'), '电脑');
  assert.equal(playerName(s.players[1], 'en', 'solo'), 'Computer');
  s.mode='solo';
  s=rollTurn(s,()=>.22);
  s.mode='local';
  assert.equal(playerName(s.players[1], 'en', s.mode), 'Sam');
  assert.match(historyText(s.history[0],s.players,'en'), /Sam drew Blue/);
  assert.match(historyText(s.history[1],s.players,'en'), /^Computer rolled a 2/);
  assert.match(historyText(s.history[1],s.players,'zh'), /^电脑 掷出 2 点/);
});
