# Release checklist

## Automated deployment

- [ ] Push to `main` only after the CI workflow passes type, lint, format, simulation, release artifact, and Playwright browser checks.
- [ ] Confirm the Pages deployment job completes in the `github-pages` environment.
- [ ] Open [the live game](https://richie-rich90454.github.io/raxorinne/) and confirm the game starts and its main assets load.
- [ ] Confirm the canonical URL, social preview, [`robots.txt`](https://richie-rich90454.github.io/raxorinne/robots.txt), and [`sitemap.xml`](https://richie-rich90454.github.io/raxorinne/sitemap.xml) resolve on the deployed site.

## Repository listing

The GitHub About description uses the full 350-character allowance and names the game's modes, controls, TypeScript, WebGL 2, audio, and self-contained build. Keep its claims aligned with the README and deployed game. The repository has 20 relevant topics covering browser racing, procedural generation, WebGL, controls, Vite, and GitHub Pages.

The README social image is `docs/assets/raxorinne-home.png`, a 1200 × 630 production browser capture under 1 MB. Refresh it after a major visual change and verify that the raw GitHub image URL remains available to social preview crawlers.

## Before tagging a release

- [ ] Run `pnpm check` and `pnpm test:browser` against the production build.
- [ ] Confirm the artifact contains only `index.html`, `robots.txt`, and `sitemap.xml`.
- [ ] Update `CHANGELOG.md` with user-visible changes.
- [ ] Confirm private vulnerability reporting stays enabled.
- [ ] Create and push the release tag after the `main` deployment is healthy.

The project is licensed under AGPL-3.0-only; the full terms are in [LICENSE](../LICENSE).
