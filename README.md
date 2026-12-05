# UnWall This Page (Firefox and Chrome extension)

This extension opens the current page, or any link, through [unwall.app](https://unwall.app).

It uses unwall's share endpoint, `https://unwall.app/share?url=<encoded url>`, which unwall turns into its own permalink.

## What it does

- **Toolbar button** or **Alt+Shift+U**: opens the current tab in UnWall. The button is greyed out on pages UnWall can't open: `about:`, `file:` and unwall.app itself.
- **Right-click a page**: "Open page in UnWall".
- **Right-click a link**: "Open link in UnWall". This always opens in a new tab.
- **Options** (Firefox: about:addons → UnWall This Page → Preferences; Chrome: right-click the toolbar button → Options): choose between replacing the current tab (the default) and opening a new tab.

It asks for three permissions: `activeTab`, `contextMenus` and `storage`. It has no host permissions and runs no content scripts.

## Layout

```
src/                     extension source (this folder is what gets packaged)
  manifest.json          MV3, Firefox 128+ (the Chrome manifest is generated from it)
  background.js
  options/               options page
  icons/icon.svg         Firefox icon
  icons/icon-*.png       Chrome icons (16/32/48/128, rendered from icon.svg)
scripts/build.ps1        local build without Node (Firefox and Chrome zips)
scripts/build-chrome.mjs Chrome build: writes dist/chrome/ and dist/*-chrome.zip
scripts/check-version.mjs  CI check that the git tag matches manifest.json
web-ext-config.mjs       web-ext settings (source dir: src, output: dist)
.github/workflows/extension.yml
```

## Local development

**Without Node.** Run `./scripts/build.ps1` (add `-Browser firefox` or `-Browser chrome` to build only one). It writes:

- `dist/unwall_this_page-<version>.zip` for Firefox. To load it, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and pick `src/manifest.json` or the zip.
- `dist/chrome/` and `dist/unwall_this_page-<version>-chrome.zip` for Chrome (and Edge, Brave and other Chromium browsers). To load it, open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and pick `dist/chrome`.

**With Node.** Run these:

```sh
npm install
npm start              # launches a clean Firefox profile with the extension and live reload
npm run start:chrome   # builds dist/chrome and launches a clean Chrome profile with it (no live reload)
npm run lint           # runs the AMO linter
npm run build          # writes both packages to dist/ (or build:firefox / build:chrome)
```

## Chrome differences

The source is shared. `scripts/build-chrome.mjs` copies `src/` and rewrites the manifest for Chrome:

- `background.scripts` becomes `background.service_worker` (Chrome MV3 has no event pages).
- The SVG icon is swapped for the PNGs, since Chrome doesn't accept SVG icons.
- `browser_specific_settings` (Firefox-only) is removed, and `minimum_chrome_version` is set to 123.

The scripts use the `browser` namespace; on Chrome they alias it to `chrome` (`globalThis.browser ??= globalThis.chrome`). Chrome's MV3 APIs return promises, so the code is the same.

`scripts/build.ps1` does the same manifest rewrite in PowerShell. If you change one, change the other. If you change `icon.svg`, re-render the PNGs.

Stable (release) Firefox only installs signed extensions permanently. Unsigned builds work as temporary add-ons, or in Developer Edition or Nightly with `xpinstall.signatures.required = false`.

## CI and release pipeline

The `.github/workflows/extension.yml` workflow has three jobs:

1. **Every push and PR**: runs `web-ext lint`, builds both packages, and uploads the unsigned Firefox zip and the Chrome zip as workflow artifacts.
2. **Tags `v*`**: checks that the tag matches `manifest.json`'s version, signs the Firefox extension with AMO through `web-ext sign`, and attaches the signed `.xpi` and the Chrome zip to a GitHub Release.
3. **Tags `v*`, optional**: uploads the Chrome zip to the Chrome Web Store and submits it for review. It runs only when the repo variable `CWS_PUBLISH` is `true`.

One-time setup:

1. Change `browser_specific_settings.gecko.id` in `src/manifest.json` to an ID you own, for example `unwall-this-page@yourdomain`. It must never change after the first signing.
2. Create AMO API credentials at https://addons.mozilla.org/developers/addon/api/key/.
3. Add them to the GitHub repo as the secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`.
4. Optional: set the repo variable `AMO_CHANNEL` to `listed` to publish on addons.mozilla.org. The default, `unlisted`, makes AMO sign the extension for self-distribution and returns the `.xpi` right away. Listed submissions go through AMO review and don't return a signed file to attach. They also need listing metadata the first time: see `web-ext sign --amo-metadata`.

Chrome Web Store setup (only for job 3):

1. Register as a Chrome Web Store developer (one-time fee) and create the item once by hand: upload `dist/*-chrome.zip` in the [developer dashboard](https://chrome.google.com/webstore/devconsole), and fill in the listing and privacy tabs. The store listing needs a 128×128 icon and at least one 1280×800 or 640×400 screenshot.
2. Get API credentials (OAuth client ID, client secret and refresh token) by following the [chrome-webstore-upload guide](https://github.com/fregante/chrome-webstore-upload-keys).
3. Add them to the GitHub repo as the secrets `CWS_EXTENSION_ID` (the item ID from the dashboard), `CWS_CLIENT_ID`, `CWS_CLIENT_SECRET` and `CWS_REFRESH_TOKEN`.
4. Set the repo variable `CWS_PUBLISH` to `true`.

To release, run these:

```sh
# bump "version" in src/manifest.json first, e.g. 1.0.1
git commit -am "Release 1.0.1"
git tag v1.0.1
git push --follow-tags
```

Once you have run `npm install` locally, commit `package-lock.json`. You can then switch the workflow to `npm ci` and add `cache: npm` to `setup-node`.
