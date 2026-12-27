import { initLanguage, lang, t } from './language.js';
import { pages, questions, normalize, invalidFields, applies, required, optionsFor, maxLength, nicknameLength } from './survey-data.js?v=2';
import { createSubmission } from './survey-submit.js?v=2';

const $ = id => document.getElementById(id);
const form = $('survey-form');
const steps = $('survey-steps');
const questionArea = $('questions');
const submitError = $('submit-error');
const last = pages.length - 1;
let current = 0;
let sending = false;
let showComment = false;
let submit = createSubmission();

function element(tag, className, copy) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (copy) {
    node.textContent = copy[0];
    node.dataset.en = copy[1];
  }
  return node;
}

function makeQuestion(q) {
  const field = element(q.options ? 'fieldset' : 'div', 'question');
  field.id = 'field-' + q.key;
  const label = element(q.options ? 'legend' : 'label');
  const prompt = element('span', 'prompt');
  if (q.number) {
    const number = element('span', 'number');
    number.textContent = q.number;
    prompt.append(number);
  }
  const tag = element('span', 'tag');
  prompt.append(element('span', 'label-text', q.label), tag);
  label.append(prompt);
  field.append(label);

  const error = element('p', 'question-error', q.multiple
    ? ['请至少选择一项。', 'Please select at least one option.']
    : q.options ? ['请选择一个选项。', 'Please choose an option.']
    : q.short ? ['请输入昵称。', 'Please enter a nickname.']
    : ['请填写你的回答。', 'Please write a response.']);
  error.id = 'error-' + q.key;
  error.setAttribute('role', 'alert');
  error.hidden = true;
  const describedBy = [error.id];
  if (q.hint) {
    const hint = element('p', 'question-hint', q.hint);
    hint.id = 'hint-' + q.key;
    field.append(hint);
    describedBy.unshift(hint.id);
  }
  if (q.options) {
    const list = element('div', q.compact ? 'choice-list compact' : 'choice-list');
    for (const [value, zh, en] of q.options) {
      const option = element('label', 'choice');
      const input = element('input');
      input.type = q.multiple ? 'checkbox' : 'radio';
      input.name = q.key;
      input.value = value;
      input.required = !q.multiple && !!q.required;
      input.setAttribute('aria-describedby', describedBy.join(' '));
      option.append(input, element('span', '', [zh, en]));
      list.append(option);
    }
    field.append(list);
  } else {
    const input = element(q.short ? 'input' : 'textarea', 'written-answer');
    input.name = input.id = q.key;
    if (q.short) {
      input.type = 'text';
      input.autocomplete = 'off';
      input.autocapitalize = 'off';
    } else input.rows = 3;
    input.maxLength = q.short ? nicknameLength : maxLength;
    input.setAttribute('aria-describedby', describedBy.join(' '));
    label.htmlFor = q.key;
    const count = element('small', 'length-hint');
    count.hidden = true;
    input.addEventListener('input', () => {
      count.hidden = input.value.length < input.maxLength - (q.short ? 10 : 200);
      count.textContent = input.value.length + ' / ' + input.maxLength;
    });
    field.append(input, count);
  }
  field.append(error);
  return field;
}

const addComment = element('button', 'add-comment', ['＋ 补充说明（选答）', '+ Add a comment (optional)']);
addComment.type = 'button';
addComment.setAttribute('aria-controls', 'field-q6_comment');
addComment.addEventListener('click', () => {
  showComment = true;
  updateFields();
  $('q6_comment').focus();
});

const sections = pages.map((page, index) => {
  const step = element('button');
  step.type = 'button';
  const number = element('span', 'step-index');
  number.textContent = String(index + 1).padStart(2, '0');
  step.append(number, element('span', '', page.title));
  step.addEventListener('click', () => { if (!sending && index < current) showPage(index); });
  steps.append(step);

  const section = element('section');
  section.hidden = true;
  const heading = element('h2', 'visually-hidden', page.title);
  heading.id = 'page-' + index;
  heading.tabIndex = -1;
  section.setAttribute('aria-labelledby', heading.id);
  section.append(heading);
  let card;
  for (const q of page.questions) {
    if (q.number || q.ownCard) {
      card = element('div', 'survey-card');
      section.append(card);
    }
    if (q.expandable) card.append(addComment);
    card.append(makeQuestion(q));
  }
  questionArea.append(section);
  return section;
});

function answers() {
  const values = new FormData(form);
  const data = Object.fromEntries(values);
  for (const q of questions) {
    if (q.multiple) data[q.key] = values.getAll(q.key);
  }
  return { ...data, showComment };
}

function markInvalid(q, invalid) {
  const field = $('field-' + q.key);
  field.classList.toggle('invalid', invalid);
  $('error-' + q.key).hidden = !invalid;
  for (const input of field.querySelectorAll('input,textarea')) {
    if (invalid) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }
}

