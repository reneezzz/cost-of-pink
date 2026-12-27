// Supabase's publishable browser key carries no admin privileges. See survey.sql.
const endpoint = 'https://qihzhstdpunrhnknnbyz.supabase.co/rest/v1/survey_responses_v2';
const publishableKey = 'sb_publishable_s-xjQcmz-ptxPqFX0xj6hg_Urm4rkRx';

// Reuse the same anonymous response ID if a connection drops after an insert.
// A new questionnaire, or a change in its answers, gets a fresh ID.
export function createSubmission() {
  let previous;
  return async function submit(answers, language) {
    const content = JSON.stringify(answers);
    const retry = previous?.content === content;
    if (!retry) {
      previous = {
        content,
        body: JSON.stringify({ id: crypto.randomUUID(), language, ...answers }),
      };
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          apikey: publishableKey,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: previous.body,
        signal: controller.signal,
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        redirect: 'error',
      });
      if (response.status === 201) return;
      // The ID is the table's only unique constraint.
      if (retry && response.status === 409 && (await response.json()).code === '23505') return;
      throw new Error('Response not confirmed');
    } finally {
      clearTimeout(timeout);
    }
  };
}
