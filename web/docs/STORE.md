# Publishing guide

## Snap Store (Linux) — recommended Linux store
1. `sudo snap install snapcraft --classic` and `snapcraft login` (Ubuntu One account).
2. `snapcraft register rishi-tamas-war` (package.json "name" = snap name) (reserve the name).
3. In `web/`: `npm install && npm run dist:snap` → `release/*.snap`.
4. `snapcraft upload --release=stable release/*.snap`, then fill the listing (screenshots, icon `build/icon-1024.png`, privacy policy = docs/PRIVACY.md hosted on kanakprabhakar.online).

## Microsoft Store (Windows)
1. Partner Center → create app name "RISHI: The Tamas War".
2. Product identity page → copy **Package/Identity/Name** and **Publisher (CN=…)** into `package.json → build.appx.identityName / publisher`.
3. On Windows: `npm install && npm run dist:win` → `release/*.appx`.
4. Upload the package, age rating questionnaire (fantasy violence), privacy policy URL, screenshots.
