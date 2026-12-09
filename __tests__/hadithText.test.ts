import { splitNarrator, splitWord, titleInText } from '@/features/hadith/text';

const X1 =
  'عَنْ أَبِي هُرَيْرَةَ رضي الله عنه قال: سمعت النبي صلى الله عليه وسلم يقول: «مَنْ حَجَّ لِلَّهِ فَلَمْ يَرْفُثْ وَلَمْ يَفْسُقْ رَجَعَ كَيَوْمِ وَلَدَتْهُ أُمُّهُ».';

describe('hadith text helpers (D143)', () => {
  it('splits the narrator from the Prophet’s words at the opening quote', () => {
    const r = splitNarrator(X1);
    expect(r.narrator.startsWith('عَنْ أَبِي هُرَيْرَةَ')).toBe(true);
    expect(r.matn.startsWith('«مَنْ حَجَّ')).toBe(true);
  });
  it('falls back to the first colon, or to no narrator', () => {
    expect(splitNarrator('عن عائشة قالت: كان النبي يصلي').narrator).toBe('عن عائشة قالت:');
    expect(splitNarrator('كان النبي يصلي ويصوم ويقوم من الليل ويكثر الذكر').narrator).toBe('');
  });
  it('finds the title inside the text ignoring vowel marks, and returns the original slice', () => {
    const { matn } = splitNarrator(X1);
    const r = titleInText('من حج لله فلم يرفث ولم يفسق', matn);
    expect(r && r.kind === 'part' ? r.match : '').toContain('مَنْ حَجَّ');
    expect(r && r.kind === 'part' ? r.after : '').toContain('رَجَعَ');
  });
  it('returns whole when the title is the text and null when it is not in it', () => {
    expect(titleInText('من حج لله فلم يرفث ولم يفسق رجع كيوم ولدته أمه', 'مَنْ حَجَّ لِلَّهِ فَلَمْ يَرْفُثْ وَلَمْ يَفْسُقْ رَجَعَ كَيَوْمِ وَلَدَتْهُ أُمُّهُ')).toEqual({ kind: 'whole' });
    expect(titleInText('قصة موسى مع الخضر عليهما السلام', 'قال رسول الله شيئا آخر تماما هنا في الكلام')).toBeNull();
  });
  it('splits a word line into two columns and drops junk', () => {
    expect(splitWord('كيوم ولدته أمه: أي رجع بغير ذنوب.')).toEqual({ word: 'كيوم ولدته أمه', meaning: 'أي رجع بغير ذنوب.' });
    expect(splitWord('....')).toBeNull();
  });
});
