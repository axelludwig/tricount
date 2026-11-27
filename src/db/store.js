import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

/**
 * Persistance simple basee sur un fichier JSON (zero dependance native).
 * La structure est volontairement cachee derriere ce module : on pourra
 * passer a SQLite plus tard sans toucher aux services.
 */

const DB_FILE = path.join(config.dataDir, 'tricount.json');

const emptyDb = () => ({ version: 1, groups: {} });

let db = emptyDb();
let writeChain = Promise.resolve();

function ensureDir() {
  if (!fs.existsSync(config.dataDir)) {
    fs.mkdirSync(config.dataDir, { recursive: true });
  }
}

export function load() {
  ensureDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) || emptyDb();
      if (!db.groups) db.groups = {};
    } catch (err) {
      throw new Error(`Base de donnees corrompue (${DB_FILE}): ${err.message}`);
    }
  } else {
    db = emptyDb();
  }
  return db;
}

/** Ecriture atomique (fichier temporaire + rename), serialisee pour eviter les courses. */
export function persist() {
  const snapshot = JSON.stringify(db, null, 2);
  writeChain = writeChain.then(async () => {
    ensureDir();
    const tmp = `${DB_FILE}.${process.pid}.tmp`;
    await fsp.writeFile(tmp, snapshot, 'utf8');
    await fsp.rename(tmp, DB_FILE);
  });
  return writeChain;
}

export function getDb() {
  return db;
}
