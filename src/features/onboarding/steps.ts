import { getSetting, setSetting } from '@/db/settingsRepo';

/** The setup steps shown in the dots and «الخطوة n من m». The intro slides are not counted. */
export const SETUP_STEPS = ['language', 'gender', 'location', 'plan', 'reminders'] as const;
export type OnbRoute = 'language' | 'gender' | 'intro' | 'location' | 'plan' | 'reminders';

/** Where onboarding resumes (e.g. after the RTL reload that follows choosing Arabic). */
export const getOnbStep = () => getSetting<OnbRoute>('onbStep', 'language');
export const setOnbStep = (step: OnbRoute) => setSetting('onbStep', step);

export const stepIndex = (step: (typeof SETUP_STEPS)[number]) => SETUP_STEPS.indexOf(step);
