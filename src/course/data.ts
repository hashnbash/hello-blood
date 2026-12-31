import type { Chapter } from './model.ts'

export const data: Chapter = {
  title: 'Modeling data',
  lessons: [
    {
      id: 'tuples',
      title: 'Tuples',
      body: [
        'A tuple groups values in a fixed order. `(u64, u64)` is a pair of whole numbers.',
        '`split_time` returns whole minutes with `/` and leftover seconds with `%`.',
        '`let (minutes, seconds)` names both values in the order they were returned.',
      ],
      challenge: 'What `duration` in seconds prints `3 min 15 sec`?',
      hint: 'Multiply the number of whole minutes by 60, then add the leftover seconds.',
      reference: 'skills/blood/references/language.md?plain=1#L187',
      example: { edit: { duration: '195' }, initial: '2 min 5 sec', target: '3 min 15 sec' },
    },
    {
      id: 'structs',
      title: 'Structs',
      body: [
        'A `struct` groups named fields. A `Book` has a title and a page count.',
        '`Book { title }` uses the local `title` and defaults `pages` to 0.',
        '`Book { pages, ..draft }` sets `pages` and takes the other fields from `draft`. Read a field with a dot: `book.title`.',
      ],
      challenge: 'Set `title` to `Orbit` and `pages` to 240.',
      hint: 'Trace the finished book: its page count comes from `pages`, and its title comes from `draft`.',
      reference: 'skills/blood/references/language.md?plain=1#L153-L170',
      example: { edit: { title: 'Orbit', pages: '240' }, initial: 'Atlas: 96 pages', target: 'Orbit: 240 pages' },
    },
    {
      id: 'labels',
      title: 'Labeled arguments',
      body: [
        'A label in a call fills a struct field. `list("Books", offset: skip)` builds a `Page` for the second argument.',
        'The label `offset` sets how many books to skip. The other field, `limit`, keeps its default of 10.',
      ],
      challenge: 'Change `skip` to list books 21 through 30.',
      hint: 'The first book is number 1. Skip the first two pages of 10.',
      reference: 'docs/guide/examples_tests.blood#L22-L31',
      example: { edit: { skip: '20' }, initial: 'Books 6–15', target: 'Books 21–30' },
    },
    {
      id: 'methods',
      title: 'Methods',
      body: [
        'A method is a function you can call on a value. `hits.add(step)` calls `Counter.add` with `hits` as its first argument.',
        '`mut` on that first parameter lets `add` update the counter’s `count` field.',
      ],
      challenge: 'Choose a `step` that makes the counter print `Count: 14`.',
      hint: 'The count starts at zero. Each of the two calls adds the same amount.',
      reference: 'docs/guide/language.md#definitions--visibility',
      example: { edit: { step: '7' }, initial: 'Count: 6', target: 'Count: 14' },
    },
    {
      id: 'enums',
      title: 'Enums',
      keywords: 'variants',
      body: [
        'An `enum` defines a fixed set of choices called variants. `Delivery` can be `.Waiting` or `.Moving(minutes)`.',
        'Only `.Moving` carries a time estimate. The `match` in `describe` handles both variants and names the estimate `m` in the moving branch.',
      ],
      challenge: 'Change `sent` and `minutes` to print `Arrives in 12 min`.',
      hint: 'Follow the `if`: the estimate is used only when the delivery is `.Moving`.',
      reference: 'skills/blood/examples/tour.blood#L31-L47',
      example: { edit: { sent: 'true', minutes: '12' }, initial: 'Waiting', target: 'Arrives in 12 min' },
    },
    {
      id: 'patterns',
      title: 'Pattern matching',
      keywords: 'guards',
      body: [
        '`match` runs the first branch that fits. It must cover every possible case.',
        '`.Sale(price)` extracts the price. The `if` condition, called a guard, checks whether the sale qualifies for free shipping.',
        'The other branches use `_` to ignore the amount.',
      ],
      challenge: 'Set `amount` and `refund` to get `Free shipping`.',
      hint: 'Only sales reach the price check. The `>=` comparison includes the cutoff.',
      reference: 'docs/guide/language.md#pattern-matching',
      example: { edit: { amount: '50', refund: 'false' }, initial: 'Standard shipping', target: 'Free shipping' },
    },
  ],
}
