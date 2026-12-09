import { getScheme } from '@/ui/theme';
/** The name of a baked tree picture: a hash of what the tree shows. Pure. */
import type { TreeInput } from './history';
import { hashId } from './rng';

/** Bump when the drawing changes, so pictures baked by an older drawing are not reused. */
const TREE_ART = 11;

export const bakeKey = (input: TreeInput, mirror: boolean) => hashId(`${TREE_ART}${getScheme()}${mirror ? 'm' : 'n'}${JSON.stringify(input)}`).toString(36);
