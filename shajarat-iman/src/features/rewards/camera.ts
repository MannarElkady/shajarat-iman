/**
 * The camera (D86): close while the tree is small, pulling back as it grows. `s` is the tree's growth
 * size (0.30 → 1.00); the displayed size goes 0.72 → 1.00, so the zoom is 2.4× on day 1 and 1× when full.
 * It is part of the baked picture, so it costs nothing while Today is open. Pure.
 */
export const CAMERA_K = 0.4;

export const displayScale = (s: number) => 1 - CAMERA_K * (1 - s);
export const zoomOf = (s: number) => displayScale(s) / s;
