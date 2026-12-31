import type { Chapter } from './model.ts'

export const tools: Chapter = {
  title: 'Packages and tools',
  lessons: [
    {
      id: 'namespaces',
      title: 'Namespaces and constants',
      keywords: 'pub priv visibility comments',
      body: [
        '`trail.TRIP_KM` uses a dot to name a constant in another namespace. Blood needs no imports.',
        '`const` names a fixed value. `pub` exports it; `priv` keeps it private.',
        '`//` starts a comment. Here it explains why a round trip doubles the distance.',
      ],
      challenge: 'Change `trips` to print `Distance: 18 km`.',
      hint: 'Each round trip is 6 km.',
      reference: 'skills/blood/references/language.md#a-file-a-namespace-a-definition',
      example: { edit: { trips: '3' }, initial: 'Distance: 12 km', target: 'Distance: 18 km' },
    },
    {
      id: 'packages',
      title: 'Multi-file packages',
      body: [
        '`package.blood` describes a package. Its `entry` tells `blood run` where to start: `welcome.main`.',
        '`main.blood` calls `welcome.greetings.format` in `greetings.blood`. Only the public function is visible to the caller. `priv fn salutation` stays private.',
      ],
      challenge: 'Open `greetings.blood`, change `pub fn format` to `priv fn format` and press **Run**. Why does the call fail?',
      hint: 'Select the file and line in Output to see the call. Restore `pub fn format` in `greetings.blood` and run again.',
      reference: 'docs/guide/packages.md#manifest-packageblood',
      example: { action: 'package', files: ['greetings.blood'] },
    },
    {
      id: 'cli',
      title: 'Command-line settings',
      keywords: 'environment variables env arguments',
      body: [
        'Choose a report region when you run the tool. `Env.arg(0)` reads the first argument after `--`.',
        'If it’s missing, `??` tries `Env.var("REPORT_REGION")`. If that’s missing too, the program uses `"local"`.',
      ],
      challenge: 'Clear `west` from **Argument**. Leave `REPORT_REGION` set to east and press **Run**. Which region appears?',
      hint: 'A blank field leaves that setting out. Clear `REPORT_REGION` too to see the default.',
      reference: 'std/sys/host.blood#L7-L24',
      example: { action: 'run', args: 'west' },
    },
    {
      id: 'benchmarks',
      title: 'Benchmarks',
      body: [
        '`total_cost` adds 1 through `n`. **Loop** adds each number. **Formula** computes `n * (n + 1) / 2`.',
        'Locally, `blood bench` uses `b.step()` to repeat the calculation for 4096. `black_box()` helps keep the compiler from skipping it.',
        'The browser times 10 batches with slightly different inputs. Output shows the median time per call.',
      ],
      challenge: 'Select **Loop** and press **Run**. Switch to **Formula** and run again. Compare the times in nanoseconds per call.',
      hint: 'The formula pairs the first and last numbers. Both versions should print `8390656` for 4096.',
      reference: 'docs/guide/perf.md#benchmarks',
      example: { action: 'bench' },
    },
    {
      id: 'webassembly',
      title: 'WebAssembly',
      keywords: 'wasm wasi web assembly',
      body: [
        'In a package, `blood build --target wasm32-wasip1` produces a WebAssembly file. WASI lets the browser supply the output stream that `Stdio` writes to.',
        '`rgba_bytes` calculates the space an image would need. Each pixel takes four bytes: red, green, blue and alpha.',
        '`(bytes + 1023) / 1024` rounds up to whole kibibytes (KiB).',
      ],
      challenge: 'At 64 pixels high, what `width` gives exactly 24,576 bytes?',
      hint: 'Each column has 64 pixels at four bytes each. Divide 24,576 by the bytes per column.',
      reference: 'docs/guide/ffi.md#webassembly',
      example: { edit: { width: '96' }, initial: '16384 bytes (16 KiB)', target: '24576 bytes (24 KiB)', max: { width: 4096 } },
    },
  ],
}
