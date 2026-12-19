import { SETUP_STEPS, stepIndex } from '../src/features/onboarding/steps';
import { getGender, setGender, showsExcused } from '../src/features/profile/gender';

const mockStore = new Map<string, unknown>();
jest.mock('@/db/settingsRepo', () => ({
  getSetting: (k: string, d: unknown) => (mockStore.has(k) ? mockStore.get(k) : d),
  setSetting: (k: string, v: unknown) => mockStore.set(k, v),
}));

describe('who uses the app (D169)', () => {
  it('only women see «أيام العذر»; never asked or skipped counts as not a woman', () => {
    expect(showsExcused('female')).toBe(true);
    expect(showsExcused('male')).toBe(false);
    expect(showsExcused(null)).toBe(false);
    expect(showsExcused(undefined)).toBe(false);
  });

  it('is unset until chosen, and is saved', () => {
    expect(getGender()).toBeNull();
    setGender('female');
    expect(getGender()).toBe('female');
    setGender(null);
    expect(getGender()).toBeNull();
  });

  it('onboarding asks right after the language: 5 setup steps', () => {
    expect([...SETUP_STEPS]).toEqual(['language', 'gender', 'location', 'plan', 'reminders']);
    expect(stepIndex('gender')).toBe(1);
  });
});
