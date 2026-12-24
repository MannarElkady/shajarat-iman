/**
 * The adhan must not stop because the app was not opened: about twice a day the phone runs this,
 * which fetches the times and plans the cards and widgets exactly as opening the app does.
 *
 * Imported by the entry file, so the task exists even when the phone starts the app with no screen.
 * Everything heavy is loaded inside the task, so a normal start pays nothing for it.
 */
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

export const KEEP_PLANNING = 'keep-planning';

/** Minutes between runs; the phone decides the exact moment. */
const EVERY_MIN = 12 * 60;

/** One run. False when there are no times to plan with (no city yet, or never fetched and offline). */
export async function keepPlanning(): Promise<boolean> {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { migrate } = require('drizzle-orm/expo-sqlite/migrator') as typeof import('drizzle-orm/expo-sqlite/migrator');
  const { db } = require('@/db/client') as typeof import('@/db/client');
  const migrations = (require('@/db/migrations/migrations') as typeof import('@/db/migrations/migrations')).default;
  await migrate(db, migrations);
  const { loadStores } = require('@/state/boot') as typeof import('@/state/boot');
  const { usePrayerStore } = require('@/state/prayerStore') as typeof import('@/state/prayerStore');
  /* eslint-enable @typescript-eslint/no-require-imports */
  loadStores();
  await usePrayerStore.getState().refresh();
  return usePrayerStore.getState().days.length > 0;
}

TaskManager.defineTask(KEEP_PLANNING, async () => {
  try {
    return (await keepPlanning()) ? BackgroundTask.BackgroundTaskResult.Success : BackgroundTask.BackgroundTaskResult.Failed;
  } catch (e) {
    if (__DEV__) console.warn('background planning', e);
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

/** Ask the phone to run it. Safe to call on every start; a phone that forbids it is left alone. */
export async function registerKeepPlanning(): Promise<void> {
  try {
    await BackgroundTask.registerTaskAsync(KEEP_PLANNING, { minimumInterval: EVERY_MIN });
  } catch (e) {
    if (__DEV__) console.warn('background planning', e);
  }
}
