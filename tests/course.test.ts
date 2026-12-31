import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { test } from 'node:test'
import { modulePath, readSource, wasmSource } from '../scripts/source.ts'
import { chapters } from '../src/course/index.ts'
import {
  fieldsFor, initialValues, inputFor, literalLocation, solved, validate, withValues, type Field,
} from '../src/course/model.ts'
import { execute } from '../src/runner/wasi.ts'

const lessons = chapters.flatMap(chapter => chapter.lessons)

test('lesson IDs match the Blood sources and the fingerprinted live modules', () => {
  assert(chapters.length > 0)
  assert(chapters.every(chapter => chapter.lessons.length > 0))
  const ids = lessons.map(lesson => lesson.id)
  assert.equal(new Set(ids).size, ids.length)
  for (const id of ids) assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/)

  const bloodFiles = readdirSync('lessons').filter(file => file.endsWith('.blood'))
  assert.deepEqual(bloodFiles.sort(), ids.map(id => `${id}.blood`).sort())

  const wasmFiles = readdirSync('src/wasm').filter(file => file.endsWith('.wasm'))
  const liveFiles = lessons
    .filter(lesson => 'edit' in lesson.example)
    .map(lesson => basename(modulePath(lesson)))
  assert(liveFiles.length > 0)
  assert.deepEqual(wasmFiles.sort(), liveFiles.sort())
})

for (const lesson of lessons) {
  const { id, example } = lesson
  if ('action' in example) {
    test(`${id}: tool exercise does not use inline literal inputs`, () => {
      assert.deepEqual(fieldsFor(readSource(lesson), example), [])
    })
    continue
  }

  test(`${id}: editable source round-trips and the compiled exercise works`, () => {
    const source = readSource(lesson)
    const fields = fieldsFor(source, example)
    assert.deepEqual(fields.map(field => field.name).sort(), Object.keys(example.edit).sort())
    for (const name of Object.keys(example.max ?? {})) {
      const field = fields.find(field => field.name === name)
      assert(field, `Limit for unknown binding: ${name}`)
      assert(Number.isSafeInteger(field.max) && field.max > 0, `Invalid limit: ${name}`)
    }

    const initial = initialValues(fields)
    assert.equal(withValues(source, fields, initial), source)
    const editedSource = withValues(source, fields, example.edit)
    const editedFields = fieldsFor(editedSource, example)
    assert.deepEqual(initialValues(editedFields), example.edit)
    assert.equal(withValues(editedSource, editedFields, initial), source)

    const sourceLines = source.split('\n')
    const wasmLines = wasmSource(lesson).split('\n')
    const prelude = wasmLines.splice(fields[0].line, wasmLines.length - sourceLines.length)
    assert(prelude.some(line => line.includes('Stdio.read_all_bytes(')), 'Missing stdin prelude')
    for (const [index, { line, column }] of fields.entries()) {
      const { name, type, initial } = fields[index]
      assert.deepEqual(literalLocation(sourceLines, name),
        { line, column: column + (type === 'str' ? 1 : 0), length: initial.length })
      assert.equal(wasmLines[line].slice(0, column), sourceLines[line].slice(0, column))
      assert(wasmLines[line].slice(column).includes(`lesson_inputs[${index}]`))
      wasmLines[line] = sourceLines[line]
    }
    assert.deepEqual(wasmLines, sourceLines)

    const module = new WebAssembly.Module(readFileSync(modulePath(lesson)))
    const before = execute(module, inputFor(fields, initial))
    const after = execute(module, inputFor(fields, example.edit))
    assert.equal(before, example.initial)
    assert.equal(after, example.target)
    assert.equal(solved(example, before), false)
    assert.equal(solved(example, after), true)
  })
}

test('exercise links in edited source select just the literal and avoid ambiguous bindings', () => {
  const value = '🩸 \\"Hi\\"'
  const lines = ['// note', 'priv title: str,', `  let title = "${value}" // edited`]
  assert.deepEqual(literalLocation(lines, 'title'), { line: 2, column: 15, length: value.length })
  assert.deepEqual(literalLocation(['let rate:f64=-2.5'], 'rate'), { line: 0, column: 13, length: 4 })
  assert.equal(literalLocation([...lines, 'let title = "Other"'], 'title'), undefined)
  assert.equal(literalLocation(['let rate = 1 + 2'], 'rate'), undefined)
})

