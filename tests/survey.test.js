import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pages, questions, invalidFields, normalize, maxLength, nicknameLength, optionsFor } from '../survey-data.js';
import { createSubmission } from '../survey-submit.js';

const minimum = {
  nickname: 'test', q1_play_mode: 'vs_computer', q1_progress: 'stopped', q1_swapped: 'no',
  q2_moment: 'money', q2_reaction: 'A reaction', q3_game_meaning: 'My own take',
  q4_influences: ['balances'], q4_read_notes: 'no', q5_views: ['familiar'], q6_shift: 'unchanged',
};
const invalid = data => invalidFields(data).map(q => q.key);
const field = key => questions.find(q => q.key === key);

test('the seven numbered prompts, branch fields and option codes match the schema and codebook', () => {
  assert.deepEqual(questions.map(q => q.number).filter(Boolean), [1,2,3,4,5,6,7]);
  assert.equal(new Set(questions.map(q => q.key)).size, questions.length);
  assert.deepEqual(questions.filter(q => q.options).map(q => q.options.length), [5,2,2,2,8,9,2,6,6]);
  assert.equal(pages.length, 5);
  const schema = readFileSync(new URL('../survey.sql', import.meta.url), 'utf8');
  const codebook = readFileSync(new URL('../survey-codebook.csv', import.meta.url), 'utf8');
  assert.ok(schema.includes('public.survey_responses_v2'));
  assert.ok(codebook.includes('"is_test"'));
  for (const q of questions) {
    assert.ok(q.label.every(text => text.trim()));
    assert.ok(schema.includes(q.key + (q.multiple ? ' text[]' : ' text')));
    assert.ok(codebook.includes(q.label[0]) && codebook.includes(q.label[1]), q.key);
    if (!q.options) {
      assert.ok(schema.includes('char_length(' + q.key + ') ' + (q.short ? 'between 1 and ' + nicknameLength : '<= ' + maxLength)));
      continue;
    }
    assert.equal(new Set(q.options.map(([value]) => value)).size, q.options.length);
    for (const [value, zh, en] of q.options) {
      assert.ok(value && zh && en);
      assert.ok(codebook.includes([value, zh, en].map(v => '"' + v + '"').join(',')));
    }
    const choices = q.options.map(([code]) => "'" + code + "'").join(', ');
    assert.ok(schema.includes(q.key + (q.multiple ? ' <@ array[' + choices + ']' : ' in (' + choices + ')')));
  }
});

test('required responses cannot be skipped and whitespace is not an answer', () => {
  assert.deepEqual(invalid(minimum), []);
  for (const key of Object.keys(minimum)) {
    assert.ok(invalid({ ...minimum, [key]: undefined }).includes(key), key);
    assert.ok(invalid({ ...minimum, [key]: '　\n ' }).includes(key), key);
  }
  assert.deepEqual(invalid({ ...minimum, nickname: 'A'.repeat(nicknameLength + 1) }), ['nickname']);
  assert.deepEqual(invalid({ ...minimum, q7_change: 'a'.repeat(maxLength + 1) }), ['q7_change']);
  assert.deepEqual(invalidFields({}, pages[0].questions).map(q=>q.key),
    ['nickname', 'q1_play_mode', 'q1_progress', 'q1_swapped']);
  assert.equal(normalize({ ...minimum, nickname: '   TeSt  ' }).nickname, 'TeSt');
});

test('the two ambiguous modes ask about a second player; solo actions never imply a discussion', () => {
  for (const mode of ['changed_mode', 'other']) {
    const data = { ...minimum, q1_play_mode: mode };
    assert.deepEqual(invalid(data), ['q1_with_player']);
    for (const answer of ['yes', 'no']) {
      const complete = { ...data, q1_with_player: answer };
      assert.equal(normalize(complete).q1_with_player, answer);
      assert.deepEqual(invalid(complete), []);
    }
  }
  for (const mode of ['vs_computer', 'both_sides', 'two_people']) {
    const paired = mode === 'two_people';
    for (const swap of ['yes', 'no']) {
      const data = { ...minimum, q1_play_mode: mode, q1_with_player: paired ? 'no' : 'yes', q1_swapped: swap };
      assert.equal(normalize(data).q1_with_player, paired ? 'yes' : 'no');
      for (const key of ['q2_moment', 'q4_influences']) {
        const options = optionsFor(field(key), data).map(([code]) => code);
        assert.equal(options.includes('discussion'), paired);
        assert.equal(options.includes('swap'), swap === 'yes');
      }
      const withRule = { ...data, q4_swap_rule: 'Optional comment' };
      assert.equal(normalize(withRule).q4_swap_rule, swap === 'yes' ? 'Optional comment' : null);
    }
  }
});

