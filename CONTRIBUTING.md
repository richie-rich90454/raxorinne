# Contributing

Thanks for taking an interest in Raxorinne. Changes should preserve the existing driving, simulation, rendering, controls, and saved-data behavior unless a specific issue calls for a change.

## Set up

Use Node.js 24 or newer and pnpm 12.31.0:

```sh
pnpm install
pnpm dev
```

Before opening a pull request, run:

```sh
pnpm check
pnpm test:browser
```

Install Playwright Chromium once with `pnpm exec playwright install chromium` before running browser tests.

## Changes

- Keep gameplay logic in the existing script group that owns it.
- Avoid new runtime dependencies. The built game must stay self-contained in `dist/index.html`.
- Preserve `switchtide.1.*` storage reads when changing saved-data keys.
- Describe user-visible changes and include steps to verify them.
- Do not add generated output, browser recordings, or personal data to commits.

## Pull requests

Keep each pull request focused. Include test results and call out any change in controls, saved data, rendering, or browser requirements.
