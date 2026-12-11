// Seed the demo data file from the command line.
import fs from 'node:fs';
import { DATA_FILE } from './db.js';
import { buildSeed } from './seed.js';

try {
  fs.mkdirSync(DATA_FILE.replace(/\/data\.json$/, ''), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(buildSeed(), null, 2));
  console.log('✅ Seeded demo data -> ' + DATA_FILE);
} catch (err) {
  console.error('Seed failed:', err.message);
  process.exit(1);
}
