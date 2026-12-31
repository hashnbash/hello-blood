import type { Chapter } from './model.ts'

export const testing: Chapter = {
  title: 'Testing and verification',
  lessons: [
    {
      id: 'contracts',
      title: 'Function contracts',
      keywords: 'requires ensures',
      body: [
        'A function contract checks inputs and results. `requires sold <= stock` checks the sale before the body runs.',
        '`ensures` names the result `left` and checks `left <= stock` before returning. A failed check stops the program with a trap.',
        'Selling 4 of 12 meals leaves 8. Both checks pass.',
      ],
      challenge: 'Set `sold` so both checks pass and the program prints `5 meals left`.',
      hint: 'Start with 12 meals and subtract the 5 you want to keep.',
      reference: 'skills/blood/references/language.md?plain=1#L180-L186',
      example: { edit: { sold: '7' }, initial: '8 meals left', target: '5 meals left' },
    },
    {
      id: 'budgets',
      title: 'Step budgets',
      body: [
        'A step budget limits how much work a function can do. `@budget(max_steps: 1024)` includes the work of every function it calls.',
        '`count_seats` adds 1 + 2 + 3 for three rows. At 1,000 rows it exceeds the budget and traps.',
      ],
      challenge: 'Change `rows` to print `Seats: 15`.',
      hint: 'Add the row sizes 1, 2, 3 and so on until the total is 15.',
      reference: 'docs/guide/perf.md#budgets-and-overflow',
      example: { edit: { rows: '5' }, initial: 'Seats: 6', target: 'Seats: 15', max: { rows: 1000 } },
    },
    {
      id: 'unit-tests',
      title: 'Unit tests',
      keywords: 'test assert assertions',
      body: [
        'A `test` names a check. If an `assert` is false, `blood test` reports the test name and the mismatch.',
        'Each box holds six books. The tests cover an empty shipment, two full boxes and one extra book.',
      ],
      challenge: 'In `boxes_needed(13) == 3`, change 3 to 2. Press **Run**. What did the function return?',
      hint: 'In `3 != 2`, the actual value comes first. The extra book needs its own box.',
      reference: 'docs/guide/testing.md#tests-and-assertions',
      example: { action: 'test' },
    },
    {
      id: 'test-layers',
      title: 'Testing with substitutes',
      body: [
        '`print_note` reads a file and prints its contents. The test uses `provide` to swap in a filesystem in memory (`MemFs`) and capture the output (`Stdio.Capture`).',
        'The test writes its own note, calls `print_note` and checks the exact text it printed.',
      ],
      challenge: 'Change `Note: $note` to `Memo: $note`. Leave the assertion unchanged. Run the test and compare the strings.',
      hint: '`stdout_text()` reads what the helper wrote, including the final newline.',
      reference: 'docs/guide/testing.md#test-layers',
      example: { action: 'test', engine: 'native' },
    },
    {
      id: 'properties',
      title: 'Property tests and replay',
      keywords: 'seeds tape',
      body: [
        'A property test checks a rule across many inputs. `std.Tape` supplies repeatable choices. `t.pick(101)` picks a number from 0 through 100.',
        'Check that `boxes * 6 + loose` gives the original count and `loose < 6`.',
        'The same seed gives the same choices. On failure, the browser prints the seed and a command to replay it locally.',
      ],
      challenge: 'Replace `books % 6` with `0u64`. Run twice. Which seed fails first?',
      hint: 'Try tracing one book: zero full boxes and zero loose books give a total of zero.',
      reference: 'docs/guide/testing.md?plain=1#L10-L16',
      example: { action: 'test' },
    },
    {
      id: 'simulation',
      title: 'Simulating a retry',
      body: [
        'This delivery simulation uses a random byte to decide each attempt. Zero triggers a retry. Any other value means success.',
        '`TapeCtrl.load` sets the sequence to 0, then 1. `SimRandom` supplies one byte per call to `Random.bytes(1)`, so the second attempt always succeeds.',
      ],
      challenge: 'Change `first_draw` so the delivery succeeds on the first attempt.',
      hint: 'A nonzero byte returns the attempt number before the next draw.',
      reference: 'std/sim/env_tests.blood#L257-L284',
      example: { edit: { first_draw: '1' }, initial: 'Delivered on attempt: 2', target: 'Delivered on attempt: 1' },
    },
  ],
}
