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

- Keep gameplay logic in the script group that owns it. Add a module for a cohesive subsystem when it has clear ownership, then update the ordered Vite entry and its tests.
- Avoid new runtime dependencies. The built game must stay self-contained in `dist/index.html`.
- Preserve `switchtide.1.*` storage reads when changing saved-data keys.
- Describe user-visible changes and include steps to verify them.
- Do not add generated output, browser recordings, or personal data to commits.
- Keep the built game self-contained and update its release checks when changing permitted output files or public metadata.

## Pull requests

Keep each pull request focused. Include test results and call out any change in controls, saved data, rendering, or browser requirements.

## License

Contributions are distributed under the project license, the GNU Affero General Public License v3.0 only. See [LICENSE](LICENSE).
