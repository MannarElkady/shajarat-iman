/** The place you pray from: a pin that grows out of the ground, with the first shoot in its window. */
import { placePin } from '@/features/rewards/living/pictures';
import { ShapeArt } from '@/ui/components/art/ShapeArt';

const PIN = placePin();
const BOX: [number, number] = [342, 250];

export function LocationArt({ width = 342 }: { width?: number }) {
  return <ShapeArt shapes={PIN} box={BOX} width={width} height={(width * 250) / 342} />;
}
