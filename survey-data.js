// Both languages use the same stored codes. Conditional fields never read game saves.
const other = ['other', '我有别的想说', 'I have something else to say'];
const yesNo = [['yes', '有', 'Yes'], ['no', '没有', 'No']];
const hasOther = (answers, key) => Array.isArray(answers[key]) && answers[key].includes('other');
const swapped = answers => answers.q1_swapped === 'yes';
const playedTogether = answers => withPlayer(answers) === 'yes';
const ambiguousMode = answers => ['changed_mode', 'other'].includes(answers.q1_play_mode);

export function withPlayer(answers) {
  if (answers.q1_play_mode === 'two_people') return 'yes';
  if (['vs_computer', 'both_sides'].includes(answers.q1_play_mode)) return 'no';
  return ambiguousMode(answers) ? answers.q1_with_player : undefined;
}

export const pages = [
  {
    title: ['本局情况', 'Your game'],
    questions: [
      {
        key: 'nickname', short: true, required: true, ownCard: true,
        label: ['昵称', 'Nickname'],
        hint: ['取一个昵称就好，请勿填写真实姓名或联系方式。', 'Use a nickname. Please leave out your real name and contact details.'],
        placeholder: ['请输入昵称', 'Enter a nickname'],
      },
      {
        number: 1, key: 'q1_play_mode', required: true,
        label: ['这局你是怎么玩的？', 'How did you play this game?'],
        options: [
          ['vs_computer', '单人对电脑', 'I played against the computer'],
          ['both_sides', '同屏双人，我一个人轮流操作 A 和 B', 'I used two-player mode and took turns playing both A and B'],
          ['two_people', '同屏双人，我和另一个人各玩一边', 'Another person and I each played one side on the same screen'],
          ['changed_mode', '中途换过玩法', 'I switched how I played partway through'],
          ['other', '其他', 'Other'],
        ],
      },
      {
        key: 'q1_with_player', show: ambiguousMode, required: true, compact: true,
        label: ['这局有没有和另一位玩家一起玩？', 'Did you play with another person at any point?'],
        options: yesNo,
      },
      {
        key: 'q1_progress', required: true,
        label: ['这局游戏进行到了哪一步？', 'How far did you get in this game?'],
        options: [
          ['finished', '已经结束（有人到达终点或游戏因余额不足结束）', 'The game ended because someone reached Finish or ran out of money'],
          ['stopped', '玩到中途就停止了', 'I stopped partway through'],
        ],
      },
      {
        key: 'q1_swapped', required: true, compact: true,
        label: ['这局游戏中，粉色和蓝色角色有没有交换过？', 'Did the Pink and Blue roles switch sides during this game?'],
        options: yesNo,
      },
    ],
  },
  {
    title: ['游戏印象', 'Your take'],
    questions: [
      {
        number: 2, key: 'q2_moment', required: true,
        label: ['刚才这局游戏里，你记得最清楚的是哪个时刻？', 'Which moment from the game do you remember most clearly?'],
        options: [
          ['scenario', '读到卡牌里描述的生活情境时', 'Reading about an everyday situation on a card'],
          ['comparison', '对比同一张卡上粉色和蓝色角色的花费或收入时', 'Comparing what Pink and Blue spent or earned on the same card'],
          ['money', '付钱、领钱或看到余额变化时', 'Paying, receiving money or seeing a balance change'],
          ['swap', '交换角色时', 'Swapping roles', swapped],
          ['gameplay', '掷骰、移动棋子或看到游戏结局时', 'Rolling the die, moving a piece or seeing how the game ended'],
          ['notes', '阅读卡牌中「想一想」的说明时', 'Reading the “Did you know?” note on a card'],
          ['discussion', '和另一位玩家讨论时', 'Discussing the game with the other player', playedTogether],
          other,
        ],
      },
      {
        key: 'q2_reaction', required: true,
        show: a => !!a.q2_moment && a.q2_moment !== 'other',
        label: ['当时具体发生了什么？你当时是怎么想的，或者有什么感受？', 'What happened at that moment? What were you thinking or feeling?'],
        hint: ['写一两句话就好，不用记得卡牌的名字、具体金额或规则。', 'One or two sentences is enough. You don’t need to remember card names, exact amounts or rules.'],
      },
      {
        key: 'q2_other', required: true, show: a => a.q2_moment === 'other',
        label: ['你想说什么？', 'What would you like to share?'],
      },
      {
        number: 3, key: 'q3_game_meaning', required: true,
        label: ['如果有一位没玩过的朋友问你《Cost of Pink》想表达什么，你会怎样回答？游戏里的哪个细节让你这么想？', 'If a friend who hadn’t played Cost of Pink asked what it was trying to say, how would you answer? What detail in the game made you think that?'],
        hint: ['用自己的话写一两句就好。如果你没感受到明确的主题，也可以直接写出来。', 'Write a sentence or two in your own words. If you didn’t notice a clear theme, feel free to say so.'],
      },
    ],
  },
  {
    title: ['游戏细节', 'Details'],
    questions: [
      {
        number: 4, key: 'q4_influences', multiple: true, required: true,
        label: ['游戏里的哪些部分影响了你对《Cost of Pink》的理解？', 'Which parts of the game shaped how you understood Cost of Pink?'],
        options: [
          ['scenarios', '卡牌中的具体生活情境', 'The everyday situations described on the cards'],
          ['differences', '粉色与蓝色角色之间不同的收入、支出或其他条件', 'Differences in income, expenses or other conditions between Pink and Blue'],
          ['balances', '双方的余额在游戏过程中如何变化', 'How both players’ balances changed during the game'],
          ['chance', '掷骰和抽卡的随机性', 'The randomness of rolling the die and drawing cards'],
          ['swap', '交换粉色与蓝色角色', 'Swapping the Pink and Blue roles', swapped],
          ['notes', '卡牌中「想一想」的说明', 'The “Did you know?” notes on the cards'],
          ['outcome', '到达终点、破产等游戏结果', 'How the game ended, such as reaching Finish or going bankrupt'],
          ['discussion', '与另一位玩家的交流或讨论', 'Talking or discussing the game with the other player', playedTogether],
          other,
        ],
      },
      {
        key: 'q4_other', required: true, show: a => hasOther(a, 'q4_influences'),
        label: ['还有哪些部分影响了你的理解？', 'What else shaped your understanding?'],
      },
      {
        key: 'q4_swap_rule', show: swapped,
        label: ['交换角色后，双方都保留了各自原来的余额。你怎么看这条规则？', 'After swapping roles, both players kept their original balances. What do you think of this rule?'],
      },
      {
        key: 'q4_read_notes', required: true, compact: true,
        label: ['抽卡后，你有没有读过「想一想」里的说明？', 'After drawing a card, did you read any of the “Did you know?” notes?'],
        options: [['yes', '读了', 'Yes'], ['no', '没读', 'No']],
      },
    ],
  },
  {
    title: ['现实对照', 'Real life'],
    questions: [
      {
        number: 5, key: 'q5_views', multiple: true, required: true,
        label: ['就你刚才在游戏里遇到的情境而言，哪些描述符合你的看法？', 'Thinking about the situations you encountered in the game, which statements reflect your views?'],
        options: [
          ['familiar', '有些情境和我在生活中亲身经历或见过的情况相似', 'Some situations were similar to things I’ve experienced or seen in real life'],
          ['plausible', '有些情境我没遇到过，但我觉得现实中可能发生', 'I haven’t encountered some of these situations, but I think they could happen in real life'],
          ['larger', '有些卡牌上，两个角色的花费或收入差距比现实中更大', 'On some cards, the gap in spending or income between the roles was larger than in real life'],
          ['smaller', '有些卡牌上，两个角色的花费或收入差距比现实中更小', 'On some cards, the gap in spending or income between the roles was smaller than in real life'],
          ['mismatch', '有些情境或角色设定和现实不太相符，比如漏掉了重要的细节', 'Some situations or aspects of the roles didn’t ring true, for example because important details were missing'],
          other,
        ],
      },
      {
        key: 'q5_other', required: true, show: a => hasOther(a, 'q5_views'),
        label: ['你还有什么看法？', 'What else would you like to share?'],
        placeholder: ['可以举个例子，说说你想到的卡牌、角色设定或生活经历。', 'You can give an example of a card, an aspect of a role or a real-life experience that came to mind.'],
      },
    ],
  },
  {
    title: ['游戏反馈', 'Feedback'],
    questions: [
      {
        number: 6, key: 'q6_shift', required: true,
        label: ['与试玩之前相比，以下哪种描述最接近你现在对游戏所涉及的现实问题的想法？', 'Compared with before you played, which statement best describes how you now think about the real-world issues in the game?'],
        options: [
          ['noticed', '我注意到了一些以前没有留意过的现象', 'I noticed things I hadn’t paid attention to before'],
          ['reconsidered', '我对自己原来的看法产生了疑问，或者有了新的理解', 'I questioned my earlier views or gained a new understanding'],
          ['reinforced', '这局游戏让我更确信自己原来的判断', 'The game made me more confident in what I already thought'],
          ['unchanged', '我的看法基本没有变化', 'My views stayed much the same'],
          ['undecided', '我还没有形成明确的看法', 'I haven’t formed a clear opinion yet'],
          other,
        ],
      },
      {
        key: 'q6_comment', expandable: true, required: a => a.q6_shift === 'other',
        show: a => a.q6_shift === 'other' || (!!a.q6_shift && a.showComment === true),
        label: ['补充说明', 'Additional comments'],
        placeholder: ['可以说说你的想法或疑问，也可以说说为什么你的看法没有变化。', 'You can share your thoughts or questions, or explain why your views stayed the same.'],
      },
      {
        number: 7, key: 'q7_change',
        label: ['如果可以修改这款游戏的一个部分，你会改什么？为什么？', 'If you could change one part of this game, what would you change and why?'],
        hint: ['可以是卡牌内容、角色呈现、游戏规则、视觉或互动方式，也可以是你觉得不合理、容易误解或者没有被呈现出来的经历。没有想修改的地方也可以不填。', 'You might comment on the cards, the way the roles are portrayed, the rules, the visuals or how you interacted with the game. You can also describe an experience that felt inaccurate, was easy to misunderstand or was left out. Leave this blank if you wouldn’t change anything.'],
      },
    ],
  },
];

