/** A saved prayer dua shares the saved-hadith list (the backup already carries it), marked so the two never collide. */
export const DUA_PREFIX = 'dua:';
export const duaKey = (id: string) => `${DUA_PREFIX}${id}`;
export const duaIdOf = (key: string) => (key.startsWith(DUA_PREFIX) ? key.slice(DUA_PREFIX.length) : null);
