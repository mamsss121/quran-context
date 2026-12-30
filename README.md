# Quran Context

A simple web app for phone and Mac for reading the Quran with context:

- **Surah list**: all 114 surahs, searchable, plus a list of the 240 hizb quarters.
- **Context of revelation**: Maududi's introduction to each surah (from *Tafhim al-Qur'an*), split into sections.
- **Verse by verse**: Arabic text and French translation. Tap a verse to see its explanation, either **Brief** (*Tazkirul Quran*, Wahiduddin Khan) or **detailed** (*Tafsir Ibn Kathir*, abridged English).
- **Quarter pages**: a short summary of the quarter, then the explanation passage by passage.
- **Works offline** once installed ("Add to Home Screen"), and remembers where you stopped reading.

All Quran text, translation, introductions and tafsir come from the [quran.com](https://quran.com) public API. The quarter summaries are written for this app from Ibn Kathir's text, and each point names its source.

## Folders

| Path | What it is |
|---|---|
| `app/` | The website itself. This is the folder you put online. |
| `app/data/` | Generated content: `s/` surah text + introduction, `brief/` and `detailed/` tafsir, `index.json` lists + summaries. |
| `content/summaries/` | The hand-written quarter summaries (`{"quarter": [{"r": "2:1-5", "t": "text", "src": "source"}]}`). |
| `tools/fetch_all.py` | Downloads everything from quran.com into `data/raw/`. |
| `tools/build.py` | Turns `data/raw/` + summaries into `app/data/`, and checks every summary's verse range. |
| `tools/digest.py` | Prints Ibn Kathir's headings per quarter, as the base for writing summaries. |

## Rebuild the content

```bash
python3 tools/fetch_all.py data/raw
```

```bash
python3 tools/build.py
```

## Run it locally

```bash
python3 -m http.server 8766 --directory app
```

Then open http://localhost:8766.

## Put it on your phone

Upload the `app/` folder to any static host (GitHub Pages, Netlify, Cloudflare Pages). Open the address on your phone, then:

- **iPhone (Safari)**: Share → Add to Home Screen.
- **Android (Chrome)**: menu → Install app / Add to Home screen.

- **Mac**: Safari → File → Add to Dock, or the install icon in Chrome's address bar.

On screens 900px and wider the surah list becomes a sidebar; from 1200px the explanation stays docked on the right. Keys: `←` `→` previous/next verse, `/` search, `Esc` close.

To read without internet, tap "Save everything for offline reading" at the bottom of the home screen once (about 16 MB).

Code changes and `data/index.json` (lists, summaries) reach installed apps on their own. Bump `VERSION` in `app/sw.js` only when files in `data/s`, `data/brief` or `data/detailed` change: it clears saved content, so people must save for offline again.

## Status

- Summaries are written for quarters 1–60 (Al-Fatiha to the end of Al-An'am). The other quarters show the full tafsir text with a "no summary yet" note.
- About 90 verses (out of 6,236) have no brief note in *Tazkirul Quran*; the app offers Ibn Kathir for those instead.
