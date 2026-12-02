"""How each teaching phoneme is coaxed out of Kokoro.

Kokoro cannot say a bare consonant (an isolated "s" comes out as a voiced
mumble), and stretching a consonant token's duration makes the decoder drift
into vowel-like noise. So every sound is rendered at natural length inside a
short carrier, the target tokens are cut out using Kokoro's own per-token
duration alignment, and continuants are then sustained to a teacher's
"sss" / "mmm":

- fric: voiceless fricative, word-final in "ɑX" (clean noise, no vowel); sustained
  by resynthesizing its average spectrum as shaped noise (no WSOLA flutter)
- sonorant: nasal or liquid, word-final in "ɑX", vowel edge shaved, WSOLA-stretched
- vfric: voiced fricative = intervocalic voicing (low band) + word-final
  frication (shaped noise, high band)
- burst: voiceless stop/affricate, word-final release in "ɑX" (no "uh")
- onset: voiced stop / glide / h, syllable onset in "əXɑ", keeping the
  release plus a short decaying slice of the vowel (minimal schwa)
- vowel: between h and d ("hXd") with a held duration, h and d edges shaved off

Tokens use Kokoro's (misaki) phoneme alphabet, which differs from IPA for
diphthongs: A=eɪ, I=aɪ, O=oʊ (US), Q=əʊ (UK), W=aʊ, Y=ɔɪ, ʧ=tʃ, ʤ=dʒ.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

Kind = Literal["continuant", "stop", "vowel"]
# How the sound is found in the rendered carrier. Kokoro's audio smears ~25 ms
# across token boundaries and word-final consonants spill into the end-of-utterance
# pad, so token spans alone are only a starting window:
#   token          the token span (onsets, intervocalic sounds)
#   to_end         token start to end of audio (word-final frication / murmur)
#   after_closure  from the quietest frame near the token start to the end of audio
#                  (closure silence, then burst + aspiration of a final stop),
#                  cut release_ms after the release
Extract = Literal["token", "to_end", "after_closure"]
STRESS = "ˈ"


@dataclass(frozen=True)
class Recipe:
    kind: Kind
    carrier: str  # Kokoro phoneme string
    cut: tuple[int, int]  # token range [start, end) to keep
    durations: tuple[tuple[int, int], ...] = ()  # (token index, frames of 25 ms)
    tail_ms: int = 0  # audio kept after the cut, faded out (stop release into vowel)
    end_trim_ms: int = 0  # audio dropped from the end of the cut (next consonant bleed)
    stretch_to_ms: int = 0  # sustain the trimmed sound to about this length
    sustain: Literal["wsola", "noise"] = "wsola"  # noise: resynthesize the fricative's spectrum
    shave_ms: int = 0  # dropped from both ends of the cut (neighbouring vowel bleed)
    frication: tuple[str, tuple[int, int]] | None = None  # voiced fricative: noise source carrier + cut
    extract: Extract = "token"
    release_ms: int = 70  # after_closure: audio kept from the release onwards


SUSTAIN_MS = 750
VOWEL_FRAMES = 20  # 500 ms held
DIPHTHONG_FRAMES = 20  # 500 ms, room for the glide


def _fric(t: str) -> Recipe:
    return Recipe("continuant", f"{STRESS}ɑ{t}", (2, 2 + len(t)), stretch_to_ms=SUSTAIN_MS, sustain="noise",
                  extract="to_end")


def _sonorant(t: str) -> Recipe:
    """Nasal or liquid, word-final: Kokoro's longest, purest murmur."""
    return Recipe("continuant", f"{STRESS}ɑ{t}", (2, 2 + len(t)), stretch_to_ms=SUSTAIN_MS, shave_ms=12)


def _sonorant_medial(t: str) -> Recipe:
    """Intervocalic sonorant, for the UK voice: its word-final /r/ is dropped (non-rhotic)
    and its word-final nasals and /l/ decay into breath noise."""
    return Recipe("continuant", f"{STRESS}ɑ{t}ɑ", (2, 2 + len(t)), stretch_to_ms=SUSTAIN_MS, shave_ms=12)


def _vfric(t: str) -> Recipe:
    """Voiced fricative. Kokoro's intervocalic z/v/ð/ʒ is voiced but has almost no
    frication, and its word-final one is devoiced. So the clip mixes the voicing
    (intervocalic, low-passed) with the frication (word-final, as shaped noise)."""
    return Recipe("continuant", f"{STRESS}ɑ{t}ɑ", (2, 2 + len(t)), stretch_to_ms=SUSTAIN_MS, shave_ms=12,
                  frication=(f"{STRESS}ɑ{t}", (2, 2 + len(t))))


