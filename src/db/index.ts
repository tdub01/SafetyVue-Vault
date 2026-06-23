import { Database } from './interface.js';
import { JsonFileDatabase } from './json.js';
import { PostgresDatabase } from './postgres.js';
import dotenv from 'dotenv';

dotenv.config();

let db: Database;

const dbUrl = process.env.DATABASE_URL;

if (dbUrl && dbUrl.startsWith('postgres')) {
  db = new PostgresDatabase(dbUrl);
} else {
  // Local development fallback using JSON database
  db = new JsonFileDatabase();
}

export { db };
export * from './interface.js';
export * from './memory.js';
export * from './json.js';
export * from './postgres.js';
