/** Reading is counted only while moving forward (F11 §4). `move` takes the ayah at the top. Pure. */
export function createScrollTracker(slack = 0) {
  let y = 0;
  let backward = false;
  return {
    move(next: number) {
      if (next < y - slack) {
        backward = true;
        y = next;
      } else if (next > y + slack) {
        backward = false;
        y = next;
      }
    },
    isBackward: () => backward,
  };
}
