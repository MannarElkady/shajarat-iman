import art from '../modules/prayer-overlay/android/src/main/assets/art.json';
import { cardBranch, dayMark, dayWood, mark } from '../src/features/rewards/living/pictures';

/** Android paints the drawings from a file written by `tools/art-export/build.mjs`: it must be written again when they change. */
describe('the drawings Android paints', () => {
  const file = art as unknown as Record<string, { night: unknown }>;
  const same = (name: string, shapes: unknown) => expect(file[name].night).toEqual(JSON.parse(JSON.stringify(shapes)));

  it('are those of pictures.ts', () => {
    for (const kind of [0, 1, 2]) same(`card${kind}`, cardBranch(kind));
    for (const kind of ['wilted', 'bud', 'back', 'new', 'sunnah'] as const) same(`mark_${kind}`, mark(kind));
    same('dayWood', dayWood());
    same('day_qada_2_r', dayMark(2, 'qada', true));
    same('day_on_0_l', dayMark(0, 'on', false));
  });
});
