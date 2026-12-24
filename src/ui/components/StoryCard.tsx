import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { nextSession } from '@/features/story/journey';
import { partLabel, whenLabel } from '@/features/story/label';
import { localizeDigits } from '@/lib/digits';
import { useAppStore } from '@/state/appStore';
import { useStoryStore } from '@/state/storyStore';
import { TodayCard } from '@/ui/components/TodayCard';

/** The story card held by the roots on Today (D2-Today, D-States): one card, five states. */
export function StoryCard({ onMakeUp }: { onMakeUp: () => void }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { language, digits, weekend } = useAppStore();
  const tonight = useStoryStore((s) => s.tonight);
  if (!tonight || tonight.kind === 'finished') return null;

  const { unit, part } = tonight;
  const title = unit.title[language];
  const [from, to] = unit.parts[part - 1];
  const n = (x: number) => localizeDigits(x, digits);
  const toJourney = () => router.push('/journey');

  let head = title;
  let sub = t('tonight.waitingSub', {
    meta: partLabel(unit, part, language, digits),
  });
  let press = toJourney;

  if (tonight.kind === 'open') {
    head = tonight.read ? t('tonight.resume') : t('tonight.ready');
    sub = tonight.read ? `${title} · ${n(tonight.read)} / ${n(to - from + 1)}` : t('tonight.readNow', { title });
    press = () =>
      router.push({
        pathname: '/reader/[unitId]/[part]',
        params: { unitId: unit.id, part: String(part) },
      });
  } else if (tonight.kind === 'gated') {
    const first = tonight.missing[0];
    head = t('tonight.gatedTitle');
    sub = t(first.kind === 'makeUp' ? 'tonight.gateMakeUp' : 'tonight.gateAnswer', { prayer: t(`prayers.${first.prayer}`) });
    if (first.kind === 'makeUp') press = onMakeUp;
  } else if (tonight.kind === 'done') {
    head = t('tonight.doneTitle');
    sub = t('tonight.doneNext', {
      when: whenLabel(nextSession(tonight.track, tonight.day, weekend), language),
      title,
    });
    const offered = tonight.offered;
    if (offered)
      press = () =>
        router.push({
          pathname: '/story/[unitId]/[part]',
          params: { unitId: offered.unitId, part: String(offered.part) },
        });
  }

  return <TodayCard picture="book" title={head} sub={sub} hot={tonight.kind === 'open'} onPress={press} />;
}

