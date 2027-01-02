# Heute

One German task at a time, until Goethe B2. A static app: no server, no account, no tracking. Progress stays on the phone.

## Turn it on with GitHub Pages

The app is the files at the top of this repository. The code it is built from is in `source/`.

1. **Settings > General**, at the bottom under **Danger Zone**: **Change visibility > Change to public**. GitHub asks you to confirm.
2. **Settings > Pages**: under **Branch**, choose **main** and **/ (root)**, then **Save**.

After a few minutes the app is at `https://YOUR-NAME.github.io/heute/`.

**Install:** Android: Chrome menu > Add to Home screen > Install. iPhone: Safari > Share > Add to Home Screen. Open it once with internet, after that it works offline.

## Your other tools

Heute does not contain them. It says when to use them and for what.

- **Shadowing Player and Clip Maker:** two clips a week. Clips are named by set, for example "Set 4, clip 1". Someone else can make them: turn on **Someone else prepares my clips** in Settings.
- **AnkiForge:** after each grammar lesson, 25 minutes of its Practice, in the phone app or on the PC.
- **Discord:** speaking evenings happen in a German voice channel. Paste its link in **Settings > Speaking on Discord** and the button opens it.
- **Anki on Android:** a website can't open AnkiDroid's deck list, so the button goes through Google Play. With the small helper app from **Settings > Open Anki in one tap** (`heute-opener.apk`), it opens the decks directly. The helper needs no permissions and can open nothing but AnkiDroid. Its code is in `source/opener/`. It is not from Google Play, so Android warns before it installs it.
- **Buttons:** the Shadowing Player has no address, so Heute names the app and the exact step. AnkiForge gets a button if you type its address in **Settings > AnkiForge**. Its PC address (`localhost:8766`) cannot be opened from a phone, the address of its phone app can.

**Updates:** when the files here change, the app on the phone updates itself once it has been closed and opened again. Progress and backups are kept, also those of older versions.

## How it decides

- A new day starts at 04:00. Only finished items move the lists. A missed day changes nothing.
- The A, B, A, B, A order moves on when the evening item is done, so a missed or hard evening comes back unchanged.
- Main items 1 to 8: B1 practice. 9 to 48: vhs lessons. 49 to 64: timed B2 modules with the real exam times (Lesen 65, Hören 40, Schreiben 75, Sprechen 15 to prepare and 15 to speak).
- Listening has five steps per set: clip 1 hidden, clip 1 with text, clip 2 hidden, clip 2 with text, both at 1.25×. A step waits until it is done, so a set never changes in the middle.
- Clip prep comes last on the study day, unless a finished set is still waiting. If there is no new set when a round starts, the last one is used again. That happens after a practice test, because nothing else is done on that day. The first set is made on the first evening.
- A grammar item is finished after the AnkiForge part, not after the lesson.
- Practice test: the first study day after items 8, 24, 40 and 56. An interrupted test continues on the next study day. In the 14 days before the B1 exam it waits.
- After a failed test, every second item from 49 to 64 trains the weakest module.
- In the 14 days before the B1 exam, main items are B1 practice. On the exam day there is only Anki. B1 practice that is still open after the exam is skipped.
- When a list is finished, its evenings go to the lists that still have items.
- Goethe offers two different B2 sets. Tests 1 and 3 use the set for adults, tests 2 and 4 the set for young people.

## Change it

In `source/`: `npm install`, then `npm run dev`. `npm test` runs the 17-week simulation and the screen tests, `npm run test:offline` builds the app into `source/site/` and starts it without a network. To publish a change, copy the files from `source/site/` to the top of the repository. The short `index-*.js` files start the current version on phones that still ask for an older one: write the new script's name into all of them, and turn the last script into one too. Texts are in `src/content/`, links in `src/links.ts`.

The font is Hanken Grotesk (SIL Open Font License, see `font-license.txt`).
