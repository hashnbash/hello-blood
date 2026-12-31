import type { Chapter } from './model.ts'

export const concurrency: Chapter = {
  title: 'Structured concurrency',
  lessons: [
    {
      id: 'task-scopes',
      title: 'Scoped tasks',
      keywords: 'scope fork join async threads',
      body: [
        '`kit_parts` needs the `Tasks` service. `main` supplies `PoolTasks`, which runs on one thread in WebAssembly.',
        '`fork` starts a child task. Inside it, `all` counts bolts and nuts in two tasks and returns the counts in the order written.',
        '`join_ok()` gets the result of a task that declares no errors. `scope` waits for all children before exiting.',
      ],
      challenge: 'Change `kits` to count 50 parts and 5 labels.',
      hint: 'Each kit needs one label and ten parts: six bolts plus four nuts.',
      reference: 'docs/guide/concurrency.md#scoped-tasks',
      example: { edit: { kits: '5' }, initial: '30 parts, 3 labels', target: '50 parts, 5 labels' },
    },
    {
      id: 'parallel-map',
      title: 'Parallel mapping',
      keywords: 'par_map',
      body: [
        '`par_map` applies a function to each quantity. The costs come back in the same order as the quantities, even if the tasks finish out of order.',
        '`PoolTasks` can use multiple threads on your machine. Here, WebAssembly runs the work on one thread.',
      ],
      challenge: 'Change `price` so the costs are 20, 5 and 10.',
      hint: 'The middle order has one item, so its cost is the price of one item.',
      reference: 'docs/guide/concurrency.md#parallel-cpu-work',
      example: { edit: { price: '5' }, initial: 'Costs: 12, 3, 6', target: 'Costs: 20, 5, 10' },
    },
    {
      id: 'mutex',
      title: 'Sharing state with a mutex',
      body: [
        'The child task and its parent both add to the stock. A mutex lets only one task change a value at a time.',
        '`stock.with` locks the stock for the duration of the update.',
        'After both updates, `into_inner()` consumes the mutex and returns the final count.',
      ],
      challenge: 'Change `delivery` so the final stock is 25.',
      hint: 'The stock starts at 10, and the parent adds 3.',
      reference: 'docs/guide/concurrency.md#atomics-mutex-shared',
      example: { edit: { delivery: '12' }, initial: 'In stock: 18', target: 'In stock: 25' },
    },
    {
      id: 'channels',
      title: 'Bounded channels',
      body: [
        'A `Channel` delivers items in send order. A positive `capacity` limits the queue. Zero removes the limit.',
        '`try_send` returns immediately. With one slot, 10 fits and sending 20 fails.',
        'After `close()`, `try_recv` can still read 10. The next read fails, so `.ok() ?? 0` supplies zero.',
      ],
      challenge: 'Choose a `capacity` that lets both sends succeed.',
      hint: 'Both sends happen before either read, so both items need room at once.',
      reference: 'docs/guide/concurrency.md#channels',
      example: {
        edit: { capacity: '2' },
        initial: 'Accepted: true, false\nRead: 10, 0',
        target: 'Accepted: true, true\nRead: 10, 20',
        max: { capacity: 8 },
      },
    },
    {
      id: 'races',
      title: 'Racing tasks',
      body: [
        '`race` takes the first result or failure, requests cancellation of the other tasks, then waits for them to exit.',
        '`fiber_seed(seed)` makes the schedule repeatable. `fiber_now()` reads simulated time in nanoseconds.',
        'The assertions check that the price was 7 and the race ended after 2 milliseconds.',
      ],
      challenge: 'Change `quote(5, 9)` to `quote(1, 9)`. Update the expected price and elapsed time, then run the test.',
      hint: 'The first argument is the delay in milliseconds. One millisecond is `1_000_000` nanoseconds.',
      reference: 'std/tasks_det_tests.blood#L442-L465',
      example: { action: 'test' },
    },
    {
      id: 'timeouts',
      title: 'Task deadlines',
      keywords: 'with_timeout cancellation',
      body: [
        'At the deadline, `with_timeout` requests cancellation and waits for the task to exit. Here, cancellation wakes `sleep`.',
        '`catch` turns `Timeout` into `.None`. `_ => ?` passes other errors to the caller.',
        'The first quote takes 5 milliseconds, so the 3-millisecond deadline cuts it short. The second arrives in 2.',
      ],
      challenge: 'Raise the deadline in `millis(3)` to 4 milliseconds. Update the first test’s expected time and run both tests.',
      hint: 'The first quote still times out. Replace `3_000_000` with the new deadline in nanoseconds.',
      reference: 'compiler/drive/with_timeout_e2e_tests.blood#L43-L90',
      example: { action: 'test' },
    },
  ],
}
