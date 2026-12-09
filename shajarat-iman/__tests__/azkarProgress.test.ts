import { addLog, allDone, beadsOf, bump, completeAll, doneCount, freshProgress, isDone, logKey, MAX_LOG, resetItem, todaysProgress } from '@/features/azkar/progress';
import { azkarDays } from '@/features/rewards/history';
import { EVENING, MORNING } from '@/features/azkar/text';

const three = { id: 'bismillah', repeat: 3 };
const one = { id: 'kursi', repeat: 1 };

describe('counting the azkar (design §٣٨ A)', () => {
  it('a tap adds one and stops at the repeat', () => {
    let c = {};
    for (let i = 0; i < 5; i++) c = bump(c, three);
    expect(c).toEqual({ bismillah: 3 });
    expect(isDone(c, three)).toBe(true);
    expect(bump(c, three)).toBe(c);
  });

  it('a long press starts the item again', () => {
    expect(resetItem({ a: 2, b: 1 }, 'a')).toEqual({ b: 1 });
    expect(resetItem({ b: 1 }, 'zzz')).toEqual({ b: 1 });
  });

  it('counts the finished items and knows when the list is done', () => {
    const items = [one, three];
    expect(doneCount({ kursi: 1 }, items)).toBe(1);
    expect(allDone({ kursi: 1, bismillah: 2 }, items)).toBe(false);
    expect(allDone({ kursi: 1, bismillah: 3 }, items)).toBe(true);
    expect(allDone({}, [])).toBe(false);
  });

  it('«قرأتها كلها» completes every item at once', () => {
    expect(completeAll([one, three, { id: 'tasbih100', repeat: 100 }])).toEqual({ kursi: 1, bismillah: 3, tasbih100: 100 });
    expect(allDone(completeAll(MORNING), MORNING)).toBe(true);
    expect(allDone(completeAll(EVENING), EVENING)).toBe(true);
  });

  it('the real lists: items repeated more than once are the three-fold ones and the hundred', () => {
    const many = [...MORNING, ...EVENING].filter((i) => i.repeat > 1).map((i) => i.id);
    expect(new Set(many)).toEqual(new Set(['muawwidhat', 'bismillah', 'tasbih100']));
  });

  it('a new day starts at zero; the same day keeps its counts', () => {
    const stored = { date: '2026-12-07', morning: { kursi: 1 }, evening: {} };
    expect(todaysProgress(stored, '2026-12-07').morning).toEqual({ kursi: 1 });
    expect(todaysProgress(stored, '2026-12-08')).toEqual(freshProgress('2026-12-08'));
    expect(todaysProgress(null, '2026-12-08')).toEqual(freshProgress('2026-12-08'));
  });

  it('beads: at most 11 on the thread; the hundred turns the same 11 round', () => {
    expect(beadsOf(0, 1)).toEqual({ beads: 1, done: 0 });
    expect(beadsOf(2, 3)).toEqual({ beads: 3, done: 2 });
    expect(beadsOf(43, 100)).toEqual({ beads: 11, done: 5 });
    expect(beadsOf(100, 100)).toEqual({ beads: 11, done: 11 });
    expect(beadsOf(500, 100).done).toBe(11);
    expect(beadsOf(-3, 3).done).toBe(0);
  });

  it('the log keeps each finished list once, and only the recent ones', () => {
    let log: string[] = [];
    log = addLog(log, '2026-12-08', 'morning');
    log = addLog(log, '2026-12-08', 'morning');
    log = addLog(log, '2026-12-08', 'evening');
    expect(log).toEqual([logKey('2026-12-08', 'morning'), logKey('2026-12-08', 'evening')]);
    const long = Array.from({ length: MAX_LOG + 20 }, (_, i) => `2020-01-01|x${i}`);
    expect(addLog(long, '2026-12-08', 'morning')).toHaveLength(MAX_LOG);
  });

  it('the tree reads morning and evening days from the log', () => {
    const log = ['2026-12-06|morning', '2026-12-07|evening', '2026-12-07|morning', '2026-12-06|morning'];
    expect(azkarDays(log, 'morning')).toEqual(['2026-12-06', '2026-12-07']);
    expect(azkarDays(log, 'evening')).toEqual(['2026-12-07']);
  });
});