test('only selected literal bindings become editable; missing or repeated bindings fail', () => {
  const example = { edit: { count: '8' }, initial: '', target: '' }
  const binding = '    let count: u64 = 7'
  const source = `    let other: u64 = 1\n${binding}`
  assert.deepEqual(initialValues(fieldsFor(source, example)), { count: '7' })
  assert.throws(() => fieldsFor('    let count: u64 = 3 + 4', example), /count/)
  assert.throws(() => fieldsFor('    let count = 3', example), /numeric type/)
  assert.throws(() => fieldsFor(`${binding}\n${binding}`, example), /count/)
  assert.throws(() => fieldsFor(`${binding}\n${binding}`, { ...example, edit: { count: '3', missing: '4' } }), /missing/)
})

test('field validation enforces type, bounds, and a single safe input line', () => {
  const cases: { type: Field['type']; max: number; valid: string[]; invalid: string[] }[] = [
    { type: 'str', max: 4, valid: ['', 'é💧x', '"\\$'], invalid: ['abcde', 'a\nb', 'a\rb', 'a\tb', '\0', '\x7f', '\ud800', '\udfff'] },
    { type: 'bool', max: 1, valid: ['true', 'false'], invalid: ['True', '0', 'false\n'] },
    { type: 'u8', max: 255, valid: ['0', '255'], invalid: ['-0', '256', '2.5'] },
    { type: 'u64', max: 8, valid: ['0', '8'], invalid: ['-1', '9', ' 8', '8; exit()'] },
    { type: 'i64', max: 8, valid: ['-8', '0', '8'], invalid: ['-9', '9', '+8', ''] },
    { type: 'f64', max: 8, valid: ['-8.0', '0.5', '8.0'], invalid: ['-8.1', '8.1', '8', '1e0', 'NaN', 'Infinity'] },
  ]
  for (const { type, max, valid, invalid } of cases) {
    const field: Field = { name: 'value', line: 0, column: 0, type, max, initial: valid[0] }
    for (const value of valid) assert.equal(validate(field, value), undefined, `${type}: ${JSON.stringify(value)}`)
    for (const value of invalid) assert.match(validate(field, value) ?? '', /value/, `${type}: ${JSON.stringify(value)}`)
  }
})

test('stdin uses source order, preserves an empty last field, and rejects unsafe values', () => {
  const source = '    let count: u64 = 1\n    let name = "Ada"'
  const example = { edit: { name: '', count: '2' }, initial: '', target: '' }
  const fields = fieldsFor(source, example)
  assert.equal(inputFor(fields, example.edit), '2\n\n.')
  assert.throws(() => inputFor(fields, { count: '2' }), /name/)
  assert.throws(() => inputFor(fields, { count: '2', name: 'one\ntwo' }), /name/)
  assert.throws(() => inputFor(fields, { count: '2\n3', name: '' }), /count/)
  assert.throws(() => inputFor(fields, { count: '0'.repeat(4096), name: '' }), /count/)
  assert.throws(() => inputFor([{ ...fields[1], max: 4096 }], { name: 'é'.repeat(2048) }), /4 KiB/)
})

test('copied Blood source escapes quotes, backslashes, and interpolation markers', () => {
  const source = '    let name = "Ada"'
  const name = 'Zoë "💧" \\${name}'
  const example = { edit: { name }, initial: '', target: '' }
  const fields = fieldsFor(source, example)
  assert.equal(withValues(source, fields, { name }), '    let name = "Zoë \\"💧\\" \\\\$${name}"')
  assert.equal(inputFor(fields, { name }), `${name}\n.`)
})

test('open-ended exercises accept an alternate result only if the output changes', () => {
  const example = { edit: { name: 'Ada' }, initial: 'Hello, Blood 🩸', target: 'Hello, Ada 🩸' }
  assert.equal(solved(example, 'Hello, Lin 🩸'), false)
  assert.equal(solved({ ...example, acceptAnyChange: true }, 'Hello, Lin 🩸'), true)
})
