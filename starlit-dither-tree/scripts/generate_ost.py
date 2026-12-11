import math
import os
import wave
import numpy as np

SAMPLE_RATE = 44100
DURATION = 90.0
NUM_SAMPLES = int(SAMPLE_RATE * DURATION)


def midi_to_hz(midi_note: float) -> float:
    return 440.0 * (2.0 ** ((midi_note - 69.0) / 12.0))


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / max(1e-6, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def add_note(
    buf_l: np.ndarray,
    buf_r: np.ndarray,
    start_s: float,
    dur_s: float,
    freq: float,
    amp: float,
    pan: float = 0.0,
    instrument: str = "piano",
) -> None:
    i0 = int(start_s * SAMPLE_RATE)
    n = int(dur_s * SAMPLE_RATE)
    if i0 >= NUM_SAMPLES or n <= 0:
        return
    i1 = min(NUM_SAMPLES, i0 + n)
    actual_n = i1 - i0
    t = np.arange(actual_n, dtype=np.float64) / SAMPLE_RATE

    if instrument == "piano":
        # Warm felt piano tone: soft fundamental + gentle 2nd/3rd harmonics + natural exponential decay
        env = (1.0 - np.exp(-t * 140.0)) * np.exp(-t * (1.85 / max(0.6, dur_s * 0.45)))
        sig = (
            1.00 * np.sin(2.0 * np.pi * freq * t)
            + 0.32 * np.sin(2.0 * np.pi * freq * 2.0 * t) * np.exp(-t * 2.2)
            + 0.11 * np.sin(2.0 * np.pi * freq * 3.0 * t) * np.exp(-t * 4.5)
            + 0.04 * np.sin(2.0 * np.pi * freq * 4.0 * t) * np.exp(-t * 7.0)
        ) * env
    elif instrument == "celesta":
        # Shimmering nocturnal starlight celesta/harp chime
        env = (1.0 - np.exp(-t * 220.0)) * np.exp(-t * 2.1)
        sig = (
            1.00 * np.sin(2.0 * np.pi * freq * t)
            + 0.24 * np.sin(2.0 * np.pi * freq * 2.002 * t) * np.exp(-t * 3.0)
            + 0.09 * np.sin(2.0 * np.pi * freq * 3.98 * t) * np.exp(-t * 6.0)
        ) * env
    elif instrument == "string":
        # Lush slow-attack bowed ensemble string pad with gentle vibrato & detune
        att = min(1.2, dur_s * 0.28)
        rel = min(1.5, dur_s * 0.32)
        env = smoothstep(0.0, att, t) * (1.0 - smoothstep(dur_s - rel, dur_s, t))
        vib = 0.0032 * np.sin(2.0 * np.pi * 4.6 * t)
        p1 = 2.0 * np.pi * freq * (1.0 - 0.0025 + vib) * t
        p2 = 2.0 * np.pi * freq * (1.0 + 0.0025 - vib) * t
        sig = (
            0.55 * np.sin(p1)
            + 0.55 * np.sin(p2)
            + 0.22 * np.sin(2.0 * p1)
            + 0.18 * np.sin(2.0 * p2)
            + 0.09 * np.sin(3.0 * p1)
        ) * env
    elif instrument == "brass":
        # Warm cinematic French horn / low brass swell for dragon climax
        att = min(0.9, dur_s * 0.25)
        rel = min(1.1, dur_s * 0.28)
        env = smoothstep(0.0, att, t) * (1.0 - smoothstep(dur_s - rel, dur_s, t))
        p = 2.0 * np.pi * freq * t
        sig = (
            0.90 * np.sin(p)
            + 0.52 * np.sin(2.0 * p)
            + 0.28 * np.sin(3.0 * p)
            + 0.14 * np.sin(4.0 * p)
            + 0.06 * np.sin(5.0 * p)
        ) * env * 0.65
    else:
        # Deep resonant cinematic taiko / timpani hit
        env = (1.0 - np.exp(-t * 180.0)) * np.exp(-t * 2.4)
        pitch_drop = freq * (1.0 + 0.35 * np.exp(-t * 18.0))
        phase = 2.0 * np.pi * np.cumsum(pitch_drop) / SAMPLE_RATE
        sig = (np.sin(phase) + 0.25 * np.sin(phase * 1.52)) * env

    g_l = amp * math.sqrt(max(0.0, 0.5 * (1.0 - pan)))
    g_r = amp * math.sqrt(max(0.0, 0.5 * (1.0 + pan)))
    buf_l[i0:i1] += sig * g_l
    buf_r[i0:i1] += sig * g_r


def apply_stereo_reverb(sig_l: np.ndarray, sig_r: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    # Multi-tap lush hall reverb using clean feedback-free Schroeder delay taps
    out_l = sig_l.copy()
    out_r = sig_r.copy()
    taps = [
        (0.043, 0.26, 0.14),
        (0.079, 0.14, 0.24),
        (0.131, 0.20, 0.12),
        (0.197, 0.11, 0.19),
        (0.283, 0.15, 0.10),
        (0.389, 0.09, 0.14),
        (0.541, 0.10, 0.08),
        (0.733, 0.06, 0.09),
    ]
    for delay_s, gl, gr in taps:
        d = int(delay_s * SAMPLE_RATE)
        if d < NUM_SAMPLES:
            out_l[d:] += sig_l[:-d] * gl + sig_r[:-d] * (gr * 0.5)
            out_r[d:] += sig_r[:-d] * gr + sig_l[:-d] * (gl * 0.5)
    return out_l, out_r


def generate_ost(output_path: str) -> None:
    print("Composing 90-second Starlit Dither Tree cinematic OST...")
    buf_l = np.zeros(NUM_SAMPLES, dtype=np.float64)
    buf_r = np.zeros(NUM_SAMPLES, dtype=np.float64)

    # Chord progression in D Dorian / D Minor (deep, poetic, mythic nocturnal atmosphere)
    # Each bar = 4.0 seconds (60 BPM half-time, 22.5 bars = 90s)
    # [bass, chord_notes, climax_level]
    bars = [
        # Act I (0-16s): Serene solo felt piano & warm cello drone
        (38, [50, 57, 62, 65], 0.15),  # Dm9
        (34, [46, 53, 60, 62], 0.20),  # Bbmaj7
        (36, [48, 55, 62, 64], 0.25),  # Csus2/add9
        (38, [50, 57, 60, 65], 0.30),  # Dm7
        # Act II (16-28s): Archipelago wonder — strings & celesta enter
        (33, [45, 52, 60, 64], 0.40),  # Am7
        (34, [46, 53, 57, 62], 0.45),  # Bbmaj7
        (36, [48, 55, 60, 67], 0.55),  # Cadd9
        # Act III (28-44s): First Dragon Summit Ascent, Roar & Monster Breach (32.7-39.5s!)
        (38, [50, 57, 62, 69], 0.72),  # Dm (28-32s: rising tension)
        (34, [46, 53, 62, 69], 0.92),  # Bb5/maj7 (32-36s: DRAGON ROAR 1!)
        (36, [48, 55, 64, 67], 0.88),  # C (36-40s: MONSTER BREACH 1!)
        (38, [50, 57, 62, 65], 0.62),  # Dm (40-44s: takeoff)
        # Act IV (44-58s): Soaring alongside the Dragon — adventurous sweeping strings
        (41, [53, 60, 64, 69], 0.68),  # Fmaj7 (44-48s)
        (36, [48, 55, 62, 67], 0.70),  # Csus2 (48-52s)
        (34, [46, 53, 60, 65], 0.65),  # Bbmaj7 (52-56s)
        # Act V (56-72s): Blood-Red 3D Moon & Towering 5x Mountain — mysterious, awe-inspiring
        (33, [45, 52, 57, 64], 0.52),  # Am (56-60s)
        (34, [46, 53, 60, 65], 0.58),  # Bbmaj7 (60-64s: Blood Moon close-up)
        (31, [43, 50, 58, 62], 0.66),  # Gm7 (64-68s: Mountain crags)
        (33, [45, 52, 57, 61], 0.78),  # A7sus/A (68-72s: dramatic dominant build!)
        # Act VI (72-84s): GRAND CLIMAX — Dragon Roars at Moon + Colossal Lake Monster! (75.7-82.5s!)
        (38, [50, 57, 62, 69], 0.96),  # Dm (72-76s: ascent -> roar begins)
        (34, [46, 53, 62, 70], 1.00),  # Bb (76-80s: PEAK CLIMAX!)
        (36, [48, 55, 64, 72], 0.92),  # C (80-84s: monster plunge & triumph)
        # Act VII (84-90s): Serene Resolution & Fade-out
        (38, [50, 57, 62, 65], 0.35),  # Dm9 (84-88s)
    ]

    # Haunting lyrical top melody motifs (time_s, midi_note, duration_s, vel)
    melody = [
        # Act I gentle piano motif
        (2.0, 74, 2.2, 0.14), (4.0, 72, 1.8, 0.13), (6.0, 69, 2.4, 0.14),
        (9.5, 67, 1.8, 0.12), (11.0, 69, 2.2, 0.14), (13.0, 74, 2.8, 0.15),
        # Act II shimmering archipelago melody
        (16.5, 76, 2.0, 0.15), (18.5, 74, 1.8, 0.14), (20.5, 72, 2.2, 0.15),
        (22.5, 69, 2.0, 0.14), (24.5, 72, 2.0, 0.16), (26.5, 76, 2.4, 0.17),
        # Act III heroic dragon & monster theme
        (29.0, 77, 2.5, 0.19), (31.5, 79, 2.2, 0.21),
        (33.5, 81, 3.2, 0.23), (36.5, 79, 2.0, 0.20), (38.5, 77, 2.4, 0.19),
        (41.0, 74, 3.0, 0.18),
        # Act IV aerial flight soaring motif
        (45.0, 76, 1.8, 0.16), (46.8, 77, 1.6, 0.17), (48.5, 79, 2.4, 0.18),
        (51.0, 76, 2.0, 0.16), (53.0, 74, 2.6, 0.16),
        # Act V blood moon & mountain mystery
        (58.0, 76, 3.0, 0.15), (61.5, 77, 3.2, 0.16), (65.0, 74, 2.8, 0.16),
        (68.5, 73, 3.2, 0.18),
        # Act VI GRAND CLIMAX soaring anthem!
        (72.5, 74, 2.5, 0.21), (75.0, 77, 2.2, 0.23), (77.0, 81, 3.5, 0.25),
        (80.5, 79, 2.2, 0.22), (82.5, 76, 2.4, 0.20),
        # Act VII peaceful final echo
        (84.5, 74, 4.5, 0.15), (86.5, 69, 3.5, 0.11),
    ]

    for bar_idx, (bass_midi, chord, intensity) in enumerate(bars):
        t0 = bar_idx * 4.0

        # Deep cello/sub-bass drone
        add_note(buf_l, buf_r, t0, 4.3, midi_to_hz(bass_midi), 0.14 + intensity * 0.12, pan=-0.12, instrument="string")
        add_note(buf_l, buf_r, t0, 4.3, midi_to_hz(bass_midi + 12), 0.08 + intensity * 0.08, pan=0.12, instrument="string")

        # Lush ensemble string pads
        for idx, n in enumerate(chord):
            pan = -0.35 + (idx / max(1, len(chord) - 1)) * 0.7
            add_note(
                buf_l, buf_r, t0, 4.4, midi_to_hz(n),
                (0.045 + intensity * 0.055),
                pan=pan, instrument="string",
            )

        # Flowing felt-piano 8th-note arpeggio pattern
        arp_seq = [chord[0], chord[1], chord[2], chord[3], chord[2], chord[1], chord[3] + 12 if intensity > 0.5 else chord[2], chord[1]]
        for step_i, n in enumerate(arp_seq):
            ts = t0 + step_i * 0.5
            if ts >= 87.5:
                break
            pan = -0.25 + (step_i % 4) * 0.16
            add_note(buf_l, buf_r, ts, 2.1, midi_to_hz(n), 0.075 + intensity * 0.03, pan=pan, instrument="piano")

        # Shimmering starlight celesta chimes on bars with magic / sky views
        if intensity >= 0.35 and t0 < 84.0:
            add_note(buf_l, buf_r, t0 + 0.25, 2.4, midi_to_hz(chord[-1] + 12), 0.045, pan=0.45, instrument="celesta")
            add_note(buf_l, buf_r, t0 + 2.25, 2.4, midi_to_hz(chord[-2] + 12), 0.04, pan=-0.45, instrument="celesta")

        # Epic low French horn brass + resonant taiko drums during dragon climbs & climaxes!
        if intensity >= 0.72:
            add_note(buf_l, buf_r, t0, 4.1, midi_to_hz(bass_midi + 12), 0.11 * intensity, pan=-0.25, instrument="brass")
            add_note(buf_l, buf_r, t0, 4.1, midi_to_hz(bass_midi + 19), 0.09 * intensity, pan=0.25, instrument="brass")
            # Deep cinematic taiko pulse
            add_note(buf_l, buf_r, t0, 1.4, 58.0, 0.22 * intensity, pan=0.0, instrument="taiko")
            add_note(buf_l, buf_r, t0 + 2.0, 1.2, 54.0, 0.16 * intensity, pan=0.1, instrument="taiko")
            if intensity >= 0.9:
                add_note(buf_l, buf_r, t0 + 3.0, 1.0, 62.0, 0.15 * intensity, pan=-0.1, instrument="taiko")

    # Add lyrical top melody (felt piano + gentle high celesta doubling during climaxes)
    for t_note, m_note, dur, vel in melody:
        add_note(buf_l, buf_r, t_note, dur, midi_to_hz(m_note), vel, pan=0.08, instrument="piano")
        if vel >= 0.18:
            add_note(buf_l, buf_r, t_note, dur * 1.1, midi_to_hz(m_note), vel * 0.55, pan=-0.12, instrument="string")
        if vel >= 0.21:
            add_note(buf_l, buf_r, t_note, dur, midi_to_hz(m_note + 12), vel * 0.22, pan=0.3, instrument="celesta")

    # Subtle nocturnal wind & lake atmosphere + low cinematic rumble during the two dragon/monster climaxes
    rng = np.random.default_rng(42)
    white = rng.standard_normal(NUM_SAMPLES)
    # Smooth 1-pole low-pass noise for soft nocturnal breeze & water swell
    breeze = np.zeros(NUM_SAMPLES, dtype=np.float64)
    y = 0.0
    for i in range(NUM_SAMPLES):
        y = y * 0.992 + white[i] * 0.008
        breeze[i] = y
    t_all = np.arange(NUM_SAMPLES, dtype=np.float64) / SAMPLE_RATE
    breeze_env = 0.035 + 0.015 * np.sin(2.0 * np.pi * t_all * 0.09)
    # Climax roar & water-breach swells at 33-40s and 75.5-83s
    roar1 = smoothstep(32.5, 34.0, t_all) * (1.0 - smoothstep(38.5, 40.5, t_all))
    roar2 = smoothstep(75.5, 77.0, t_all) * (1.0 - smoothstep(81.5, 83.8, t_all))
    roar_swell = np.clip(roar1 + roar2, 0.0, 1.0)
    sub_rumble = np.sin(2.0 * np.pi * 46.0 * t_all) * roar_swell * 0.14

    buf_l += breeze * (breeze_env + roar_swell * 0.12) + sub_rumble
    buf_r += np.roll(breeze, 700) * (breeze_env + roar_swell * 0.12) + sub_rumble

    # Lush concert-hall stereo reverb
    buf_l, buf_r = apply_stereo_reverb(buf_l, buf_r)

    # Gentle fade-in (1.5s) and fade-out (3.5s)
    fade_in = smoothstep(0.0, 1.5, t_all)
    fade_out = 1.0 - smoothstep(86.5, 90.0, t_all)
    master_env = fade_in * fade_out
    buf_l *= master_env
    buf_r *= master_env

    # Soft analog-style tanh limiter & normalization to -1.5 dBFS
    peak = max(1e-6, float(max(np.max(np.abs(buf_l)), np.max(np.abs(buf_r)))))
    buf_l = np.tanh((buf_l / peak) * 1.15) * 0.86
    buf_r = np.tanh((buf_r / peak) * 1.15) * 0.86

    stereo = np.empty(NUM_SAMPLES * 2, dtype=np.int16)
    stereo[0::2] = np.clip(buf_l * 32767.0, -32768, 32767).astype(np.int16)
    stereo[1::2] = np.clip(buf_r * 32767.0, -32768, 32767).astype(np.int16)

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with wave.open(output_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(stereo.tobytes())

    print(f"Saved 90s cinematic OST to {output_path}")


if __name__ == "__main__":
    generate_ost("/home/soel/Desktop/Projects/madewith-threeJS/starlit-dither-tree/video-out/ost.wav")
