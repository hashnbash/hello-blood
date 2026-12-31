import type { Chapter } from './model.ts'

export const failures: Chapter = {
  title: 'Handling failure',
  lessons: [
    {
      id: 'parsing',
      title: 'Parsing numbers',
      body: [
        '`std.num.parse_u64` reads a whole number from text. It fails if the text is invalid or the number won’t fit in a `u64`.',
        'The block after `??` runs only on failure. It prints a message and supplies 25. A valid `0` stays zero.',
      ],
      challenge: 'Change `input` to trigger the default page size.',
      hint: 'Use a word instead of digits. Entering 25 directly skips the fallback.',
      reference: 'std/parse.blood#L456-L458',
      example: { edit: { input: 'many' }, initial: 'Page size: 10', target: 'Using the default\nPage size: 25' },
    },
    {
      id: 'typed-errors',
      title: 'Typed errors',
      keywords: 'error fail fails',
      body: [
        '`fails` lists the errors a function can return. Here, `reserve` declares its own error type, `SoldOut`.',
        'If the request exceeds 12 seats, `fail` sends `SoldOut` to the caller before subtraction. The caller uses `catch` to turn it into a message.',
      ],
      challenge: 'Request enough `seats` to trigger `Sold out`.',
      hint: 'The comparison is `n > 12`. Does a request for exactly 12 trigger the error?',
      reference: 'skills/blood/references/language.md#failures',
      example: { edit: { seats: '13' }, initial: '8 seats left', target: 'Sold out' },
    },
    {
      id: 'propagation',
      title: 'Passing errors up',
      keywords: 'propagate ? ??',
      body: [
        '`?` passes a failure back to the caller immediately. If parsing succeeds, `subtotal` gets the count and keeps going.',
        '`subtotal` checks that the count is safe to multiply by 7. If parsing or that check fails, the caller uses `?? 0`.',
      ],
      challenge: 'Set `quantity` so the program prints `Total: 42`.',
      hint: 'Each item costs 7. Divide the target total by 7 and enter the result as digits.',
      reference: 'docs/guide/effects.md#failures---trycatch',
      example: { edit: { quantity: '6' }, initial: 'Total: 0', target: 'Total: 42' },
    },
    {
      id: 'catch',
      title: 'Catching errors',
      body: [
        '`read_size` can fail in two ways. Zero gives `Problem.Empty`. A size above 100 gives `Problem.TooLarge`.',
        '`catch` matches the error and returns a different message for each case.',
      ],
      challenge: 'Choose a `size` that prints `Maximum is 100`.',
      hint: 'Read the second check in `read_size`. Does `>` include the limit itself?',
      reference: 'docs/guide/effects.md#failures---trycatch',
      example: { edit: { size: '101' }, initial: 'Enter a size', target: 'Maximum is 100' },
    },
    {
      id: 'result',
      title: 'Storing a result',
      keywords: 'try ok err type',
      body: [
        '`try` stores the outcome of `book` in a `Result<u64, Shortfall>` so you can handle it later.',
        '`match` reads `.Ok(n)` for the number reserved or `.Err(e)` for the error. `e.available` tells you how many tickets remain.',
        'If you only need the value, `try` can also fill an `Option`. A failure becomes `.None`.',
      ],
      challenge: 'Raise `count` until the program reports how many tickets are available.',
      hint: 'Compare the request with the limit in `book`. When does it return `Shortfall`?',
      reference: 'docs/guide/effects.md?plain=1#L48-L55',
      example: { edit: { count: '7' }, initial: 'Reserved 2', target: 'Only 5 available' },
    },
    {
      id: 'cleanup',
      title: 'Deferred cleanup',
      keywords: 'defer errdefer',
      body: [
        '`defer` runs cleanup when the scope ends, even on early return or failure. The last action scheduled runs first. Traps skip cleanup.',
        '`errdefer` runs only on failure. Here it logs `rollback` when `cancel` triggers `fail`.',
        'After cleanup, `?? ()` handles `Cancelled` so `main` can print the log.',
      ],
      challenge: 'Set `cancel` to `true` and read the order of cleanup steps.',
      hint: 'Start at the `fail` line and read the scheduled actions from bottom to top.',
      reference: 'skills/blood/examples/defer.blood#L19-L25',
      example: { edit: { cancel: 'true' }, initial: 'open, close, unlock', target: 'open, rollback, close, unlock' },
    },
  ],
}
