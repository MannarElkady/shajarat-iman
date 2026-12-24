/** A restore is one step: a failure part way rolls back, and no unsaved setting stays in the read cache. */
import { restoreBackup } from '@/features/backup/backupRepo';
import { buildBackup, TABLES, type TableName } from '@/features/backup/backup';
import { forgetSettings, setSetting } from '@/db/settingsRepo';

let inTransaction = false;
const writtenInside: boolean[] = [];

jest.mock('@/db/client', () => ({
  db: { delete: () => ({ run: () => {} }), insert: () => ({ values: () => ({ run: () => {} }) }) },
  sqlite: {
    withTransactionSync: (fn: () => void) => {
      inTransaction = true;
      try {
        fn();
      } finally {
        inTransaction = false;
      }
    },
    getAllSync: () => [],
  },
}));
jest.mock('@/db/settingsRepo', () => ({ setSetting: jest.fn(), forgetSettings: jest.fn() }));

const file = buildBackup(Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Record<TableName, never[]>, [{ key: 'language', value: '"ar"' }], 0);

test('settings are written inside the transaction', () => {
  jest.mocked(setSetting).mockImplementation(() => void writtenInside.push(inTransaction));
  restoreBackup(file);
  expect(writtenInside.length).toBeGreaterThan(0);
  expect(writtenInside.every(Boolean)).toBe(true);
  expect(forgetSettings).not.toHaveBeenCalled();
});

test('a failed write throws and clears the settings cache', () => {
  jest.mocked(setSetting).mockImplementation(() => {
    throw new Error('disk full');
  });
  expect(() => restoreBackup(file)).toThrow('disk full');
  expect(forgetSettings).toHaveBeenCalled();
});
