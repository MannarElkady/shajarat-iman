import { Stack } from 'expo-router';

import { getOnbStep, type OnbRoute } from '@/features/onboarding/steps';
import { colors } from '@/ui/theme';

const ROUTES: OnbRoute[] = ['language', 'gender', 'intro', 'location', 'plan', 'reminders'];

/**
 * Onboarding resumes at the saved step (choosing Arabic reloads the app for RTL).
 * A stack starts at its first declared screen, so the saved step is declared first.
 */
export default function OnboardingLayout() {
  const step = getOnbStep();
  const order = [step, ...ROUTES.filter((r) => r !== step)];
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.groundTop },
        animation: 'fade',
      }}
    >
      {order.map((name) => (
        <Stack.Screen key={name} name={name} />
      ))}
    </Stack>
  );
}
