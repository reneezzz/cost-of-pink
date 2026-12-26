const key = 'cost-of-pink-language';
export let lang = 'zh';
try {
  if (localStorage.getItem(key) === 'en') lang = 'en';
} catch { /* Storage is optional. */ }
const requested = new URL(location.href).searchParams.get('lang');
if (requested === 'zh' || requested === 'en') lang = requested;
export const t = (zh, en) => lang === 'en' ? en : zh;

// Preserve the original Chinese strings when updating the same page in place.
export function initLanguage(onChange = () => {}) {
  const labels = [...document.querySelectorAll('[data-en], [data-en-label]')].map(node => ({
    node, zh: node.dataset.enLabel ? node.getAttribute('aria-label') : node.textContent,
  }));
  function apply() {
    document.documentElement.lang = t('zh-CN', 'en');
    for (const { node, zh } of labels) {
      if (node.dataset.enLabel) node.setAttribute('aria-label', t(zh, node.dataset.enLabel));
      else node.textContent = t(zh, node.dataset.en);
    }
    document.querySelectorAll('[data-lang]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    });
    document.querySelectorAll('.wordmark, .survey-link, .return-game').forEach(link => {
      const url = new URL(link.href);
      url.searchParams.set('lang', lang);
      link.href = url;
    });
  }
  for (const group of document.querySelectorAll('.language-switch')) {
    group.innerHTML = `<button type="button" lang="zh-CN" data-lang="zh">中文</button>
      <button type="button" lang="en" data-lang="en">English</button>`;
    group.addEventListener('click', event => {
      const selected = event.target.closest('button')?.dataset.lang;
      if (!selected || selected === lang) return;
      lang = selected;
      try { localStorage.setItem(key, lang); } catch { /* Use this tab only. */ }
      const url = new URL(location.href);
      url.searchParams.set('lang', lang);
      history.replaceState(history.state, '', url);
      apply();
      onChange();
    });
  }
  apply();
}
