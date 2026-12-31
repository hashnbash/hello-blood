import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readPackage, readSource } from '../../scripts/source.ts'
import { chapters } from '../../src/course/index.ts'
import { fieldsFor, withValues } from '../../src/course/model.ts'
import { programInput, type Program } from '../../src/runner/compiler.ts'
import { execute, executeWithStreams } from '../../src/runner/wasi.ts'

const module = new WebAssembly.Module(gunzipSync(readFileSync(new URL('../../src/engine/blood.bin', import.meta.url))))
const library = gunzipSync(readFileSync(new URL('../../src/engine/library.bin', import.meta.url)))
const lessons = chapters.flatMap(chapter => chapter.lessons)

function run(program: Program) {
  return execute(module, programInput(library, program))
}

function findLesson(id: string) {
  const lesson = lessons.find(lesson => lesson.id === id)
  assert(lesson, `Missing lesson: ${id}`)
  return lesson
}

function replaceOnce(source: string, before: string, after: string) {
  const index = source.indexOf(before)
  assert(index !== -1 && index === source.lastIndexOf(before), `Expected one occurrence of ${before}`)
  return source.replace(before, after)
}

for (const lesson of lessons) {
  const { id, example } = lesson
  if (!('edit' in example)) continue

  test(`${id}: compile the guided starter and solution`, () => {
    const main = readSource(lesson)
    assert.equal(run({ mode: 'program', main }), example.initial, 'Starter output')
    const edited = withValues(main, fieldsFor(main, example), example.edit)
    const result = executeWithStreams(module, programInput(library, { mode: 'program', main: edited }))
    assert.equal(result.output, example.target, 'Solution output')
    assert.equal(result.stderr, id === 'standard-streams' ? 'Missing name' : '')
  })
}

test('packages: compile both files and enforce visibility across namespaces', () => {
  const { 'main.blood': main, 'greetings.blood': greetings } = readPackage(findLesson('packages'))
  assert(main && greetings, 'Expected main.blood and greetings.blood')
  const starter = { mode: 'package', main, greetings } as const

  assert.equal(run(starter), 'Hello, Blood!')
  const privateFormat = replaceOnce(greetings, 'pub fn format(', 'priv fn format(')
  assert.throws(() => run({ ...starter, greetings: privateFormat }), /\bunbound_name\b/)
  const changedGreeting = replaceOnce(greetings, '"Hello"', '"Welcome"')
  assert.equal(run({ ...starter, greetings: changedGreeting }), 'Welcome, Blood!')
  const renamed = replaceOnce(main, 'namespace welcome', 'namespace renamed')
  assert.throws(() => run({ ...starter, main: renamed }), /package\.blood expects welcome\.main/)
  assert.equal(run({ ...starter, main: greetings, greetings: main }), 'Hello, Blood!')
  assert.equal(run({ ...starter, main: '', greetings: greetings + main }), 'Hello, Blood!')
  assert.equal(run({ ...starter, main: 'namespace other\npub fn main() {}\n' + main }), 'Hello, Blood!')
})

test('cli: argument precedence, environment fallback, and Unicode', () => {
  const main = readSource(findLesson('cli'))
  const argument = '  東日本🗺️ café 🇨🇦  '
  const region = '西日本🩸 = café ${name}'
  const cases = [
    ['west', 'east', 'west'],
    ['', 'east', 'east'],
    ['', '', 'local'],
    [argument, region, argument],
    ['', region, region],
  ]
  for (const [argument, region, expected] of cases) {
    assert.equal(run({ mode: 'cli', main, argument, region }), `Report region: ${expected}`)
  }
})

type Report = readonly (string | RegExp)[]
type Exercise = {
  pass: Report
  edits: [before: string, after: string][]
  failure?: Report
}

const unitPasses = [
  'pass unit_tests.empty shipment needs no boxes',
  'pass unit_tests.exact fit needs no extra box',
]
const exercises: Record<string, Exercise | undefined> = {
  'unit-tests': {
    pass: [...unitPasses, 'pass unit_tests.leftovers need one more box'],
    edits: [['assert boxes_needed(13) == 3', 'assert boxes_needed(13) == 2']],
    failure: [...unitPasses, 'fail unit_tests.leftovers need one more box: assertion_failed: 3 != 2'],
  },
  'test-layers': {
    pass: ['pass test_layers.prints the note from the file'],
    edits: [['"Note: $note\\n"', '"Memo: $note\\n"']],
    failure: ['fail test_layers.prints the note from the file: assertion_failed: "Memo: Bring a map\\n" != "Note: Bring a map\\n"'],
  },
  properties: {
    pass: [/^pass properties\.packing accounts for every book \([1-9]\d* seeds\)$/],
    edits: [['books % 6', '0u64']],
    failure: [
      'fail properties.packing accounts for every book (seed 0): assertion_failed: 66 != 67',
      "Replay locally: blood test --engine vm --replay 'bt1_42_properties.packing accounts for every book_0_67'",
    ],
  },
  races: {
    pass: [/^pass races\.the first quote wins \([1-9]\d* seeds\)$/],
    edits: [
      ['quote(5, 9)', 'quote(1, 9)'],
      ['assert price == 7', 'assert price == 9'],
      ['== 2_000_000', '== 1_000_000'],
    ],
  },
  timeouts: {
    pass: [
      /^pass timeouts\.a deadline limits the wait for a quote \([1-9]\d* seeds\)$/,
      /^pass timeouts\.a quick quote arrives before the deadline \([1-9]\d* seeds\)$/,
    ],
    edits: [
      ['with_timeout(std.time.millis(3))', 'with_timeout(std.time.millis(4))'],
      ['== 3_000_000', '== 4_000_000'],
    ],
  },
}

function assertReport(output: string, expected: Report) {
  const lines = output.split('\n')
  assert.equal(lines.length, expected.length, output)
  expected.forEach((line, index) => {
    if (typeof line === 'string') assert.equal(lines[index], line)
    else assert.match(lines[index], line)
  })
}

for (const lesson of lessons) {
  if (!('action' in lesson.example) || lesson.example.action !== 'test') continue

  test(`${lesson.id}: run the authored and edited tests`, () => {
    const exercise = exercises[lesson.id]
    assert(exercise, `Missing test exercise: ${lesson.id}`)
    const { pass, edits, failure } = exercise
    const main = readSource(lesson)
    assertReport(run({ mode: 'test', main }), pass)

    const edited = edits.reduce((source, [before, after]) => replaceOnce(source, before, after), main)
    if (failure) {
      assert.throws(() => run({ mode: 'test', main: edited }), (error: Error) => {
        assertReport(error.message, failure)
        return true
      })
    } else {
      assertReport(run({ mode: 'test', main: edited }), pass)
    }
  })
}
