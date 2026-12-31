"""Local direction for local reads, before make. Python 3.12, praat-parselmouth 0.4.7."""
import json
import sys
from pathlib import Path

import numpy as np
import parselmouth as pm
from parselmouth.praat import call, run


# Median Hz, duration factor, internal pause cap (ms), target active RMS (dBFS).
# Short replies get space around them. Give the rules time, hurry the interruptions.
BASE = {"clerk": (154, .98, 180, -21), "elder": (192, .99, 230, -21),
        "chief": (131, .94, 120, -19)}
BEATS = {
    "debt.0": (167, .97, 140, -21), "debt.1": (178, .92, 150, -19),
    "debt.2": (188, .96, 170, -21), "debt.4": (153, .94, 310, -22),
    "debt.5": (174, .92, 180, -19), "debt.6": (141, 1.03, 220, -23),
    "debt.7": (216, .95, 180, -20), "bowl.3": (145, 1.01, 180, -22),
    "stay.0": (235, 1.09, 120, -19), "stay.1": (139, 1.05, 120, -21),
    "stay.3": (207, .93, 150, -20), "stay.5": (170, .97, 130, -20),
    "rules.1": (157, 1, 260, -21), "clue.0": (184, .96, 240, -21),
    "clue.1": (170, .96, 170, -21), "clue.2": (166, 1.06, 120, -22),
    "rescue.0": (184, .96, 80, -18), "rescue.1": (178, .97, 90, -19),
    "rescue.2": (235, 1.05, 110, -19), "rescue.3": (169, 1.15, 110, -18),
    "rescue.5": (206, .91, 120, -20), "rescue.6": (145, 1.02, 150, -22),
    "rescue.7": (177, 1.02, 230, -23), "rescue.9": (169, 1.06, 180, -21),
    "rescue.10": (180, .94, 280, -20), "ticket.0": (178, .93, 110, -19),
    "ticket.1": (160, 1.02, 270, -21), "sendoff.0": (172, .93, 140, -20),
    "invitation.1": (150, 1.04, 240, -21), "missing.0": (175, .91, 100, -19),
    "missing.1": (183, .98, 240, -22), "missing.2": (157, .95, 220, -21),
    "missing.3": (142, 1, 190, -23), "hunt.0": (221, .94, 160, -20),
    "hunt.1": (173, .93, 140, -20), "hunt.2": (166, .97, 280, -23),
    "call.1": (128, .93, 100, -19), "call.2": (153, .93, 120, -18),
}


def tighten(samples, cap):
    # Huihui inserts up to a full second at punctuation. Keep the breath on both sides.
    n = samples.size // 441
    quiet = np.abs(samples[:441*n].reshape(n, 441)).max(axis=1) < .004
    edges = np.diff(np.r_[0, quiet, 0].astype(int))
    for a, b in reversed(list(zip(np.where(edges == 1)[0], np.where(edges == -1)[0]))):
        if a > 3 and b < n and b-a > cap//10:
            keep = cap//20
            samples = np.r_[samples[:441*(a+keep)], samples[441*(b-keep):]]
    return samples


QUOTA = {
    "giant_swing.7": (192, .94, 100, -18),
    "pickup.1": (158, .95, 170, -20), "pickup.2": (206, 1, 320, -20),
    "pickup.3": (139, .91, 170, -20), "pickup.6": (148, 1.08, 120, -20),
    "ticket.1": (169, .94, 160, -20), "ticket.2": (132, 1, 220, -22),
    "deposit.0": (138, .94, 210, -20), "deposit.1": (207, .95, 160, -22),
    "dodge.0": (139, .97, 170, -21), "thirsty.0": (133, 1, 220, -22),
    "thirsty.2": (154, .96, 180, -20), "balance.0": (134, 1.04, 240, -22),
    "balance.2": (178, .93, 150, -19), "deal.0": (166, .9, 110, -19),
    "deal.2": (158, .96, 140, -20), "deal.3": (196, 1, 170, -20),
    "deal.4": (180, .96, 120, -19), "deal.5": (187, 1.04, 180, -20),
    "deal.6": (176, .91, 120, -19), "deal.7": (191, 1.01, 260, -22),
    "deal.8": (153, .93, 200, -20), "deal.10": (132, 1.1, 260, -22),
    "portrait.1": (173, 1.07, 200, -19), "price.2": (183, 1.08, 160, -20),
    "price.4": (181, .89, 120, -18), "checkout.1": (152, 1, 220, -21),
}


def direct(path, role, quota=False):
    key = path.name.removeprefix("yaml-").removesuffix(".0.wav")
    if quota:
        default = {"player": (146, .97, 190, -21), "clerk": (203, .98, 190, -21)}
        pitch, length, cap, db = QUOTA.get(key, default[role])
    else:
        pitch, length, cap, db = BEATS.get(key, BASE[role])
    sound = pm.Sound(str(path))
    if sound.sampling_frequency != 44100 or sound.n_channels != 1:
        raise ValueError(path)
    dry = pm.Sound(tighten(sound.values[0], cap), 44100)
    # Keep lexical tones. Separate resonance from pitch so raised voices still sound in character.
    formant = {"player": .81, "clerk": 1.01}[role] if quota else {"elder": .99, "clerk": .84, "chief": .76}[role]
    # Praat places unvoiced overlap windows stochastically. Keep repeated reads aligned.
    run("random_initializeWithSeedUnsafelyButPredictably (19477)")
    take = call(dry, "Change gender", 100, 460, formant, pitch, 1.07, length)
    x = take.values[0]
    t = np.linspace(0, 1, x.size)
    if key in {"call.1", "call.2", "rescue.0", "rescue.1", "debt.1"}:
        x *= np.interp(t, [0, .4, .74, 1], [.83, .92, 1.28, 1.15])
    if key in {"rescue.6", "rescue.7", "hunt.2", "debt.6"}:
        x *= np.interp(t, [0, .45, .9], [1.1, 1, .73])
    active = x[np.abs(x) > .004]
    if not active.size or not np.isfinite(x).all():
        raise ValueError(path)
    x *= 10**(db/20) / np.sqrt(np.mean(active**2))
    if np.max(np.abs(x)) > .84:
        x[:] = .9*np.tanh(x/.9)
    return take


if __name__ == "__main__":
    source, episode = map(Path, sys.argv[1:])
    roles = json.loads((source/"roles.json").read_text())
    files = sorted(source.glob("yaml-*.wav"))
    quota = episode.name == "quota"
    if len(files) != (40 if quota else 48) or set(roles) != {f.name for f in files}:
        raise ValueError("Incomplete read")
    out = episode/"voice"
    if any(out.iterdir()):
        raise FileExistsError(out)
    for f in files:
        direct(f, roles[f.name], quota).save(str(source/("new-"+f.name)), "WAV")
    for f in files:
        with (out/f.name).open("xb") as target:
            target.write((source/("new-"+f.name)).read_bytes())
