import type { Chapter } from './model.ts'

export const control: Chapter = {
  title: 'Control flow',
  lessons: [
    {
      id: 'conditions',
      title: 'If expressions',
      keywords: 'else conditional branching',
      body: [
        'An `if` expression can return a value. Here, it sets `fare` to `"Child"` or `"Adult"`.',
        'Both branches return the same type: a string. Only one runs.',
        'At age 12, `age < 12` is false, so the `else` branch runs.',
      ],
      challenge: 'Choose an `age` that prints `Child fare`.',
      hint: 'The comparison excludes 12. Try one year younger.',
      reference: 'skills/blood/references/language.md#control-flow',
      example: { edit: { age: '11' }, initial: 'Adult fare', target: 'Child fare' },
    },
    {
      id: 'ranges',
      title: 'For loops',
      body: [
        '`for` runs once for each number in the range.',
        '`0..days` stops before `days`. For three days, `day` is 0, 1, then 2. Use `..=` to include the endpoint.',
        'Each pass adds `day + 1` pages: 1 + 2 + 3 = 6.',
      ],
      challenge: 'How many `days` does it take to read 15 pages?',
      hint: 'Start at 6 pages after day 3. Add 4 for day 4, then keep counting.',
      reference: 'docs/guide/language.md#loops',
      example: { edit: { days: '5' }, initial: '6 pages', target: '15 pages', max: { days: 10000 } },
    },
    {
      id: 'while',
      title: 'While loops',
      body: [
        'Each fold doubles the number of paper layers.',
        '`while` checks `layers < goal` before each fold. The loop stops as soon as the condition is false.',
        'With a goal of 8, three folds give 1 → 2 → 4 → 8 layers.',
      ],
      challenge: 'Choose a `goal` that takes exactly four folds.',
      hint: 'Try a goal just above 8. The next fold doubles the whole stack.',
      reference: 'skills/blood/examples/idioms.blood#L49-L58',
      example: { edit: { goal: '9' }, initial: '3 folds: 8 layers', target: '4 folds: 16 layers' },
    },
    {
      id: 'break-continue',
      title: 'Break and continue',
      body: [
        'Find the first even seat at or after `start`.',
        'Odd numbers leave a remainder when divided by 2. If `seat % 2 != 0`, `continue` skips to the next seat.',
        '`break` ends the search at the first match. If none qualifies, `found` stays 0.',
      ],
      challenge: 'Change `start` so the program prints `Seat: 0`.',
      hint: 'Seat 12 is the last even seat. Start just beyond it.',
      reference: 'compiler/own/for_mut_tests.blood#L46-L57',
      example: { edit: { start: '13' }, initial: 'Seat: 6', target: 'Seat: 0' },
    },
    {
      id: 'loop-state',
      title: 'Loop state',
      keywords: 'loop fibonacci',
      body: [
        'Each Fibonacci number is the sum of the previous two. `loop` tracks the pair and its position.',
        '`continue(i + 1, b, a + b)` updates all three values together: (0, 1) → (1, 1) → (1, 2).',
        'When `i == n`, `break a` returns the first number in the pair.',
      ],
      challenge: 'Set `index` to 10. Which Fibonacci number does the loop return?',
      hint: 'At index 8 the pair is (21, 34). Advance twice and read the first number.',
      reference: 'skills/blood/examples/tour.blood#L59-L63',
      example: { edit: { index: '10' }, initial: '5', target: '55', max: { index: 90 } },
    },
    {
      id: 'recursion',
      title: 'Recursion',
      body: [
        'A recursive function calls itself. `digit_sum` removes one digit per call.',
        'For 253, `n % 10` gives 3 and `n / 10` gives 25. The next call handles 25.',
        'At a single digit, `return n` stops the recursion. The sum is 3 + 5 + 2 = 10.',
      ],
      challenge: 'Find a `value` whose digits add up to 18.',
      hint: 'Try three equal digits. Divide 18 by 3.',
      reference: 'compiler/drive/recursive_closure_e2e_tests.blood#L28-L37',
      example: { edit: { value: '567' }, initial: 'Digit sum: 10', target: 'Digit sum: 18' },
    },
  ],
}
