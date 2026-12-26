// A stable code for each option keeps Chinese and English answers comparable in a CSV.
export const pages = [
  {
    title: ['游戏体验', 'Playing the game'],
    questions: [
      {
        number: 1, key: 'q1_play_mode', required: true,
        label: ['这局你是怎么玩的？', 'How did you play this game?'],
        options: [
          ['vs_computer', '单人对电脑', 'I played against the computer'],
          ['both_sides', '同屏双人，我一个人轮流操作 A 和 B', 'I used two-player mode and took turns playing both A and B'],
          ['two_people', '同屏双人，我和另一个人各玩一边', 'Another person and I each played one side on the same screen'],
          ['changed_mode', '中途换过玩法', 'I switched how I played partway through'],
        ],
      },
      {
        number: 2, key: 'q2_memorable', compact: true,
        label: ['刚才玩游戏的时候，有没有哪个情节让你印象比较深刻？', 'Was there a moment in the game that stood out to you?'],
        options: [
          ['yes', '有', 'Yes'],
          ['no', '没有', 'No'],
          ['unsure', '说不清', 'I’m not sure'],
          ['prefer_not_to_answer', '暂时不想回答', 'I’d rather not answer'],
        ],
      },
      {
        key: 'q2_reaction', showFor: ['yes'], required: true,
        label: ['当时发生了什么？你的第一反应是什么？', 'What happened? What was your first reaction?'],
      },
      {
        key: 'q2_thoughts', showFor: ['no', 'unsure'],
        label: ['玩的时候，你主要在想什么？', 'What was mostly on your mind as you played?'],
      },
    ],
  },
  {
    title: ['游戏印象', 'Your take'],
    questions: [
      {
        number: 3, key: 'q3_game_meaning',
        label: ['如果朋友问你《Cost of Pink》在讲什么，你会怎么说？', 'If a friend asked what Cost of Pink is about, what would you say?'],
      },
      {
        key: 'q3_detail',
        label: ['游戏里的哪个细节让你这么想？', 'What detail in the game led you to think that?'],
      },
      {
        key: 'q3_read_notes',
        label: ['抽卡后，你读过「想一想」里的说明吗？', 'After drawing a card, did you read the “Did you know?” notes?'],
        options: [
          ['every_time', '每次出现都读了', 'I read them every time they appeared'],
          ['some', '只读了部分卡片的说明', 'I read the notes on some cards'],
          ['saw_not_read', '看到过，但没读', 'I noticed them but didn’t read them'],
          ['never_saw', '没看到过这段说明', 'I never noticed these notes'],
          ['cannot_recall', '记不清了', 'I don’t remember'],
        ],
      },
    ],
  },
  {
    title: ['角色与规则', 'Roles and rules'],
    questions: [
      {
        number: 4, key: 'q4_gap', required: true,
        label: ['和你在现实生活中见过的情况相比，你觉得游戏里粉色和蓝色两个角色在花费或收入上的差距怎么样？', 'How did the differences in spending or income between Pink and Blue compare with what you’ve seen in real life?'],
        options: [
          ['smaller', '游戏里的差距更小', 'The differences were smaller in the game'],
          ['similar', '和现实中的差距差不多', 'They were about the same as in real life'],
          ['larger', '游戏里的差距更大', 'The differences were larger in the game'],
          ['varies', '有些卡上的差距更大，有些更小', 'They were larger on some cards and smaller on others'],
          ['no_experience', '我没见过类似的情况', 'I haven’t seen similar situations in real life'],
          ['unsure', '说不清', 'I’m not sure'],
        ],
      },
      {
        number: 5, key: 'q5_roles',
        label: ['你是怎么理解游戏里粉色和蓝色这两个角色的？', 'How did you interpret the Pink and Blue roles in the game?'],
      },
      {
        key: 'q5_after_swap',
        label: ['如果这局交换过角色，换到另一边后，你的看法有变化吗？', 'If you switched roles during this game, did playing the other side change your perspective?'],
      },
      {
        number: 6, key: 'q6_change',
        label: ['如果能改一张卡或一条规则，你会改什么？为什么？', 'If you could change one card or one rule, what would you change and why?'],
      },
    ],
  },
  {
    title: ['试玩之前', 'Before you played'],
    questions: [
      {
        number: 7, key: 'q7_familiarity',
        label: ['参加这次试玩之前，你对“粉红税”（Pink Tax）这个说法有多熟悉？', 'Before this playtest, how familiar were you with the term “pink tax”?'],
        options: [
          ['never_heard', '从没听过', 'I’d never heard of it'],
          ['heard_only', '听过，但不清楚是什么意思', 'I’d heard of it but wasn’t sure what it meant'],
          ['rough_idea', '大致知道是什么意思', 'I had a general idea of what it meant'],
          ['could_explain', '能用自己的话解释并举例', 'I could explain it in my own words and give an example'],
          ['cannot_recall', '记不清了', 'I don’t remember'],
        ],
      },
      {
        number: 8, key: 'q8_compared', compact: true,
        label: ['参加这次试玩之前，你有没有比较过同类商品的男款和女款？', 'Before this playtest, had you ever compared men’s and women’s versions of similar products?'],
        options: [
          ['yes', '比较过', 'Yes'],
          ['no', '没有比较过', 'No'],
          ['cannot_recall', '记不清了', 'I don’t remember'],
        ],
      },
      {
        key: 'other_feedback',
        label: ['还有什么想告诉我们的吗？', 'Is there anything else you’d like to tell us?'],
      },
    ],
  },
];

export const questions = pages.flatMap(page => page.questions);
export const maxLength = 5000;

export function applies(question, answers) {
  return !question.showFor || question.showFor.includes(answers.q2_memorable);
}

// Only include the active branch, even if the player wrote an answer then changed choices.
export function normalize(answers) {
  return Object.fromEntries(questions.map(q => [
    q.key, applies(q, answers) ? answers[q.key]?.trim() || null : null,
  ]));
}

export function invalidFields(answers, fields = questions) {
  return fields.filter(q => {
    if (!applies(q, answers)) return false;
    const answer = answers[q.key]?.trim();
    if (!answer) return q.required;
    return q.options ? !q.options.some(([code]) => code === answer) : answer.length > maxLength;
  });
}
