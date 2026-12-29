# Third-party notices

What PhoniX ships that other people made. Each part keeps its own licence.

| Part | Where | Licence |
| --- | --- | --- |
| Andika font, SIL International | bundled by `@fontsource/andika` | SIL Open Font License 1.1 |
| Fluent Emoji (3D), Microsoft | `packages/audio/public/pictures/` | MIT (text in that folder) |
| React, React DOM | app code | MIT |
| zustand | app code | MIT |
| zod | app code | MIT |
| Capacitor core, app, filesystem, share | app code | MIT |
| Dexie | app code | Apache-2.0 |

## Generated sound and art

| Part | Made with | Terms |
| --- | --- | --- |
| Clips marked `kokoro-draft` in `clips.json` | Kokoro-82M, run on our own computer | Model weights are Apache-2.0; the clips may be used commercially |
| Clips marked `elevenlabs-draft` or `elevenlabs-cut` | ElevenLabs, free plan | **Not for commercial use, and needs attribution.** Replace before any paid release |
| App, store and launcher icon | Google Gemini | **Not checked.** Read the terms before any paid release |

`npm run audio:licences` counts the clips by maker. `npm run audio:licences -- --strict` fails while any clip is not free to use commercially.
