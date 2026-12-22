// Stable keys only. The browser supplies the Spanish labels, never the verification rules.
const allowed = new Set(['city','team','stadium','nickname','school','pet']);
const normalize = value => typeof value === 'string' && value.length <= 100
  ? value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().replace(/\s+/gu, ' ').toLowerCase()
  : '';

function pair(answers) {
  if (!Array.isArray(answers) || answers.length !== 2) return null;
  const values = answers.map(normalize);
  return values.every(v => v.length >= 2) && values[0] !== values[1] ? values : null;
}

// One slow, salted verifier for the entire pair. No separate answer hashes.
async function derive(userId, ids, values, salt) {
  const encoder = new TextEncoder();
  const material = await crypto.subtle.importKey(
    'raw', encoder.encode(JSON.stringify([userId, ids, values])), 'PBKDF2', false, ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits({
    name:'PBKDF2', hash:'SHA-256', iterations:600000, salt:encoder.encode(salt)
  }, material, 256);
  return Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2,'0')).join('');
}

export function equalDigest(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== 64 || b.length !== 64) return false;
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function createQuestions(account, {questions:ids, answers, password}, salt) {
  const values = pair(answers);
  if (!Array.isArray(ids) || ids.length !== 2 || ids[0] === ids[1] || !ids.every(id => allowed.has(id))) return null;
  const denied = [account.username, account.email, password, '123', '1234', 'password'].map(normalize);
  if (!values || values.some(value => denied.includes(value))) return null;
  return { v:1, ids, salt, digest:await derive(account.user_id, ids, values, salt) };
}

export async function verifyQuestions(account, answers) {
  const {v,ids,salt,digest} = account.recovery_questions;
  const values = pair(answers);
  if (!values || v !== 1) return false;
  return equalDigest(await derive(account.user_id, ids, values, salt), digest);
}

// A concurrent enrollment/edit must invalidate a reset that saw the previous state.
export function matchQuestions(query, previous) {
  return previous ? query.eq('recovery_questions->>salt', previous.salt) : query.is('recovery_questions', null);
}
