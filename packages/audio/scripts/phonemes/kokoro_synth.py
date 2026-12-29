"""Kokoro-82M synthesis from IPA tokens, with per-token duration control.

Kokoro predicts a duration (in 25 ms frames) for every input token. Teaching
sounds need control over that: a sustained "sss" is a long /s/ token, a stop
is a burst followed by the shortest possible vowel. `synth` reimplements
KModel.forward_with_tokens with one change: `durations` overrides the
predicted frame count of chosen tokens before the decoder runs.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import torch
from huggingface_hub import hf_hub_download
from kokoro import KModel

REPO_ID = "hexgrad/Kokoro-82M"
SAMPLE_RATE = 24_000
FRAME_SAMPLES = 600  # one predicted duration unit = 25 ms at 24 kHz


@dataclass(frozen=True)
class Rendered:
    audio: np.ndarray  # float32 mono, 24 kHz
    frames: tuple[int, ...]  # per input token, BOS and EOS excluded
    lead_frames: int  # frames predicted for BOS (leading pad)

    def token_span(self, start: int, end: int) -> tuple[int, int]:
        """Sample range covering tokens [start, end) of the phoneme string."""
        first = self.lead_frames + sum(self.frames[:start])
        last = self.lead_frames + sum(self.frames[:end])
        return first * FRAME_SAMPLES, last * FRAME_SAMPLES


class KokoroSynth:
    def __init__(self) -> None:
        torch.manual_seed(0)
        self.model = KModel(repo_id=REPO_ID).eval()
        self._voices: dict[str, torch.Tensor] = {}

    def _ref(self, voice: str, n_tokens: int) -> torch.Tensor:
        """Style vector for an utterance of n_tokens (Kokoro voices are length-indexed)."""
        if voice not in self._voices:
            path = hf_hub_download(repo_id=REPO_ID, filename=f"voices/{voice}.pt")
            self._voices[voice] = torch.load(path, weights_only=True)
        return self._voices[voice][n_tokens - 1].to(self.model.device)

    @torch.no_grad()
    def synth(self, voice: str, phonemes: str, speed: float = 1.0,
              durations: dict[int, int] | None = None, style_tokens: int = 0) -> Rendered:
        """Renders `phonemes`; `durations` maps token index -> frames (25 ms each); `style_tokens` borrows the style of a longer utterance."""
        torch.manual_seed(0)  # the decoder's harmonic source draws noise
        vocab = self.model.vocab
        unknown = [c for c in phonemes if c not in vocab]
        if unknown:
            raise ValueError(f"tokens not in Kokoro vocab: {unknown!r} in {phonemes!r}")
        ids = torch.LongTensor([[0, *(vocab[c] for c in phonemes), 0]]).to(self.model.device)
        ref = self._ref(voice, max(len(phonemes), style_tokens))
        audio, frames = self._forward(ids, ref, speed, durations or {})
        return Rendered(audio=audio, frames=tuple(frames[1:-1]), lead_frames=frames[0])

    def _forward(self, ids: torch.Tensor, ref: torch.Tensor, speed: float,
                 durations: dict[int, int]) -> tuple[np.ndarray, list[int]]:
        m = self.model
        n = ids.shape[-1]
        lengths = torch.full((1,), n, dtype=torch.long, device=m.device)
        mask = torch.gt(torch.arange(n).unsqueeze(0) + 1, lengths.unsqueeze(1)).to(m.device)
        d_en = m.bert_encoder(m.bert(ids, attention_mask=(~mask).int())).transpose(-1, -2)
        style = ref[:, 128:]
        d = m.predictor.text_encoder(d_en, style, lengths, mask)
        x, _ = m.predictor.lstm(d)
        dur = torch.sigmoid(m.predictor.duration_proj(x)).sum(axis=-1) / speed
        pred = torch.round(dur).clamp(min=1).long().squeeze(0)
        for token, frames in durations.items():
            pred[token + 1] = frames  # +1 skips BOS
        idx = torch.repeat_interleave(torch.arange(n, device=m.device), pred)
        aln = torch.zeros((n, idx.shape[0]), device=m.device)
        aln[idx, torch.arange(idx.shape[0])] = 1
        aln = aln.unsqueeze(0)
        f0, noise = m.predictor.F0Ntrain(d.transpose(-1, -2) @ aln, style)
        asr = m.text_encoder(ids, lengths, mask) @ aln
        audio = m.decoder(asr, f0, noise, ref[:, :128]).squeeze()
        return audio.cpu().numpy().astype(np.float32), pred.tolist()
