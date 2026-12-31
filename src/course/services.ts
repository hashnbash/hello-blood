import type { Chapter } from './model.ts'

export const services: Chapter = {
  title: 'Services and effects',
  lessons: [
    {
      id: 'services',
      title: 'Requesting a service',
      keywords: 'needs',
      body: [
        'A function declares its effects: `fails` lists possible errors, and `needs` lists required services.',
        '`theme` needs `Env` to read environment variables.',
        '`provide { std.sys.Env.Empty }` gives the block an empty environment.',
        '`Env.var("THEME")` finds no value, so `??` uses `"light"`.',
      ],
      challenge: 'Set `fallback` to display `Theme: dark` when `THEME` is missing.',
      hint: 'Look at the expression after `??`. It runs when the lookup returns `.None`.',
      reference: 'docs/guide/effects.md#services-and-provide',
      example: { edit: { fallback: 'dark' }, initial: 'Theme: light', target: 'Theme: dark' },
    },
    {
      id: 'layers',
      title: 'Services and layers',
      keywords: 'provide',
      body: [
        '`service Fare` defines what callers can ask for: `total` takes a ride count and returns the price.',
        '`layer FlatRate` defines how to calculate that price: multiply rides by the rate.',
        '`provide` selects `FlatRate(rate)` for this block. At 2 credits per ride, `Fare.total(3)` returns 6.',
      ],
      challenge: 'Set `rate` so three rides cost 12 credits.',
      hint: 'Divide the target price by the ride count passed to `Fare.total`.',
      reference: 'skills/blood/references/language.md?plain=1#L262-L272',
      example: { edit: { rate: '4' }, initial: 'Fare: 6 credits', target: 'Fare: 12 credits' },
    },
    {
      id: 'wiring',
      title: 'Wiring layers together',
      body: [
        '`Discount` provides `DiscountedFare` and needs `Fare`. It asks for the full fare, then halves it.',
        '`quote` needs only `DiscountedFare`. One `provide` supplies both layers. Blood sets up `FlatRate` first because `Discount` depends on it.',
      ],
      challenge: 'Set `rate` so the discounted fare for three rides is 9 credits.',
      hint: 'Before the discount, three rides should cost 18 credits.',
      reference: 'skills/blood/references/language.md?plain=1#L254-L256',
      example: { edit: { rate: '6' }, initial: 'Discounted fare: 3 credits', target: 'Discounted fare: 9 credits' },
    },
    {
      id: 'memory-files',
      title: 'Files in memory',
      keywords: 'filesystem memfs',
      body: [
        '`provide { std.sys.MemFs }` starts an empty filesystem in memory. The usual file operations work without touching the disk.',
        '`write_text` saves the note as `draft.txt`. `rename` changes its name to `note.txt`.',
        '`read_text` returns the contents, which `main` can print after the block ends.',
      ],
      challenge: 'Change `note` so the program prints `Saved: Pack a torch`.',
      hint: 'Renaming a file preserves its contents. Enter only the text after `Saved:`.',
      reference: 'std/test/memfs_tests.blood#L4-L19',
      example: { edit: { note: 'Pack a torch' }, initial: 'Saved: Bring a map', target: 'Saved: Pack a torch' },
    },
    {
      id: 'standard-streams',
      title: 'Standard streams',
      keywords: 'stdin stdout stderr stdio std.sys.stdio i/o input output error diagnostics read_all_bytes write_out eprintln stdio.write_out std.sys.stdio.write_out',
      body: [
        '`Stdio.Capture` supplies standard input in memory. `feed_text(input)` gives `read_name()` the text between the quotes.',
        '`read_all_bytes(512)` reads all the input or fails if it exceeds 512 bytes. `to_str()` decodes UTF-8. `trim()` removes surrounding spaces.',
        'Outside the block, `write_out` sends the greeting to standard output. `eprintln` sends the warning to standard error.',
      ],
      challenge: 'Clear `input` and press **Run**. Compare the greeting with the warning.',
      hint: 'Keep the quotes. When `name.is_empty()` is true, look under **Standard error** in Output.',
      reference: 'std/test/layers.blood#L264-L280',
      example: { edit: { input: '' }, initial: 'Hello, Ada 🩸', target: 'Hello, guest 🩸' },
    },
    {
      id: 'clocks',
      title: 'Test clocks',
      body: [
        'A test clock lets you control elapsed time. `provide { std.sys.Clock.Test }` starts it at zero.',
        '`std.time.millis(delay)` turns the delay into a duration. `advance` moves the clock forward by that amount.',
        '`Clock.now()` reads time in nanoseconds. The difference between the two readings is 3 milliseconds, or 3,000,000 nanoseconds.',
      ],
      challenge: 'Set `delay` so the output reads `Elapsed: 7000000 ns`.',
      hint: 'Divide the target by one million to convert nanoseconds to milliseconds.',
      reference: 'std/test/layers.blood#L759-L798',
      example: { edit: { delay: '7' }, initial: 'Elapsed: 3000000 ns', target: 'Elapsed: 7000000 ns' },
    },
  ],
}
