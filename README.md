# Hello Blood

[Browse all lessons](https://hello-blood.hashnbash.com/) · [Start with Hello, Blood 🩸](https://hello-blood.hashnbash.com/lessons/hello-blood)

An interactive course for [Blood 0.0.28](https://github.com/anomalyco/blood/tree/v0.0.28). The [lesson index](src/course/index.ts) groups 75 lessons into 12 chapters, from **Hello, Blood 🩸** through ownership, services, testing, concurrency and small projects.

Search by concept or lesson number, or open a lesson directly at `/lessons/<id>`. Every example runs in the browser. Progress and drafts stay in local storage, with an in-memory fallback until reload. There are no accounts, analytics or server-side code execution.

## Run the site

Use Node.js 22.19.0 or newer and npm. The repository includes the compiled assets, so local development and deployment builds do not need a Blood installation.

```sh
npm ci
npm run dev
```

## Running Blood

| Mode | How it works |
| --- | --- |
| Guided | 67 lessons use small `wasm32-wasip1` modules compiled from the [lesson sources](lessons/). Underlined values are typed inputs. The worker passes them to the program through standard input. |
| Edit source | Edit an entire program. The first **Run** loads roughly 8 MB of compressed assets: Blood’s checker and virtual machine compiled to WebAssembly, plus a subset of the standard library. Source and guided edits are saved separately. |
| Tests | The five testing exercises use Blood’s test dispatcher. Failures include the test name and available assertion details. Seeded tests run up to eight seeds each. A failing property can produce a command to replay the recorded choices locally. |
| Packages | Edit `main.blood` and `greetings.blood` together. The checker enforces visibility between files. The read-only `package.blood` selects `welcome.main` as the entry point. |
| Command line | `std.sys.Env.Test` supplies the argument and `REPORT_REGION`. A blank input omits that setting. The program has no access to the host environment. |
| Benchmarks | **Loop** and **Formula** run separately compiled implementations. The worker warms up each module, checks its results and measures ten batches with `performance.now()`. Compare medians on the same device. |

**Copy** copies the open file. **Download** saves the current program or a ZIP containing the package and its manifest. **Reset code** restores the current file. In the help dialog, **Reset progress and edits** clears all lesson drafts and completion marks in this browser.

### Browser limits

Each run starts with fresh WebAssembly memory and streams inside a worker. The checker imports only WASI `fd_read`, `fd_write` and `proc_exit`. It checks learner code as a user package with native foreign calls disabled. Files, clocks and other simulated services run in memory.

- The source runner accepts 16 KiB of UTF-8 input across files, including the CLI settings wrapper. Output is limited to 64 KiB.
- The runner displays standard output and standard error separately. Source mode starts with empty standard input. Use `std.sys.Stdio.Capture` to supply input, as in [Standard streams](lessons/standard-streams.blood). Blood’s WebAssembly target keeps `dbg` silent; use `std.sys.Stdio.eprintln` to print diagnostics.
- Programs get up to one million virtual machine steps and a 4 MiB guest heap. Tests have a limit of 16 declarations, 200,000 steps, 8,192 allocations and 4 MiB per case.
- The compiler’s WebAssembly memory is capped at 384 MiB. A source run times out after 20 seconds, separate from the download timeout. **Stop** terminates the worker.
- Source mode needs a browser with WebAssembly, Web Workers and gzip `DecompressionStream`. For unsupported library APIs, host services, larger inputs or native timings, download the example and follow **Run locally**.

## Verify changes

```sh
npm run check                  # TypeScript, course data and fast WebAssembly tests
npm run check:runtime          # Compile and run starters, solutions, failures and limits
npx playwright install chromium firefox webkit
npm run test:e2e               # Build, start Wrangler locally and exercise the full course
```

Playwright covers desktop Chromium and Firefox, mobile WebKit, keyboard navigation, persistence, downloads, offline reruns and automated accessibility checks.

## Rebuild the Blood assets

[Install Blood](https://github.com/anomalyco/blood/tree/v0.0.28#get-started) with `--version 0.0.28`. Check `blood --version`. WebAssembly builds require Clang with the `wasm32` backend and `wasm-ld` (on macOS, `brew install llvm lld`). Set `BLOOD_CC` and `BLOOD_WASM_LD` if the tools are outside `PATH`. See [Blood’s target requirements](https://github.com/anomalyco/blood/blob/v0.0.28/docs/targets.md).

```sh
npm run compile                             # All lessons, CLI and benchmarks
npm run compile -- hello-blood arithmetic   # Selected lesson IDs
npm run compile -- --chapter basics         # One chapter module
npm run compile:runtime                     # Rebuild the browser compiler and library
```

The [lesson build](scripts/compile.ts) checks and lints each package, compares guided outputs on the host and in WebAssembly, runs the local tool commands and writes the compiled modules. Changing lesson text in [`src/course/`](src/course/) does not require recompilation.

The [runtime build](scripts/runtime.ts) uses `tar`, `patch`, a POSIX shell and a temporary build directory. It verifies the SHA-256 digest of the pinned upstream source archive, applies the [runtime changes](runtime/), builds a native dependency collector, selects the [library declarations](scripts/library.ts) and builds the browser engine. For an offline build, pass the same GitHub API tarball as `npm run compile:runtime -- <archive.tar.gz>`. Rebuild the engine when the runtime changes or a lesson needs an additional library API.

## Cloudflare Workers

The site serves `dist/` using Workers Static Assets. [Vite](vite.config.ts) generates an HTML page for each lesson and adds one-year cache rules for fingerprinted assets to [`public/_headers`](public/_headers). Missing lessons and assets return a 404. The build checks Cloudflare’s 100-rule limit.

```sh
npm run build
npm run preview                # Local Wrangler server
```

Publishing uses the [Cloudflare CLI](https://developers.cloudflare.com/cf/get-started/) (`cf`), which signs in separately from Wrangler. Install it with a supported Node.js version and use `cf auth whoami` to check the account. [`cloudflare.config.ts`](cloudflare.config.ts) sets the production domain and disables `workers.dev` and preview URLs. For a fork, change the Worker name and domain to ones you control.

Two Cloudflare rules apply only to `hello-blood.hashnbash.com`. A [Single Redirect](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/) upgrades HTTP to HTTPS, preserving the path and query string. A [Configuration Rule](https://developers.cloudflare.com/rules/configuration-rules/settings/#disable-real-user-monitoring-rum) disables automatic Web Analytics injection. These rules live in the zone and are separate from the Worker deployment.

```sh
cf deploy ./dist --dry-run             # Validate the current build without publishing
npm run deploy                         # Rebuild and publish to the configured domain
HELLO_BLOOD_LIVE=1 npx playwright test # Run the browser suite against that domain
```

## Licenses

See [third-party notices](public/licenses/README.md) for Blood, fonts, icons and browser dependencies.
