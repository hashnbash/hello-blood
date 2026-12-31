import type { Chapter } from './model.ts'

export const projects: Chapter = {
  title: 'Applied projects',
  lessons: [
    {
      id: 'sorting',
      title: 'Custom sorting',
      body: [
        '`sort_by` reorders the vector in place. It takes a function, called a comparator, that decides which value comes first.',
        '`a.cmp(b)` would put the smaller score first. Reversing the comparison to `b.cmp(a)` puts 10 ahead of 8.',
      ],
      challenge: 'Change `score` to make the ranking `10, 9, 8`.',
      hint: 'The vector already contains 8 and 10. The edited score takes the middle spot.',
      reference: 'std/vec.blood#L777-L784',
      example: { edit: { score: '9' }, initial: '10, 8, 6', target: '10, 9, 8' },
    },
    {
      id: 'json',
      title: 'Structs and JSON',
      body: [
        '`@derive(std.Json)` generates code to convert a `Bookmark` to and from JSON.',
        '`@std.Json(rename: "name")` tells `encode` to write the `title` field under the key `"name"`.',
        '`decode<Bookmark>` reads that key back into `title`. A field of the wrong type can cause `std.json.Bad`.',
      ],
      challenge: 'Set `page` to 42 and check both output lines.',
      hint: 'The JSON page is a number, so it appears without quotes.',
      reference: 'std/json_derive_tests.blood#L373-L391',
      example: {
        edit: { page: '42' },
        initial: '{"name":"Atlas","page":12}\nAtlas, page 12',
        target: '{"name":"Atlas","page":42}\nAtlas, page 42',
      },
    },
    {
      id: 'state-machine',
      title: 'State machines',
      body: [
        'The editor changes state as messages arrive. `update` matches each state and message together; `_ => state` leaves the state unchanged for other pairs.',
        '`Submit` starts `Saving`, and `Finished` normally moves to `Saved`. `Cancel` returns to `Editing`, where a late `Finished` has no effect.',
        '`caption` turns the final state into display text.',
      ],
      challenge: 'Set `cancel` so the final caption is `Editing` after `Finished` arrives.',
      hint: 'When cancellation is on, `Finished` arrives in `Editing` and matches the fallback `_`.',
      reference: 'docs/guide/language.md#pattern-matching',
      example: { edit: { cancel: 'true' }, initial: 'Saved', target: 'Editing' },
    },
    {
      id: 'word-count',
      title: 'Word counts',
      body: [
        '`ascii_lower_str` lowercases ASCII letters so `Rain` and `rain` count as the same word.',
        '`split_whitespace` ignores extra spaces. Punctuation stays attached, so `rain!` counts separately.',
        '`lookup(word) ?? 0` starts a new word at zero. `insert` saves the updated count in the map.',
      ],
      challenge: 'Edit `text` and `query` to print `wind: 3 of 6 words`.',
      hint: 'Add `WiNd wind` after `sun`, then search for `WIND`.',
      reference: 'skills/blood/examples/io.blood#L11-L20',
      example: { edit: { text: 'Rain wind rain sun WiNd wind', query: 'WIND' }, initial: 'rain: 2 of 4 words', target: 'wind: 3 of 6 words', max: { text: 256 } },
    },
    {
      id: 'scoreboard',
      title: 'Tournament standings',
      body: [
        '`split_once` separates each name from its score. `parse_u64` reads the points and `checked_add` checks for overflow.',
        'With an `Option` result, `try` turns failure into `.None`. `let .Some(points) = score else { continue }` skips invalid scores like `Kai=oops`.',
        '`sort_by` ranks players by total points, highest first. `then` uses the name to break ties alphabetically.',
      ],
      challenge: 'Append one entry to `log` so Ada ties Zoe at 11 points and ranks first.',
      hint: 'Ada starts with 7 points. Append `;Ada=` followed by the points she needs.',
      reference: 'skills/blood/examples/top3.blood#L6-L32',
      example: { edit: { log: 'Zoe=9;Ada=4;Zoe=2;Kai=oops;Ada=3;Kai=2;Ada=4' }, initial: '1. Zoe: 11\n2. Ada: 7\n3. Kai: 2', target: '1. Ada: 11\n2. Zoe: 11\n3. Kai: 2', max: { log: 256 } },
    },
  ],
}
