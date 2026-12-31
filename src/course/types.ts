import type { Chapter } from './model.ts'

export const types: Chapter = {
  title: 'Functions, types and traits',
  lessons: [
    {
      id: 'closures',
      title: 'Closures',
      body: [
        'A closure is a function that can use values from the surrounding code.',
        'In `{ n => n >= limit }`, each score becomes `n`. `filter` keeps the score if the comparison is true.',
        '`map` turns the scores into strings. `join` separates them with commas.',
      ],
      challenge: 'Choose a `limit` that keeps only 8 and 10.',
      hint: 'Exclude 6 but include 8. The comparison allows equality.',
      reference: 'skills/blood/references/language.md#closures',
      example: { edit: { limit: '7' }, initial: '6, 8, 10', target: '8, 10' },
    },
    {
      id: 'callbacks',
      title: 'Callbacks',
      body: [
        'A callback is a function passed to another function. `step: u64 -> u64` takes a number and returns a number.',
        '`twice` calls `step` with 4, then with the first result. The closure adds `bonus` each time: 4 → 7 → 10.',
      ],
      challenge: 'Set `bonus` to print `Score: 18`.',
      hint: 'Subtract the starting score of 4, then split the increase across two calls.',
      reference: 'skills/blood/references/language.md?plain=1#L331-L358',
      example: { edit: { bonus: '7' }, initial: 'Score: 10', target: 'Score: 18' },
    },
    {
      id: 'generics',
      title: 'Generics and bounds',
      body: [
        '`same` compares numbers or text. Its type parameter `T` stands for the type of both inputs.',
        '`T: Eq` puts a requirement on that type, called a bound. It must support equality (`==`).',
        'Blood infers the type from each call: `u64` for 5 and 7, `str` for the two strings.',
      ],
      challenge: 'Change `guess` so the number comparison also returns `true`.',
      hint: 'The word comparison already passes. Use the value stored in `secret`.',
      reference: 'docs/guide/language.md#generics--traits',
      example: { edit: { guess: '7' }, initial: 'Number: false, word: true', target: 'Number: true, word: true' },
    },
    {
      id: 'traits',
      title: 'Implementing a trait',
      keywords: 'impl self',
      body: [
        'A trait lists what a type must do. `Billable` requires a `cents` method. `Self` stands for the type implementing it.',
        '`impl Billable for Ride` defines how a `Ride` calculates its fare. Other types can supply their own calculation.',
        '`ride.cents()` uses the `Ride` method: 125 cents plus 25 per stop, or 200 for three stops.',
      ],
      challenge: 'Set `stops` so the fare is exactly 250 cents.',
      hint: 'Subtract the 125-cent base fare from 250, then divide by 25.',
      reference: 'std/meta/dispatch_tests.blood#L16-L42',
      example: { edit: { stops: '5' }, initial: 'Fare: 200 cents', target: 'Fare: 250 cents' },
    },
    {
      id: 'derives',
      title: 'Deriving Eq and Show',
      body: [
        '`@derive(Eq, Show)` asks Blood to generate two trait implementations for `Role`.',
        '`Eq` compares the variant and its data. Both roles are `Member`, but their IDs differ: 17 and 42.',
        '`Show` lets `$role` print the variant and member ID.',
      ],
      challenge: 'Set `id` so the roles match and the report says `allowed: true`.',
      hint: 'Both roles are already `Member`. Match the ID stored in `expected`.',
      reference: 'skills/blood/examples/tour.blood#L13-L26',
      example: {
        edit: { id: '42' },
        initial: 'Role.Member { id: 17 }, allowed: false',
        target: 'Role.Member { id: 42 }, allowed: true',
      },
    },
    {
      id: 'refinements',
      title: 'Refinement types',
      body: [
        'A refinement type adds a rule to an existing type. `where self <= 100` limits `Percent` to whole numbers from 0 to 100.',
        '`Percent.check(reading)` returns `.None` for 105 or `.Some(level)` for a valid reading.',
        '`missing` can then safely subtract the level from 100.',
      ],
      challenge: 'Set `reading` so the battery report says `15% to full`.',
      hint: 'Subtract 15 from the full charge of 100 to find the reading.',
      reference: 'skills/blood/references/language.md?plain=1#L176-L179',
      example: { edit: { reading: '85' }, initial: 'Invalid percentage', target: '15% to full' },
    },
    {
      id: 'boxes',
      title: 'Recursive types with Box',
      body: [
        'A `Stop` containing another `Stop` directly would have no finite size. `Box<Stop>` holds a fixed-size pointer to a stop stored separately.',
        '`Box.new` takes ownership of the last stop. `next.view()` borrows it for the next call to `duration`.',
        '`.None` ends the route. The total is 4 + 6 = 10 minutes.',
      ],
      challenge: 'Set `first` so the whole route takes 15 minutes.',
      hint: 'The last stop still takes 6 minutes. Subtract that from 15.',
      reference: 'skills/blood/references/language.md?plain=1#L172-L175',
      example: { edit: { first: '9' }, initial: 'Route: 10 minutes', target: 'Route: 15 minutes' },
    },
  ],
}
