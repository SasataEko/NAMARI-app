"""Offline analysis of a generated WAV. No synthesis, network or research records."""
import json, sys
if len(sys.argv) != 3:
    raise SystemExit("Usage: python analyse-voicevox-praat.py <dependency-directory> <wav>")
sys.path.insert(0, sys.argv[1])
import parselmouth
import numpy as np
sys.stdout.reconfigure(encoding="utf-8")
sound = parselmouth.Sound(sys.argv[2])
pitch = sound.to_pitch_ac(time_step=0.01, pitch_floor=60, pitch_ceiling=500)
frequency = pitch.selected_array["frequency"]
strength = pitch.selected_array["strength"]
frames = [{"time":float(t), "f0Hz":float(f) if f > 0 else None,
           "confidence":float(c), "reliable":bool(f > 0)}
          for t, f, c in zip(pitch.xs(), frequency, strength)]
points = parselmouth.praat.call([sound, pitch], "To PointProcess (cc)")
count = int(parselmouth.praat.call(points, "Get number of points"))
pulses = [float(parselmouth.praat.call(points, "Get time from index", i)) for i in range(1,count+1)]
print(json.dumps({"method":"Praat autocorrelation + cross-correlation pulses",
                 "parselmouthVersion":parselmouth.__version__,"praatVersion":parselmouth.PRAAT_VERSION,
                 "sampleRate":sound.sampling_frequency,"duration":sound.duration,
                 "settings":{"timeStep":0.01,"pitchFloor":60,"pitchCeiling":500},
                 "frames":frames,"pulseTimes":pulses},ensure_ascii=False))
