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

The project has no production URL yet. Once hosting is chosen:

1. Add the canonical URL and sitemap entry using the final HTTPS URL.
2. Capture an actual game screen from the production build.
3. Create a 1280 × 640 social preview from that capture and keep it under 1 MB.
4. Add the public image URL to Open Graph metadata.
5. Submit the sitemap to search tools after the page is reachable.

## Before a release

- Run `pnpm check` and `pnpm test:browser` against the production build.
- Confirm the release artifact contains only `index.html` and permitted SEO sidecars.
- Set the GitHub repository description and topics above.
- Enable private vulnerability reporting after the repository is created.
- Add a license only after the rights holder chooses the intended terms.
