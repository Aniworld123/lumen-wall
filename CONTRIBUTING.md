# Contributing to LumenWall

Thanks for helping! This project is small and intentionally dependency-light, so please keep it that way.

## Ground rules

1. **No bundler.** The renderer is plain JavaScript loaded with `<script>` tags. If you need a new
   module, add a file under `src/renderer/js/` and attach its API to `window.LW`.
2. **Bilingual by default.** Every new UI string goes into *both* `en` and `vi` blocks in
   `src/renderer/js/i18n.js`, then referenced through `data-i18n` or `t('key')`.
3. **Content stays in the compositor.** All drawing belongs in `src/renderer/js/compositor.js` so the
   live preview and the output windows can never diverge.
4. **Main process is trusted, renderer is not.** Anything touching the filesystem, displays or the
   network goes through `src/main/preload.js` (contextBridge), never `nodeIntegration`.

## Before you open a PR

```bash
npm install
npm run verify     # syntax + asset + smoke tests (19 checks)
```

Add a check to `scripts/smoke-test.js` when you add a feature that the UI can reach.

## Commit style

Short imperative subject lines: `add countdown end text`, `fix pixel-perfect scaling on 4K`.

## Branding

The project is independent and must stay that way: do not reference commercial software products,
logos or trademarks — neither in code, docs, screenshots, commit messages nor the repository
description. Describe features instead ("multi-display output", "layered scenes", …).
`npm run check` fails the build if such a reference appears.
