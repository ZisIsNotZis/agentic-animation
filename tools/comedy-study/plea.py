"""Prepare two alternate WAVs from the archived master. praat-parselmouth 0.4.7."""
import hashlib
from pathlib import Path
import sys

import numpy as np
import parselmouth as pm
from parselmouth.praat import call

HASHES = (
    "cb73da52d6bdd3bdd68703c7792ba7b6d000a3d91ad3f5bfc27d27ca22d3f468",
    "fc335ed024c275c2bb7facd68e9d76c995313a4bf779f90c218a1bf479d74f40",
)
# Seconds and Hz. Keep the original tone transitions under the new contour.
PITCH = (
    ([0, .06, .14, .19], [147, 138, 174, 186]),
    ([0, .09, .16, .23, .32, .42, .53, .70, .78, .86, .94, 1.04, 1.11, 1.2],
     [175, 190, 171, 146, 141, 151, 176, 184, 177, 155, 164, 198, 168, 148]),
)


def shape(path, index):
    if hashlib.sha256(path.read_bytes()).hexdigest() != HASHES[index]:
        raise ValueError(f"Unexpected take {path}. Use the archived cast before make.")
    sound = pm.Sound(str(path))
    if index == 1:
        gain = np.interp(np.arange(sound.n_samples) / sound.sampling_frequency,
                         [0, .1, .18, .25, .43, .55, .65, .75, .92, 1, 1.055, 1.13, 1.24],
                         [.64, .62, .66, 1.25, 1.57, 1.8, 1.45, 1.65, 2.2, 1.7, .92, .72, .48])
        sound.values[:] = np.trunc(sound.values * gain * 32768) / 32768
    manipulation = call(sound, "To Manipulation", .01, 80, 350)
    tier = call(manipulation, "Extract pitch tier")
    points = [(call(tier, "Get time from index", i), call(tier, "Get value at index", i))
              for i in range(1, call(tier, "Get number of points") + 1)]
    call(tier, "Remove points between", 0, sound.duration)
    for time, hz in points:
        call(tier, "Add point", time, .35 * hz + .65 * np.interp(time, *PITCH[index]))
    call([tier, manipulation], "Replace pitch tier")
    result = call(manipulation, "Get resynthesis (overlap-add)")
    if result.n_samples != sound.n_samples or not 0 < np.max(np.abs(result.values)) < 1:
        raise ValueError(f"Invalid duration or peak for {path}")
    return result


if __name__ == "__main__":
    draft, output = map(Path, sys.argv[1:])
    source = draft / "episodes/comedy-voices/audio"
    names = [f"yaml-loophole.5.{i}.wav" for i in range(2)]
    takes = [shape(source / name, i) for i, name in enumerate(names)]
    output.mkdir()
    for take, name in zip(takes, names):
        take.save(str(output / name), "WAV")
