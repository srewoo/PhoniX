# Chrome Web Store listing: PhoniX 0.2.0

Copy each field into the Chrome Web Store Developer Dashboard. Character limits are the store's.

## Store listing tab

**Item name** and **Summary** come from the extension's `manifest.json` (they are not typed into the dashboard):

- Name: PhoniX
- Summary: Gentle phonics adventures for children aged 4 to 12. Works offline. No accounts, no ads.

To change either, edit `apps/extension/manifest.json` (name max 75 characters, description max 132), bump the version and rebuild the ZIP.

**Category**

Education

**Language**

English

**Description** (max 16,000)

PhoniX helps children aged 4 to 12 learn to read with phonics: the sounds letters make, and how to blend them into words.

Every sound, word and instruction is spoken, so children can play before they can read. Lessons are short (about four minutes) and follow the order schools teach: listening first, then letter sounds, blending, two-letter sounds, magic e, vowel teams, longer words and stories.

WHAT YOUR CHILD DOES
• Listening Land (for the youngest): rhymes, clapping syllables, blending words by ear and "I spy" first sounds, all before any letters.
• Meet each sound: sound buttons under every word, how-to-say-it tips ("hand on your throat: buzz or no buzz?") and letter tracing with a finger or mouse.
• Play: short games, a quick review of sounds already learned, "Does it start with…?" picture questions, reading longer words in chunks, then a five-question check.
• Read: decodable stories that only use sounds the child has learned.
• Earn stickers, owl clothes and badges along the way.

FOR GROWN-UPS
• A welcome guide on first start: what PhoniX is, how to use it and how it helps.
• Progress for each child, "How to help" tips, and a short-lessons setting for under-fives.
• "I sit with my child" mode: after each sound, your child says it and you tap "Said it" or "Try again". Sounds to practise are listed for you.
• Placement check: not sure where to start? A two-minute sound check suggests a level.
• Several children? See everyone on one screen, pick their next lesson, and join up progress from two devices with a backup file.
• Sound out a word: type "phonix ship" in the address bar to see and hear each sound in a word.
• US and UK voices.

PRIVATE BY DESIGN
• No accounts, no sign-in, no email.
• No ads, no analytics, no tracking.
• Progress is stored only on this device. Nothing is uploaded.
• Works offline. The extension makes no network requests and asks for no browser permissions.
• Optional "Read it to me" check: off unless a grown-up turns it on, speech is recognised on the device only, nothing is recorded or sent.
• Grown-ups can delete one child's data or everything, from the grown-ups area.

Click the PhoniX icon, or press Alt+Shift+P, to open it in a full tab.

Credits: pictures from Microsoft Fluent Emoji (MIT licence).

## Graphic assets (all in `store/`)

| Field | File | Size |
|---|---|---|
| Store icon | `store/icon-128.png` | 128×128 |
| Screenshot 1 | `store/screenshot-1.png` (welcome) | 1280×800 |
| Screenshot 2 | `store/screenshot-2.png` (meet each sound) | 1280×800 |
| Screenshot 3 | `store/screenshot-3.png` (Listening Land) | 1280×800 |
| Screenshot 4 | `store/screenshot-4.png` (lesson) | 1280×800 |
| Screenshot 5 | `store/screenshot-5.png` (grown-ups) | 1280×800 |
| Small promo tile | `store/promo-small-440x280.png` | 440×280 |
| Marquee promo tile (optional) | `store/promo-marquee-1400x560.png` | 1400×560 |

Raw phone-size captures (800×1640) are in `screenshots/` if you want to compose different images.

## Privacy practices tab

**Single purpose description**

PhoniX teaches children to read with phonics through spoken lessons, listening games and decodable stories, in a full browser tab.

**Permission justification**

The extension requests no permissions and no host permissions. (The manifest has no `permissions` or `host_permissions` keys; the toolbar button only opens the app page.)

**Are you using remote code?**

No, I am not using remote code. All JavaScript, audio, pictures and fonts are packaged in the extension. The content security policy is `default-src 'self'`.

**Data usage** (what the developer collects)

Tick none of the data types. PhoniX does not collect or transmit any user data. A child's first name (optional), owl choice and learning progress are stored only in the browser's local storage on the device. They leave it only in a backup or spreadsheet file a grown-up chooses to save.

Certify all three statements:
- I do not sell or transfer user data to third parties, outside of the approved use cases.
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- I do not use or transfer user data to determine creditworthiness or for lending purposes.

**Privacy policy URL**

Host `privacy-policy.html` (in this folder) at a public URL you control (for example GitHub Pages or your website) and paste that URL here.

## Distribution tab

- Visibility: start with **Unlisted** or **Private** (trusted testers) for a first review round, then Public.
- Regions: all.
- Price: free.
- Mature content: No.
