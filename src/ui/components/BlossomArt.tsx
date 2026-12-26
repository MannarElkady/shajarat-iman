import { useEffect, useMemo, useState } from 'react';
import { Animated } from 'react-native';

import { storyBranch } from '@/features/rewards/living/pictures';
import { ShapeArt } from '@/ui/components/art/ShapeArt';

const BOX: [number, number] = [340, 150];

/**
 * The closing branch of the story view (D-Story, D-StoryPart): one big blossom for a one-part
 * story, or one blossom per finished part on the same branch, with a bud while parts remain.
 */
export function BlossomArt({ blooms, bud }: { blooms: number; bud: boolean }) {
  const [grow] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(grow, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, [grow]);
  const shapes = useMemo(() => storyBranch(blooms, bud), [blooms, bud]);
  return (
    <Animated.View style={{ opacity: grow, transform: [{ scale: grow.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}>
      <ShapeArt shapes={shapes} box={BOX} width={320} height={150} />
    </Animated.View>
  );
}
