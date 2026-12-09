import { Redirect, type Href } from 'expo-router';

/** The duas live in «الحديث والأدعية» (design §٤٣); an old link lands there. */
export default function DuaIndex() {
  return <Redirect href={'/hadith' as Href} />;
}
