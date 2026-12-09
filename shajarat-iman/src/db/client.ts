import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';

import * as schema from './schema';

/** One local database for everything. No network, no backend (00-vision). */
export const sqlite = openDatabaseSync('shajarat-iman.db', { enableChangeListener: true });

export const db = drizzle(sqlite, { schema });
