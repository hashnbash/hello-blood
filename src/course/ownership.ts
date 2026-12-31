import type { Chapter } from './model.ts'

export const ownership: Chapter = {
  title: 'Ownership and memory',
  lessons: [
    {
      id: 'borrowing',
      title: 'Shared and mutable borrows',
      keywords: 'mut mutability',
      body: [
        'A borrow gives a function temporary access to a value. Here, `main` owns the vector.',
        '`total(stock)` only reads it. Several readers can borrow it at once.',
        '`restock(mut stock, delivery)` gets exclusive access to add 3 books. The total rises from 11 to 14.',
      ],
      challenge: 'Set `delivery` to bring the stock from 11 to 20 books.',
      hint: 'Subtract the 11 books already on the shelves from the target of 20.',
      reference: 'docs/guide/ownership.md#call-sites',
      example: { edit: { delivery: '9' }, initial: 'Stock: 11 -> 14', target: 'Stock: 11 -> 20' },
    },
    {
      id: 'moves',
      title: 'Moving ownership',
      body: [
        '`inbox.push(move subject)` transfers ownership of the string to `inbox` without copying its bytes.',
        'You can read the text from `inbox[0]`. To read `subject` again, you’d first have to give it a new value.',
      ],
      challenge: 'Change `subject` so the program prints `Inbox: Ready`.',
      hint: 'Edit the quoted text assigned to `subject`; `push` puts that text in the inbox.',
      reference: 'docs/guide/ownership.md#call-sites',
      example: { edit: { subject: 'Ready' }, initial: 'Inbox: Draft', target: 'Inbox: Ready' },
    },
    {
      id: 'copy-and-clone',
      title: 'Copying and cloning',
      body: [
        '`@derive(Copy)` lets `let next = page` copy the struct. Every field must support copying.',
        'Changing `next.number` leaves `page.number` alone.',
        'For a string, use `.clone()` to make a separate copy. Adding a word to `caption` leaves `title` unchanged.',
      ],
      challenge: 'Set `number` to put `Trail` on page 9 and `Trail map` on 10.',
      hint: 'Both pages start with the same number. Only `next.number` goes up by one.',
      reference: 'skills/blood/references/language.md?plain=1#L119-L139',
      example: { edit: { number: '9' }, initial: '4: Trail\n5: Trail map', target: '9: Trail\n10: Trail map' },
    },
    {
      id: 'iteration',
      title: 'Iterating over a vector',
      body: [
        '`in numbers` borrows each number to calculate the starting total, 12.',
        '`in mut numbers` edits the elements in place: 2, 4, 6 become 4, 6, 8.',
        '`in move numbers` consumes the vector as it adds up the new values. You can’t use the vector afterward.',
      ],
      challenge: 'Set `adjustment` to print `Total: 12 -> 27`.',
      hint: 'Split the increase of 15 equally across three numbers.',
      reference: 'docs/guide/language.md#loops',
      example: { edit: { adjustment: '5' }, initial: 'Total: 12 -> 18', target: 'Total: 12 -> 27' },
    },
    {
      id: 'views',
      title: 'Views and last use',
      body: [
        '`label[..end]` borrows the first `end` bytes as a `view str`. It copies no text.',
        'Each letter in `ORANGE` takes one byte. Cutting through a multibyte character like € would trap.',
        'Printing `prefix` ends the borrow at its last use. Now `label.push` can change the string.',
      ],
      challenge: 'Set `width` to print `ORANG` before `ORANGE juice`.',
      hint: 'Count the bytes before `E`. The slice stops just before its end offset.',
      reference: 'docs/guide/ownership.md?plain=1#L3-L8',
      example: { edit: { width: '5' }, initial: 'ORA\nORANGE juice', target: 'ORANG\nORANGE juice' },
    },
    {
      id: 'linear-values',
      title: 'Linear values',
      keywords: 'shared release',
      body: [
        'A `Shared` handle gives access to a shared value. It’s **linear**: every path must release it exactly once.',
        '`strong_count()` counts the handles still in use.',
        '`defer` calls `Shared.release` at the end of each block. The last release frees the value.',
      ],
      challenge: 'Toggle `share` so the program counts two live handles.',
      hint: '`original.share()` creates a second handle. The branch counts it before the deferred release.',
      reference: 'docs/guide/ownership.md#linear-types',
      example: { edit: { share: 'true' }, initial: 'Handles at check: 1', target: 'Handles at check: 2' },
    },
    {
      id: 'arenas',
      title: 'Arena storage',
      body: [
        'An arena holds temporary data. `provide` makes it available inside the block, where `std.slice.new` allocates `scratch`.',
        'The loops fill the slice with 2, 4 and 6, then add them.',
        'The block can return the sum. Blood prevents `scratch` from escaping because its storage disappears when the block ends.',
      ],
      challenge: 'Set `count` so the even numbers add up to 30.',
      hint: 'The first three numbers total 12. Keep adding the next even number.',
      reference: 'skills/blood/examples/idioms.blood#L25-L35',
      example: { edit: { count: '5' }, initial: 'Even sum: 12', target: 'Even sum: 30', max: { count: 256 } },
    },
  ],
}