test('going back excludes stale branches, unknown fields and duplicate selections', () => {
  const data = {
    ...minimum, q2_moment: 'swap', q2_other: 'hidden', q4_swap_rule: 'hidden',
    q4_influences: ['discussion', 'swap', 'balances', 'balances', 'unrecognized'],
    q5_views: ['smaller', 'larger'], q5_other: 'hidden', q6_comment: 'hidden', ip: 'ignored',
    is_test: true, submitted_at: 'ignored', game: { unrelated: true },
  };
  const out = normalize(data);
  assert.deepEqual(invalid(data), ['q2_moment']);
  assert.deepEqual(out.q4_influences, ['balances']);
  assert.deepEqual(out.q5_views, ['larger', 'smaller']);
  for (const key of ['q2_moment', 'q2_reaction', 'q2_other', 'q4_swap_rule', 'q5_other', 'q6_comment']) assert.equal(out[key], null);
  assert.deepEqual(Object.keys(out), questions.map(q => q.key));
  assert.deepEqual(invalid({ ...minimum, q4_influences: ['discussion', 'swap'] }), ['q4_influences']);
  assert.deepEqual(invalid({ ...minimum, q5_views: [] }), ['q5_views']);
});

test('each other option requires free text even if other boxes are checked', () => {
  for (const [key, value, detail] of [
    ['q2_moment', 'other', 'q2_other'],
    ['q4_influences', ['chance','other'], 'q4_other'],
    ['q5_views', ['other','mismatch'], 'q5_other'],
    ['q6_shift', 'other', 'q6_comment'],
  ]) {
    const data = { ...minimum, [key]: value };
    assert.deepEqual(invalid(data), [detail]);
    assert.deepEqual(invalid({ ...data, [detail]: '　\n  ' }), [detail]);
    data[detail] = '  两行\nTest  ';
    assert.deepEqual(invalid(data), []);
    const output = normalize(data);
    assert.equal(output[detail], '两行\nTest');
    if (key === 'q2_moment') assert.equal(output.q2_reaction, null);
  }
});

test('Q6 optional comments are recorded only when expanded, and Q7 remains optional', () => {
  const data = { ...minimum, showComment: true, q6_comment: 'I have a question.' };
  assert.deepEqual(invalid({ ...data, q6_comment: ' ' }), []);
  assert.equal(normalize(data).q6_comment, data.q6_comment);
  assert.equal(normalize({ ...data, showComment: false }).q6_comment, null);
  assert.equal(normalize(data).q7_change, null);
  assert.equal(normalize({ ...data, q7_change: 'Hello' }).q7_change, 'Hello');
});

test('network failure and retry preserve the response ID, while a new player gets a new ID', async t => {
  const requests = [];
  const submit = createSubmission();
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.endsWith('/rest/v1/survey_responses_v2'));
    assert.equal(options.method, 'POST');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.headers.Prefer, 'return=minimal');
    assert.ok(options.headers.apikey.startsWith('sb_publishable_'));
    requests.push(JSON.parse(options.body));
    if (requests.length === 1) throw new Error('Offline');
    if (requests.length === 2) return Response.json({code:'23505'}, {status:409});
    return new Response(null, {status:201});
  });
  await assert.rejects(submit(minimum, 'zh'), /Offline/);
  await submit(minimum, 'zh');
  await createSubmission()(minimum, 'en');
  assert.deepEqual(requests[0], requests[1]);
  assert.notEqual(requests[0].id, requests[2].id);
  assert.equal(requests[2].language, 'en');
});

test('unconfirmed requests never display success, even when retried', async t => {
  const submit = createSubmission();
  const statuses = [409, 400, 409, 500, 200];
  const ids = [];
  t.mock.method(globalThis, 'fetch', async (_, {body}) => {
    ids.push(JSON.parse(body).id);
    return Response.json({ code: ids.length === 1 ? '23505' : 'other' }, {status: statuses.shift()});
  });
  await assert.rejects(submit(minimum, 'zh'));
  await assert.rejects(submit({ ...minimum, q7_change: 'updated' }, 'zh'));
  assert.notEqual(ids[0], ids[1]);
  for (let i = 0; i < 3; i++) await assert.rejects(submit(minimum, 'zh'));
});
