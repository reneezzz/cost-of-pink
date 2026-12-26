import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pages, questions, invalidFields, normalize, maxLength } from '../survey-data.js';
import { createSubmission } from '../survey-submit.js';

const minimum = { q1_play_mode: 'vs_computer', q4_gap: 'similar' };
const followup = { ...minimum, q2_memorable: 'yes' };
const invalid = data => invalidFields(data).map(q => q.key);

test('the survey keeps eight numbered items, all subquestions and all bilingual options in order', () => {
  assert.deepEqual(questions.map(q => q.number).filter(Boolean), [1,2,3,4,5,6,7,8]);
  assert.equal(new Set(questions.map(q => q.key)).size, 14);
  assert.deepEqual(questions.filter(q => q.options).map(q => q.options.length), [4,4,5,6,5,3]);
  assert.equal(pages.length, 4);
  const schema = readFileSync(new URL('../survey.sql', import.meta.url), 'utf8');
  const codebook = readFileSync(new URL('../survey-codebook.csv', import.meta.url), 'utf8');
  for (const q of questions) {
    assert.ok(q.label.every(text => text.trim()));
    assert.ok(schema.includes(q.key + ' text'));
    assert.ok(codebook.includes(q.label[0]) && codebook.includes(q.label[1]));
    if (!q.options) {
      assert.ok(schema.includes('char_length(' + q.key + ') between 1 and ' + maxLength));
      continue;
    }
    assert.equal(new Set(q.options.map(option => option[0])).size, q.options.length);
    for (const [value, zh, en] of q.options) {
      assert.ok(value && zh && en);
      assert.ok(codebook.includes([value, zh, en].map(v => '"' + v + '"').join(',')));
    }
    const choices = q.options.map(([code]) => "'" + code + "'").join(', ');
    assert.ok(schema.includes(q.key + ' in (' + choices + ')'));
    assert.ok(invalid({ ...minimum, [q.key]: 'unknown' }).includes(q.key));
  }
});

test('only Q1, Q4 and the yes branch are required and whitespace does not count', () => {
  assert.deepEqual(invalid({}), ['q1_play_mode', 'q4_gap']);
  assert.deepEqual(invalid(minimum), []);
  assert.deepEqual(invalid(followup), ['q2_reaction']);
  assert.deepEqual(invalid({ ...followup, q2_reaction: '　\n ' }), ['q2_reaction']);
  assert.deepEqual(invalid({ ...followup, q2_reaction: '回答' }), []);
  assert.deepEqual(invalid({ ...minimum, q3_detail: 'a'.repeat(maxLength + 1) }), ['q3_detail']);
  assert.deepEqual(invalidFields({}, pages[1].questions), []);
  assert.deepEqual(invalidFields({}, pages[3].questions), []);
});

test('only visible answers are sent, and empty or irrelevant answers become null', () => {
  const data = {
    ...minimum, q2_reaction: '  初次反应\nand a second line. ', q2_thoughts: ' thoughts ',
    q6_change: '  ', extra: 'must not leave the device',
  };
  for (const [choice, reaction, thoughts] of [
    ['yes', '初次反应\nand a second line.', null],
    ['no', null, 'thoughts'], ['unsure', null, 'thoughts'],
    ['prefer_not_to_answer', null, null], [undefined, null, null],
  ]) {
    const output = normalize({ ...data, q2_memorable: choice });
    assert.deepEqual(invalid(output), []);
    assert.equal(output.q2_reaction, reaction);
    assert.equal(output.q2_thoughts, thoughts);
    assert.equal(output.q6_change, null);
    assert.equal(Object.hasOwn(output, 'extra'), false);
  }
});

test('network failure and retry preserve the response ID, while a new player gets a new ID', async t => {
  const requests = [];
  const submit = createSubmission();
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.ok(url.endsWith('/rest/v1/survey_responses'));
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
  await assert.rejects(submit({ ...minimum, q6_change: 'updated' }, 'zh'));
  assert.notEqual(ids[0], ids[1]);
  for (let i = 0; i < 3; i++) await assert.rejects(submit(minimum, 'zh'));
});
