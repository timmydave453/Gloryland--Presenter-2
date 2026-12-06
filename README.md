# Chancel Studio

Chancel Studio is a live presentation app for church services and events. The Windows package runs locally and includes the full Bible files.

## Run on Windows

1. Extract the full Windows x64 ZIP.
2. Open the extracted folder and double-click **Chancel Studio.exe**.
3. Set Windows display mode to **Extend**. Chancel opens the audience output fullscreen on the first external display when the app starts or when a display is connected. Use **Outputs → Close audience display** to stop it or **Audience display** to reopen it. If a third display is connected, **Stage display** opens there fullscreen.
4. Select a cue and slide to put it in Preview. Press **Go live** to take it to the projector. Use **Blackout** to temporarily cover the audience output.

Keep the executable and runtime files in the extracted folder. The package is unsigned. The app stores your workspace in the computer's local user profile. Use **Settings → Export workspace backup** to save or move the workspace.

## Run from source

With Node.js 22 or newer, run `npm start` from the project folder, then open `http://localhost:3000`. The server requires no package installation. Open projection windows in the same browser profile and allow pop-ups for the address. In supported desktop browsers, use **Outputs → Enable display detection** once to let Chancel open the audience window at the second screen’s bounds. Browser fullscreen is controlled by the browser. The browser and desktop app each keep their own local workspace.

## Prepare a service

- **Service** manages the current rundown. Use **Add cue** to enter presentation slides or choose content from the libraries. Use the rundown menu to rename, reorder, or remove cues. Each slide has a theme and a text size.
- **Scripture** looks up references, ranges, chapters, and keywords. Use the eye button to preview a verse without adding it to the rundown. Add search results to the rundown when preparing a reading.
- **Songs** includes 315 public-domain selections from the Open Hymnal Project alongside the original starter hymns. Search title, author, or lyrics. Import TXT, OpenLyrics or OpenSong XML, exported SongSelect USR, and JSON song collections. JSON imports accept an array of songs or an object with a songs list, with title and lyrics or labeled slides. Compare your export to that format if a vendor export fails. [Open Hymnal copying details](https://openhymnal.org/copying.html)
- **Media** imports JPG, PNG, WebP, MP4, and WebM. Video codec and audio autoplay support depend on your runtime. The Windows desktop runtime enables autoplay.
- **Backgrounds** includes photo, gradient, and animated looks. Use **Slide background** in the Inspector to apply a look to one slide or the entire cue. Imported images and silent looping videos can play behind lyrics, scripture, and presentation text.
- **Listen → Scripture** accepts explicit references and uses a bundled MiniLM model to match English quotations and paraphrases against 31,086 Berean Standard Bible verse records. Choose a suggestion to look it up in the selected Bible edition. The model runs locally.
- **Listen → Lyrics** identifies the matching song and lyric section from a pasted transcript or microphone input. Select **Follow this song when live** on a song cue to let the microphone advance to the next section when there is a strong match and the cue is already live. Repeats, jumps, and weak matches remain suggestions.
- **Microphone** uses Windows desktop speech recognition when an English speech recognizer is installed. In the web app, live transcription requires browser support and may use an internet-based speech service. The transcript field works with either runtime and keeps the local semantic model available without microphone access.
- **Settings** exports a workspace backup containing cues, songs, imported media, and imported Bible files. Restoring replaces the current workspace. Large media libraries produce large backup files.

## Bible editions and sources

- **King James Version** with Apocrypha comes from Crosswire Bible Society through eBible.org. See the source's territorial printing notice for the United Kingdom. [KJV edition](https://ebible.org/Scriptures/details.php?id=eng-kjv)
- **World English Bible** includes the 66-book Protestant edition. [WEB edition](https://ebible.org/details.php?id=engwebp)
- **American Standard Version (1901)** includes all 66 books. [ASV edition](https://ebible.org/Bible/details.php?id=eng-asv)

Eleven more complete editions are installed automatically with the app. These are Berean Standard, Bible in Basic English, Darby, Young’s Literal, Geneva 1599, World Messianic, World English British, Spanish Reina-Valera 1909, French Louis Segond 1910, German Luther 1912, and Dutch Statenvertaling 1939. The included text files come from eBible.org. [eBible translation catalog and copyright information](https://ebible.org/Scriptures/copyright.php)

Import additional editions from licensed VPL, USFM, or USX files. For USFM or USX, select the book files together for one edition. NLT, NIV, NKJV, and RSV presets fill in the edition metadata. For VPL, each line begins with a three-character standard book code and reference such as `GEN 1:1`, followed by the verse text. Supply editions and lyrics you have permission to use.

The project uses an original interface. Public documentation informed the explicit scripture suggestion workflow and the separate program, audience, and stage views. [Loghema](https://www.loghema.com/docs) · [Pewbeam](https://pewbeam.com/docs) · [ProPresenter](https://renewedvision.com/propresenter/all-features)

This release covers local projection. It includes no direct integration with the Loghema Lyrics Bank or the live SongSelect catalog. Licensed modern translations and commercial worship lyrics can be imported when supplied as usable exports. NDI/SDI and direct PowerPoint import are outside this release.

[MiniLM ONNX model and license](https://huggingface.co/Xenova/all-MiniLM-L6-v2) · [ONNX Runtime](https://github.com/microsoft/onnxruntime)

## Bring your own song bank

Loghema documents downloading its Lyrics Bank inside Loghema and exporting its Song Library as JSON. If your license allows use elsewhere, use the supported export in Loghema, then choose **Songs → Import songs** in Chancel. Chancel keeps imported songs in its local database and skips exact duplicate title-and-lyrics entries. The actual Loghema export format needs verification with a sample from your account. [Loghema release notes](https://www.loghema.com/changelog)