function updateFields() {
  const data = answers();
  addComment.hidden = !data.q6_shift || data.q6_shift === 'other' || showComment;
  for (const q of questions) {
    const field = $('field-' + q.key);
    field.hidden = !applies(q, data);
    const mustAnswer = required(q, data);
    const tag = field.querySelector('.tag');
    tag.classList.toggle('required', mustAnswer);
    const copy = q.multiple ? t('多选 · 必答', 'Select all that apply · Required')
      : mustAnswer ? t('必答', 'Required') : t('选答', 'Optional');
    if (tag.textContent !== copy) tag.textContent = copy;
    if (q.options) {
      const allowed = optionsFor(q, data).map(([code]) => code);
      for (const input of field.querySelectorAll('input')) {
        const hide = field.hidden || !allowed.includes(input.value);
        input.closest('label').hidden = hide;
        input.disabled = hide;
        if (hide) {
          input.checked = false;
          if (data[q.key] === input.value) delete data[q.key];
        }
      }
    } else {
      const input = $(q.key);
      input.disabled = field.hidden;
      input.required = mustAnswer && !field.hidden;
    }
    if (field.classList.contains('invalid') && !invalidFields(data, [q]).length) markInvalid(q, false);
  }
}

function updateCopy() {
  $('page-count').textContent = t('第 ' + (current + 1) + ' / ' + pages.length + ' 页', 'Page ' + (current + 1) + ' of ' + pages.length);
  $('action-label').textContent = sending ? t('提交中…', 'Sending…')
    : current !== last ? t('下一页', 'Next') : t('提交问卷', 'Submit');
  submitError.textContent = t('未能确认提交。回答仍在此页面，请检查网络后重试。', 'We couldn’t confirm your submission. Your answers are still here. Check your connection and try again.');
  for (const q of questions) {
    if (q.options) continue;
    $(q.key).placeholder = q.placeholder ? t(...q.placeholder) : t('写下你的回答…', 'Write your answer…');
  }
  updateFields();
}

function showPage(index, moveFocus = true) {
  current = index;
  sections.forEach((section, i) => {
    section.hidden = i !== index;
    const step = steps.children[i];
    step.className = i < index ? 'past' : i === index ? 'current' : '';
    step.disabled = i >= index;
    if (i === index) step.setAttribute('aria-current', 'step');
    else step.removeAttribute('aria-current');
  });
  $('previous').hidden = index === 0;
  form.querySelector('.submission-note').hidden = index !== last;
  submitError.hidden = true;
  updateCopy();
  if (moveFocus) {
    window.scrollTo(0, 0);
    sections[index].querySelector('h2').focus({ preventScroll: true });
  }
}

function checkPage() {
  const errors = invalidFields(answers(), current === last ? questions : pages[current].questions);
  if (!errors.length) return true;
  const index = pages.findIndex(page => page.questions.includes(errors[0]));
  if (index !== current) showPage(index);
  for (const q of errors) markInvalid(q, true);
  const field = $('field-' + errors[0].key);
  field.scrollIntoView({ block: 'center' });
  field.querySelector('input:enabled,textarea:enabled').focus({ preventScroll: true });
  return false;
}

function setSending(busy) {
  sending = busy;
  form.setAttribute('aria-busy', String(busy));
  $('continue').disabled = $('previous').disabled = busy;
  questionArea.inert = steps.inert = busy;
  updateCopy();
}

function finish() {
  form.reset();
  showComment = false;
  submit = createSubmission();
  form.hidden = true;
  document.querySelector('.survey-intro').hidden = true;
  $('thank-you').hidden = false;
  window.scrollTo(0, 0);
  $('thanks-title').focus({ preventScroll: true });
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (sending || form.hidden || !checkPage()) return;
  if (current < last) {
    showPage(current + 1);
    return;
  }
  submitError.hidden = true;
  const data = normalize(answers());
  setSending(true);
  try {
    await submit(data, lang);
    finish();
  } catch {
    submitError.hidden = false;
    submitError.scrollIntoView({ block: 'nearest' });
  } finally {
    setSending(false);
  }
});

form.addEventListener('input', event => {
  if (event.target.name === 'q6_shift' && event.target.value === 'other') showComment = false;
  updateFields();
});
$('previous').addEventListener('click', () => { if (current && !sending) showPage(current - 1); });
$('another').addEventListener('click', () => {
  form.reset();
  for (const counter of form.querySelectorAll('.length-hint')) counter.hidden = true;
  for (const q of questions) markInvalid(q, false);
  $('thank-you').hidden = true;
  document.querySelector('.survey-intro').hidden = form.hidden = false;
  showPage(0);
});
window.addEventListener('beforeunload', event => {
  if (sending || (!form.hidden && [...new FormData(form).values()].some(value => value.trim()))) {
    event.preventDefault();
    event.returnValue = true;
  }
});
initLanguage(updateCopy);
$('loading').hidden = true;
form.hidden = false;
showPage(0, false);
