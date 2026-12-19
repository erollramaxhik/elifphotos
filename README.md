# Through Elif’s Lens

Local implementation in progress. Use Node 24, npm ci, npm run build, then npm start -- -H 127.0.0.1 -p 3211. For development use npm run dev. Run npm run lint, npx tsc --noEmit and npm test with Chrome installed against a disposable local database on 3211. Browser tests write a draft and toggle a like.

Copy .env.example to .env.local on a new installation and set ADMIN_PASSWORD to a unique random secret of at least 16 characters. Restart after changes. Open /admin to import, enter alt text, choose a collection, set Published and save. Select Homepage for featured work. Archive to remove from listings. Set contact email under Website & collections.

The numbered files in public are samples under the [Unsplash license](https://unsplash.com/license). sources.json lists the image IDs in file order, with source URLs in fetch.cjs. No sample is attributed to Elif. Replace samples before release. See ROADMAP.md for gaps.