def _burst(t: str) -> Recipe:
    """Word-final release: burst + aspiration (or frication for ʧ, ks), no vowel."""
    release = {"ʧ": 110, "ks": 300}.get(t, 70)  # longer pulls in the UK voice's release vowel
    return Recipe("stop", f"{STRESS}ɑ{t}", (2, 2 + len(t)), extract="after_closure", release_ms=release)


def _onset(t: str, tail_ms: int) -> Recipe:
    return Recipe("stop", f"ə{t}{STRESS}ɑ", (1, 1 + len(t)), tail_ms=tail_ms)


def _vowel(t: str, frames: int) -> Recipe:
    start, end = 2, 2 + len(t)
    per = max(frames // len(t), 2)
    return Recipe("vowel", f"h{STRESS}{t}d", (start, end), tuple((i, per) for i in range(start, end)),
                  shave_ms=20, end_trim_ms=60)


# id -> (us Kokoro tokens, uk Kokoro tokens, builder[, uk builder])
_TABLE: dict[str, tuple[str, ...]] = {
    "s": ("s", "s", "fric"), "z": ("z", "z", "vfric"), "f": ("f", "f", "fric"),
    "v": ("v", "v", "vfric"), "th": ("θ", "θ", "fric"), "dh": ("ð", "ð", "vfric"),
    "sh": ("ʃ", "ʃ", "fric"), "zh": ("ʒ", "ʒ", "vfric"), "m": ("m", "m", "son", "son_mid"),
    "n": ("n", "n", "son", "son_mid"), "ng": ("ŋ", "ŋ", "son", "son_mid"), "l": ("l", "l", "son", "son_mid"),
    "r": ("ɹ", "ɹ", "son", "son_mid"),
    "t": ("t", "t", "burst"), "p": ("p", "p", "burst"), "k": ("k", "k", "burst"),
    "d": ("d", "d", "vstop"), "b": ("b", "b", "vstop"), "g": ("ɡ", "ɡ", "vstop"),
    "ch": ("ʧ", "ʧ", "burst"), "j": ("ʤ", "ʤ", "vstop"), "h": ("h", "h", "glide"),
    "w": ("w", "w", "glide"), "y": ("j", "j", "glide"), "kw": ("kw", "kw", "glide"),
    "ks": ("ks", "ks", "burst"),
    "ae": ("æ", "a", "vowel"), "ih": ("ɪ", "ɪ", "vowel"), "o": ("ɑ", "ɒ", "vowel"),
    "eh": ("ɛ", "ɛ", "vowel"), "uh": ("ʌ", "ʌ", "vowel"), "oo-s": ("ʊ", "ʊ", "vowel"),
    "schwa": ("ə", "ə", "vowel"), "aw": ("ɔ", "ɔː", "vowel"),
    "ee": ("i", "iː", "vowel"), "oo": ("u", "uː", "vowel"),
    "ay": ("A", "A", "diph"), "igh": ("I", "I", "diph"), "oa": ("O", "Q", "diph"),
    "ow": ("W", "W", "diph"), "oi": ("Y", "Y", "diph"), "yoo": ("ju", "juː", "diph"),
    "ar": ("ɑɹ", "ɑː", "diph"), "or": ("ɔɹ", "ɔː", "diph"), "er": ("ɜɹ", "ɜː", "diph"),
    "air": ("ɛɹ", "ɛː", "diph"), "ear": ("ɪɹ", "ɪə", "diph"),
}


_BUILDERS = {
    "fric": _fric, "son": _sonorant, "son_mid": _sonorant_medial, "vfric": _vfric, "burst": _burst,
    "vstop": lambda t: _onset(t, tail_ms=60), "glide": lambda t: _onset(t, tail_ms=90),
    "vowel": lambda t: _vowel(t, VOWEL_FRAMES), "diph": lambda t: _vowel(t, DIPHTHONG_FRAMES),
}


def recipe(phoneme_id: str, accent: str) -> Recipe:
    if phoneme_id not in _TABLE:
        raise KeyError(f"no Kokoro recipe for phoneme '{phoneme_id}'; add it to recipes._TABLE")
    us, uk, builder, *uk_builder = _TABLE[phoneme_id]
    if accent == "uk":
        return _BUILDERS[uk_builder[0] if uk_builder else builder](uk)
    return _BUILDERS[builder](us)


def phoneme_ids() -> list[str]:
    return sorted(_TABLE)
