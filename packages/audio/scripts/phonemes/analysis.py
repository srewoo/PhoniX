"""Objective ear-proxy checks for phoneme clips (we cannot listen in CI).

- decode(): any audio file -> 16 kHz mono float via ffmpeg
- spectral(): duration, centroid, high/low band energy share, voicing
- PhoneRecognizer: wav2vec2 IPA phone recognizer (facebook/wav2vec2-lv-60-espeak-cv-ft)
- Transcriber: OpenAI Whisper, to prove no clip reads command text aloud
"""

from __future__ import annotations

import os
import subprocess
from dataclasses import dataclass

import numpy as np

SR = 16_000


def decode(path: str) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"],
        check=True, capture_output=True,
    ).stdout
    return np.frombuffer(raw, dtype=np.float32).copy()


@dataclass(frozen=True)
class Spectral:
    duration_ms: int
    centroid_hz: int
    high_share: float  # energy share above 4 kHz (fricatives s, sh, f, th high)
    low_share: float  # energy share below 500 Hz (nasals, voiced sounds high)
    voiced: float  # 0..1 share of frames with a clear pitch period


def _voicing(x: np.ndarray) -> float:
    frame, hop = 640, 320
    voiced = total = 0
    for i in range(0, max(len(x) - frame, 0), hop):
        seg = x[i:i + frame] - np.mean(x[i:i + frame])
        energy = float(np.dot(seg, seg))
        if energy < 1e-4:
            continue
        total += 1
        ac = np.correlate(seg, seg, "full")[frame - 1:]
        lo, hi = SR // 400, SR // 70  # 70..400 Hz pitch range
        if ac[lo:hi].max() / ac[0] > 0.5:
            voiced += 1
    return voiced / total if total else 0.0


def spectral(x: np.ndarray) -> Spectral:
    spec = np.abs(np.fft.rfft(x * np.hanning(len(x)))) ** 2
    freqs = np.fft.rfftfreq(len(x), 1 / SR)
    total = float(spec.sum()) or 1.0
    return Spectral(
        duration_ms=round(len(x) / SR * 1000),
        centroid_hz=round(float((spec * freqs).sum() / total)),
        high_share=round(float(spec[freqs >= 4000].sum() / total), 3),
        low_share=round(float(spec[freqs < 500].sum() / total), 3),
        voiced=round(_voicing(x), 2),
    )


def formants(x: np.ndarray, order: int = 14) -> tuple[int, int]:
    """F1, F2 (Hz) of the middle of a vowel by LPC root finding; (0, 0) if none found."""
    mid = x[len(x) // 4: 3 * len(x) // 4]
    if len(mid) < order * 4:
        return 0, 0
    y = np.append(mid[0], mid[1:] - 0.63 * mid[:-1]) * np.hamming(len(mid))
    r = np.correlate(y, y, "full")[len(y) - 1: len(y) + order]
    toeplitz = np.array([[r[abs(i - j)] for j in range(order)] for i in range(order)])
    try:
        a = np.linalg.solve(toeplitz + np.eye(order) * 1e-9, -r[1:order + 1])
    except np.linalg.LinAlgError:
        return 0, 0
    roots = [z for z in np.roots(np.concatenate([[1.0], a])) if np.imag(z) > 0]
    found = sorted(
        np.angle(z) * SR / (2 * np.pi) for z in roots
        if -SR / np.pi * np.log(abs(z)) < 400 and np.angle(z) * SR / (2 * np.pi) > 200
    )
    return (round(found[0]), round(found[1])) if len(found) >= 2 else (0, 0)


class PhoneRecognizer:
    MODEL = "facebook/wav2vec2-lv-60-espeak-cv-ft"

    def __init__(self) -> None:
        os.environ.setdefault("PHONEMIZER_ESPEAK_LIBRARY", "/opt/homebrew/lib/libespeak-ng.dylib")
        import torch
        from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor

        self._torch = torch
        self.processor = Wav2Vec2Processor.from_pretrained(self.MODEL)
        self.model = Wav2Vec2ForCTC.from_pretrained(self.MODEL).eval()

    def phones(self, x: np.ndarray) -> str:
        padded = np.concatenate([np.zeros(SR // 5, np.float32), x, np.zeros(SR // 5, np.float32)])
        inputs = self.processor(padded, sampling_rate=SR, return_tensors="pt")
        with self._torch.no_grad():
            logits = self.model(inputs.input_values).logits
        ids = self._torch.argmax(logits, dim=-1)
        return self.processor.batch_decode(ids)[0].strip()


class Transcriber:
    def __init__(self, model: str = "base") -> None:
        import whisper

        self.model = whisper.load_model(model)

    def text(self, x: np.ndarray) -> str:
        padded = np.concatenate([np.zeros(SR // 2, np.float32), x, np.zeros(SR // 2, np.float32)])
        result = self.model.transcribe(padded, language="en", temperature=0.0, fp16=False,
                                       condition_on_previous_text=False)
        return str(result["text"]).strip()