export const questions = pages.flatMap(page => page.questions);
export const maxLength = 5000;
export const nicknameLength = 60;
export const applies = (q, data) => !q.show || q.show(data);
export const required = (q, data) => typeof q.required === 'function' ? q.required(data) : !!q.required;
export const optionsFor = (q, data) => q.options.filter(([, , , show]) => !show || show(data));

// Clear stale choices when someone goes back and changes the mode or role swap.
export function normalize(data) {
  const result = {};
  const state = { ...data, q1_with_player: withPlayer(data) };
  for (const q of questions) {
    const value = state[q.key];
    if (!applies(q, state) && q.key !== 'q1_with_player') {
      result[q.key] = null;
    } else if (q.options) {
      const choices = optionsFor(q, state).map(([code]) => code);
      result[q.key] = q.multiple
        ? choices.filter(code => Array.isArray(value) && value.includes(code))
        : choices.includes(value) ? value : null;
    } else {
      result[q.key] = typeof value === 'string' ? value.trim() || null : null;
    }
    state[q.key] = result[q.key];
  }
  return result;
}

export function invalidFields(data, fields = questions) {
  const valid = normalize(data);
  const state = { ...valid, showComment: data.showComment };
  return fields.filter(q => {
    if (!applies(q, state)) return false;
    const answer = valid[q.key];
    if (q.multiple) return required(q, state) && !answer.length;
    if (!answer) return required(q, state);
    return answer.length > (q.short ? nicknameLength : maxLength);
  });
}
