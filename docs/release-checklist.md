# Release checklist

## Repository listing

Suggested GitHub description:

> A self-contained 3D arcade racing game for the browser, with procedural courses, four event modes, gamepad support, and synthesized audio.

Suggested topics:

- `browser-game`
- `racing-game`
- `typescript`
- `vite`
- `webgl`
- `procedural-generation`
- `web-audio`

## Hosting and social preview

The project has no production game URL yet. The production browser capture at `docs/assets/raxorinne-home.png` is 1200 × 630 and under 1 MB. Open Graph and Twitter metadata point to that public repository image.

Once hosting is chosen:

1. Add the canonical URL and sitemap entry using the final HTTPS URL.
2. Confirm the current capture still matches the hosted build; refresh it after visual changes.
3. Submit the sitemap to search tools after the page is reachable.

## Before a release

- Run `pnpm check` and `pnpm test:browser` against the production build.
- Confirm the release artifact contains only `index.html` and permitted SEO sidecars.
- Verify the GitHub repository description and topics above.
- Confirm private vulnerability reporting stays enabled.
- Add a license only after the rights holder chooses the intended terms.
