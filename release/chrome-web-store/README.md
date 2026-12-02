# Chrome Web Store package: PhoniX 0.1.0

Everything needed to submit the extension.

| File | What it is |
|---|---|
| `phonix-extension-0.1.0.zip` | The upload: the built extension (`apps/extension/dist`), `manifest.json` at the top level |
| `listing.md` | Text for every dashboard field: name, summary, description, category, privacy practices, distribution |
| `store/` | Store icon, five 1280×800 screenshots, small and marquee promo tiles, icons 16/32/48/128 |
| `privacy-policy.md`, `privacy-policy.html` | Privacy policy to host at a public URL (contact and date filled in) |
| `screenshots/` | Raw phone-size captures (800×1640) used in the screenshots |
| `src/` | Sources to regenerate the images: `compose.html`, `render.mjs`, the owl artwork and the app's font |

## Before you submit (blocking)

1. **Audio licence.** The voices were made on the ElevenLabs free plan, which does not allow commercial use and requires attribution. Publishing on the store counts as distribution: re-render all audio on a paid plan (Starter or above) first (`packages/audio/README.md`), then rebuild the ZIP.
2. **Privacy policy.** Host `privacy-policy.html` at a public URL and paste the URL in the Privacy practices tab (contact and date are filled in; update the date if you publish later).
3. **Rotate the API keys** that were shared in chat during development.
4. **Teacher check** (strongly recommended): have a phonics teacher listen to the 47 letter sounds (`packages/audio/listen.html`).

## Submit

1. Developer Dashboard (chrome.google.com/webstore/devconsole): pay the one-time developer fee if you have not, then **New item** and upload the ZIP.
2. Fill in the Store listing, Privacy practices and Distribution tabs from `listing.md`, and upload the images from `store/`.
3. Submit for review. Start with Unlisted or Private if you want testers first.

## Regenerate

From the repo root:

```bash
npm run build:extension
STORE_ASSETS=1 npx playwright test apps/web/e2e/store-assets.spec.ts --project=desktop   # phone captures + owl artwork
node release/chrome-web-store/src/render.mjs                                            # store images and icons
cd apps/extension/dist && zip -qr -X ../../../release/chrome-web-store/phonix-extension-0.1.0.zip . -x ".*"
```

Bump `version` in `apps/extension/manifest.json` for every new upload; the store rejects a repeated version.
