"""Synthesize the reminder chime (~3 s) and the soft tone used by the prayer cards (F12, D59).

Self-made, so they carry no license obligations (CC0). Run once; outputs are committed:
    python tools/make-chimes.py
"""
import math
import os
import struct
import wave

RATE = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', 'modules', 'prayer-overlay', 'android', 'src', 'main', 'res', 'raw')


def bell(notes, seconds, decay=2.2, volume=0.32):
    """A soft bell: each note is (start_s, freq_hz); partials at 1×, 2.76× and 5.4× with exponential decay."""
    n = int(RATE * seconds)
    buf = [0.0] * n
    for start, f in notes:
        s0 = int(start * RATE)
        for i in range(s0, n):
            t = (i - s0) / RATE
            env = math.exp(-decay * t) * min(1.0, t / 0.008)  # 8 ms attack, no click
            buf[i] += env * (
                math.sin(2 * math.pi * f * t)
                + 0.35 * math.sin(2 * math.pi * f * 2.76 * t) * math.exp(-3 * t)
                + 0.12 * math.sin(2 * math.pi * f * 5.4 * t) * math.exp(-6 * t)
            )
    peak = max(abs(x) for x in buf) or 1
    fade = int(0.25 * RATE)  # gentle fade-out at the very end
    for i in range(n - fade, n):
        buf[i] *= (n - i) / fade
    return [x / peak * volume for x in buf]


def write(name, samples):
    os.makedirs(OUT, exist_ok=True)
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, s)) * 32767)) for s in samples))
    print('wrote', name)


# Reminder chime: two warm notes (A4 → E5), ~3 s.
write('reminder.wav', bell([(0.0, 440.0), (0.35, 659.25)], 3.0, decay=1.8))
# Soft tone: three rising notes (D5, F#5, A5), ~2.5 s.
write('tone.wav', bell([(0.0, 587.33), (0.22, 739.99), (0.44, 880.0)], 2.5, decay=2.4, volume=0.28))
