# Through Elif’s Lens

Local implementation in progress. Use Node 24, npm ci, npm run build, then npm start -- -H 127.0.0.1 -p 3211. For development use npm run dev. Run npm run lint, npx tsc --noEmit and npm test with Chrome installed against a disposable local database on 3211. Browser tests write a draft and toggle a like.

Copy .env.example to .env.local on a new installation and set ADMIN_PASSWORD to a unique random secret of at least 16 characters. Restart after changes. Open /admin to import, enter alt text, choose a collection, set Published and save. Select Homepage for featured work. Archive to remove from listings. Set contact email under Website & collections.

The numbered files in public are samples under the [Unsplash license](https://unsplash.com/license). sources.json lists the image IDs in file order, with source URLs in fetch.cjs. No sample is attributed to Elif. Replace samples before release. See ROADMAP.md for gaps.

## Studio controls

Open /admin on the local server. Library supports search, filtering, display order, likes sorting, multiple uploads and editing. Collections updates photo assignments when a collection is renamed. Settings manages branding and public text.

Music accepts one active MP3, M4A (AAC), WAV or Ogg file up to 20 MB. Preview, supply title and credits, adjust starting volume, looping and autoplay, then save. Visitors can override volume or mute. A blocked autoplay request leaves a play control. Original uploads and replaced tracks stay on disk or in the private bucket. Review storage usage manually.

The test suite changes settings and saves test uploads. Run only on an isolated disposable server. Set TEST_URL and ADMIN_PASSWORD for the test process if using a separate server.
In Settings, Homepage slideshow controls automatic start, seconds between photos (2–120), Play tooltip, and the main button label and action. Automatic start respects reduced motion. The default is manual play at six seconds per slide.
MP4 files up to 20 MB with an AAC soundtrack can also be selected in Music. The browser extracts the primary audio track into M4A and sends only that file on Save music.
When autoplay is on, a browser that blocks initial sound can start music on the first normal gallery tap, click or navigation key. Manual mute persists. Run node audio-check.mjs with an active autoplay track to test this.
Use New collection from Library or Collections. In Upload, choose Save drafts to or create a collection without losing queued files. Transfer progress is measured per file. Processing includes storage and database writes. Failed rows can be retried. Stop after this file pauses the queue. A collection becomes public when it contains a published photo.

Studio Settings → Homepage photo treatment controls the homepage only. Cinematic (default) samples the decoded photo locally for a tinted glow and a single light sweep. Minimal motion and reduced motion skip the sweep. Subtle reduces the tint and skips the sweep. Natural disables both. Original files and detail views are unaffected.

Uploaded photos use on-demand WebP previews for grids and responsive slideshows. The media route caches up to 32 MiB of previews in process memory, rechecks photo access before reuse and supports private ETag revalidation. Cold requests generate previews from the display WebP. Opening a photo loads the high-quality display version (up to 3200 pixels wide). Uploaded source files remain private.

Autoplay queues one responsive slide in the DOM and waits for both image decoding and the configured interval before swapping frames. While a slow request finishes, the current photo stays visible. Manual navigation retains the aperture loader. check.mjs exercises a delayed slide on the disposable database.
