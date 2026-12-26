/** The branch across the top of every prayer card (the same drawing as the Android card and the design page). */
import { useMemo } from 'react';

import { cardBranch } from '@/features/rewards/living/pictures';
import { ShapeArt } from '@/ui/components/art/ShapeArt';

const BOX: [number, number] = [366, 118];

/** `kind` 0 as usual, 1 warm (the way back), 2 with the lit leaf that unfurls when the prayer is answered. */
export function Branch({ kind = 0, height = 118, mirror = false, fit = 'slice' }: { kind?: 0 | 1 | 2; height?: number; mirror?: boolean; fit?: 'meet' | 'slice' }) {
  const shapes = useMemo(() => cardBranch(kind), [kind]);
  return <ShapeArt shapes={shapes} box={BOX} height={height} fit={fit} alignX={1} mirror={mirror} />;
}
