/** What is said under the tree while a deed plays (design «حركة شجرة الإيمان»). Pure: it names the text, the app translates it. */
import type { Prayer } from '@/features/prayer/types';
import { PRAYERS } from '@/features/prayer/types';

import { actsEnd, type ActKind, type planActs, type Queued } from './acts';
import { ACT, bump } from './motion';
import { juzOf } from './roots';

export type Caption = {
  /** The key under `tree.act`. */
  key: ActKind | 'khatma';
  prayer?: Prayer;
  sunnah?: string;
  juz?: number;
  /** Deeds that grew without their own motion. */
  more: number;
  /** Strength, 0–1. */
  a: number;
};

function captionOf(q: Queued, a: number, more: number): Caption {
  const id = q.el.id;
  const khatma = q.kind === 'fruit' && id.startsWith('fruit:khatma_');
  return {
    key: khatma ? 'khatma' : q.kind,
    prayer: PRAYERS.find((p) => id.endsWith(`:${p}`)),
    sunnah: /:(sunnah_[a-z_]+)$/.exec(id)?.[1],
    juz: q.kind === 'juz' ? (juzOf(id.replace('fruit:', '')) ?? undefined) : undefined,
    more,
    a,
  };
}

/**
 * The caption `ms` after the play began. Deeds speak one at a time; the azkar, which play with the first deed, speak
 * alone once the deeds are done, so two lines never fight.
 */
export function captionAt(plan: Pick<ReturnType<typeof planActs>, 'queue' | 'azkar' | 'more'>, ms: number): Caption | null {
  const { queue, azkar, more } = plan;
  const fade = (p: number) => bump(p, 0, 0.12, 0.9, 1);
  for (const q of queue) {
    const p = (ms - q.startMs) / ACT.MS;
    if (p >= 0 && p < 1) return captionOf(q, fade(p), q === queue[queue.length - 1] ? more : 0);
  }
  const from = queue.length ? actsEnd(queue) : 0;
  const each = queue.length ? ACT.AZKAR_CAPTION : ACT.MS + ACT.GAP;
  for (let i = 0; i < azkar.length; i++) {
    const p = (ms - from - i * each) / Math.min(each, ACT.MS);
    if (p >= 0 && p < 1) return captionOf(azkar[i], fade(p), 0);
  }
  return null;
}

/** When the motion and its captions are both over. */
export function playEnd(plan: Pick<ReturnType<typeof planActs>, 'queue' | 'azkar'>) {
  const { queue, azkar } = plan;
  const moving = actsEnd([...queue, ...azkar]);
  if (!queue.length) return moving ? moving + (azkar.length - 1) * ACT.GAP : 0;
  return Math.max(moving, actsEnd(queue) + azkar.length * ACT.AZKAR_CAPTION);
}
