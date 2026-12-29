"""One word at a time with Kokoro-82M, without the sounds it adds around very short utterances.

Rendered alone, a word gets a false syllable in front ("clam" comes out as "ta clam"). So each word is said inside a short
carrier ("Okay. clam. Okay.") and cut out at the silences on both sides. The cut never searches past the word's first
sound, because the closure in st, sk or sp is silent too and "strap" would become "drap".
"""

from __future__ import annotations

import re
from dataclasses import dataclass

import numpy as np

FRAME = 120  # 5 ms at 24 kHz
SILENCE = 0.0018  # RMS, about -55 dB
OKAY = {"us": "ˈOkˌA", "uk": "ˌQkˈA"}
IPA_NOISE = re.compile("[^a-zA-Zæɑɒɔəɛɜɪʊʌθðʃʒʧʤŋɹɡ]")


@dataclass(frozen=True)
class Take:
    carrier: str
    style_tokens: int  # borrow the voice style of an utterance at least this long
    speed: float


# In the order they are tried; the first ones were right most often on 36 words that failed when rendered alone.
TAKES = tuple(Take(c, n, s) for s in (0.8, 0.9) for n in (0, 100) for c in ("okay", "pause", "now"))


def frame(phonemes: str, take: Take, accent: str) -> tuple[str, int]:
    """The carrier with the word in it, and where the word starts."""
    ok = OKAY[accent]
    before, after = {"okay": (f"{ok}. ", f". {ok}."), "pause": (f"{ok}… ", f"… {ok}."), "now": ("nˈWn. ", ". nˈWn.")}[take.carrier]
    return before + phonemes + after, len(before)


def quiet_run(audio: np.ndarray, low: int, high: int) -> tuple[int, int]:
    """Longest silent stretch between two samples."""
    low, high = max(0, low), min(len(audio) - FRAME, high)
    level = np.array([np.sqrt(np.mean(audio[i:i + FRAME] ** 2)) for i in range(low, high, FRAME)])
    quiet = level < max(SILENCE, float(level.min()) * 2)
    best, start = (0, 0), 0
    for i, is_quiet in enumerate([*quiet, False]):
        if not is_quiet:
            best = max(best, (start, i), key=lambda r: r[1] - r[0])
            start = i + 1
    return low + best[0] * FRAME, low + best[1] * FRAME


def cut_word(synth, voice: str, phonemes: str, take: Take, accent: str) -> np.ndarray:
    text, at = frame(phonemes, take, accent)
    end = at + len(phonemes)
    made = synth.synth(voice, text, take.speed, style_tokens=take.style_tokens)
    first, last = made.token_span(at, at + 1)[0], made.token_span(end - 1, end)[1]
    _, begins = quiet_run(made.audio, made.token_span(at - 2, at - 1)[0] - 1200, first + 240)
    ends, _ = quiet_run(made.audio, last - 1200, made.token_span(end, end + 2)[1] + 600)
    return made.audio[max(0, begins - 360):ends + 600]


def sounds(ipa: str) -> str:
    """Phonemes without stress, length and punctuation, so homophones compare equal."""
    return IPA_NOISE.sub("", ipa.replace("ᵻ", "ɪ").replace("ᵊ", "ə"))
