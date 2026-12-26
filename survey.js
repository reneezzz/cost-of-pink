import { initLanguage, lang, t } from './language.js';
import { pages, questions, normalize, invalidFields, applies, maxLength } from './survey-data.js?v=1';
import { createSubmission } from './survey-submit.js?v=1';

const $ = id => document.getElementById(id);
const form = $('survey-form');
const steps = $('survey-steps');
const questionArea = $('questions');
const submitError = $('submit-error');
const last = pages.length - 1;
let current = 0;
let sending = false;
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
  prompt.append(element('span', 'label-text', q.label),
    q.required ? element('span', 'tag required', ['必答', 'Required']) : element('span', 'tag', ['选答', 'Optional']));
  label.append(prompt);
  field.append(label);

  const error = element('p', 'question-error', q.options
    ? ['请选择一个选项。', 'Please choose an option.']
    : ['请填写你的回答。', 'Please write a response.']);
  error.id = 'error-' + q.key;
  error.setAttribute('role', 'alert');
  error.hidden = true;
  if (q.options) {
    const list = element('div', q.compact ? 'choice-list compact' : 'choice-list');
    for (const [value, zh, en] of q.options) {
      const option = element('label', 'choice');
      const radio = element('input');
      radio.type = 'radio';
      radio.name = q.key;
      radio.value = value;
      radio.required = !!q.required;
      radio.setAttribute('aria-describedby', error.id);
      option.append(radio, element('span', '', [zh, en]));
      list.append(option);
    }
    field.append(list);
    if (!q.required) {
      const clear = element('button', 'clear', ['清除选择', 'Clear selection']);
      clear.type = 'button';
      clear.disabled = true;
      clear.addEventListener('click', () => {
        for (const radio of list.querySelectorAll('input')) radio.checked = false;
        list.querySelector('input').focus({ preventScroll: true });
        updateFields();
      });
      label.append(clear);
    }
  } else {
    const textarea = element('textarea');
    textarea.name = textarea.id = q.key;
    textarea.rows = 3;
    textarea.maxLength = maxLength;
    textarea.required = !!q.required;
    textarea.setAttribute('aria-describedby', error.id);
    label.htmlFor = q.key;
    const count = element('small', 'length-hint');
    count.hidden = true;
    textarea.addEventListener('input', () => {
      count.hidden = textarea.value.length < maxLength - 200;
      count.textContent = textarea.value.length + ' / ' + maxLength;
    });
    field.append(textarea, count);
  }
  field.append(error);
  return field;
}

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
    if (q.number || q.key === 'other_feedback') {
      card = element('div', 'survey-card');
      section.append(card);
    }
    card.append(makeQuestion(q));
  }
  questionArea.append(section);
  return section;
});

function answers() {
  return Object.fromEntries(new FormData(form));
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
  for (const q of questions) {
    const field = $('field-' + q.key);
    if (q.showFor) {
      field.hidden = !applies(q, data);
      field.querySelector('textarea').disabled = field.hidden;
    }
    if (q.options && !q.required) field.querySelector('.clear').disabled = !data[q.key];
    if (field.classList.contains('invalid') && !invalidFields(data, [q]).length) markInvalid(q, false);
  }
}

function updateCopy() {
  $('page-count').textContent = t('第 ' + (current + 1) + ' / ' + pages.length + ' 页', 'Page ' + (current + 1) + ' of ' + pages.length);
  $('action-label').textContent = sending ? t('提交中…', 'Sending…')
    : current !== last ? t('下一页', 'Next') : t('提交问卷', 'Submit');
  submitError.textContent = t('未能确认提交。回答仍在此页面，请检查网络后重试。', 'We couldn’t confirm your submission. Your answers are still here. Check your connection and try again.');
  for (const input of form.querySelectorAll('textarea')) {
    input.placeholder = t('写下你的回答…', 'Write your answer…');
  }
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
  updateFields();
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
  field.querySelector('input,textarea').focus({ preventScroll: true });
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

form.addEventListener('input', updateFields);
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
  if (sending || (!form.hidden && Object.values(answers()).some(value => value.trim()))) {
    event.preventDefault();
    event.returnValue = true;
  }
});
initLanguage(updateCopy);
$('loading').hidden = true;
form.hidden = false;
showPage(0, false);
