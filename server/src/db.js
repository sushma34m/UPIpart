import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSeed } from './seed.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.join(here, '..');
export const DATA_FILE = path.resolve(
  process.env.DATA_DIR || path.join(serverRoot, 'data'),
  'data.json',
);

let state = null;
let saveTimer = null;

function normalize(raw) {
  return {
    users: Array.isArray(raw.users) ? raw.users : [],
    transactions: Array.isArray(raw.transactions) ? raw.transactions : [],
    requests: Array.isArray(raw.requests) ? raw.requests : [],
    notifications: Array.isArray(raw.notifications) ? raw.notifications : [],
    webhooks: Array.isArray(raw.webhooks) ? raw.webhooks : [],
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

export function initStore() {
  if (state) return state;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (raw && Array.isArray(raw.users) && raw.users.length > 0) {
        state = normalize(raw);
        return state;
      }
    }
  } catch (err) {
    console.warn('[db] data.json could not be read, a fresh seed is used:', err.message);
  }
  state = buildSeed();
  saveNow();
  return state;
}

export function db() {
  return state || initStore();
}

export function saveNow() {
  if (!state) return;
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    const tmp = DATA_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
    fs.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.warn('[db] save failed:', err.message);
  }
}

export function persist() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveNow();
  }, 200);
}

export function resetStore() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  state = buildSeed();
  saveNow();
  return state;
}
