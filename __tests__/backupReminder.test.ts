import { backupDue, REMIND_AFTER_MS } from '@/features/backup/reminder';

const NOW = 1_800_000_000_000;

test('reminds once there is enough to lose and nothing was saved for 60 days', () => {
  expect(backupDue(29, null, null, NOW)).toBe(false);
  expect(backupDue(30, null, null, NOW)).toBe(true);
  expect(backupDue(30, NOW - REMIND_AFTER_MS + 1, null, NOW)).toBe(false);
  expect(backupDue(30, NOW - REMIND_AFTER_MS, null, NOW)).toBe(true);
});

test('closing the card puts it away for 60 days', () => {
  expect(backupDue(100, null, NOW - 1000, NOW)).toBe(false);
  expect(backupDue(100, null, NOW - REMIND_AFTER_MS, NOW)).toBe(true);
});
