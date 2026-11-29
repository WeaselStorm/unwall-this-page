# UnWall This Page (Firefox extension)

This extension opens the current page, or any link, through [unwall.app](https://unwall.app).

It uses unwall's share endpoint, `https://unwall.app/share?url=<encoded url>`, which unwall turns into its own permalink.

## What it does

- **Toolbar button** or **Alt+Shift+U**: opens the current tab in UnWall. The button is greyed out on pages UnWall can't open: `about:`, `file:` and unwall.app itself.
- **Right-click a page**: "Open page in UnWall".
- **Right-click a link**: "Open link in UnWall". This always opens in a new tab.
- **Options** (about:addons → UnWall This Page → Preferences): choose between replacing the current tab (the default) and opening a new tab.

It asks for three permissions: `activeTab`, `contextMenus` and `storage`. It has no host permissions and runs no content scripts.

## Layout

```
src/                     extension source (this folder is what gets packaged)
  manifest.json          MV3, Firefox 128+
  background.js
  options/               options page
  icons/icon.svg
scripts/build.ps1        local build without Node (unsigned zip)
scripts/check-version.mjs  CI check that the git tag matches manifest.json
web-ext-config.mjs       web-ext settings (source dir: src, output: dist)
.github/workflows/extension.yml
```

## Local development

**Without Node.** Run `./scripts/build.ps1`. It writes `dist/unwall_this_page-<version>.zip`. To load it, open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on**, and pick `src/manifest.json` or the zip.

**With Node.** Run these:

```sh
npm install
npm start        # launches a clean Firefox profile with the extension and live reload
npm run lint     # runs the AMO linter
npm run build    # writes dist/*.zip
```

Stable (release) Firefox only installs signed extensions permanently. Unsigned builds work as temporary add-ons, or in Developer Edition or Nightly with `xpinstall.signatures.required = false`.

## CI and release pipeline

The `.github/workflows/extension.yml` workflow has two jobs:

1. **Every push and PR**: runs `web-ext lint` and `web-ext build`, then uploads the unsigned zip as a workflow artifact.
2. **Tags `v*`**: checks that the tag matches `manifest.json`'s version, signs the extension with AMO through `web-ext sign`, and attaches the signed `.xpi` to a GitHub Release.

One-time setup:

1. Change `browser_specific_settings.gecko.id` in `src/manifest.json` to an ID you own, for example `unwall-this-page@yourdomain`. It must never change after the first signing.
2. Create AMO API credentials at https://addons.mozilla.org/developers/addon/api/key/.
3. Add them to the GitHub repo as the secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET`.
4. Optional: set the repo variable `AMO_CHANNEL` to `listed` to publish on addons.mozilla.org. The default, `unlisted`, makes AMO sign the extension for self-distribution and returns the `.xpi` right away. Listed submissions go through AMO review and don't return a signed file to attach. They also need listing metadata the first time: see `web-ext sign --amo-metadata`.

To release, run these:

```sh
# bump "version" in src/manifest.json first, e.g. 1.0.1
git commit -am "Release 1.0.1"
git tag v1.0.1
git push --follow-tags
```

Once you have run `npm install` locally, commit `package-lock.json`. You can then switch the workflow to `npm ci` and add `cache: npm` to `setup-node`.
