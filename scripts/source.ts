import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { fieldsFor, packageFiles, version, type Field, type Lesson } from '../src/course/model.ts'

export function readSource(lesson: Lesson) {
  return readFileSync(`lessons/${lesson.id}.blood`, 'utf8')
}

export function readPackage(lesson: Lesson) {
  return packageFiles(lesson, readSource(lesson), name => readFileSync(`lessons/${lesson.id}/${name}`, 'utf8'))
}

function readField({ type }: Field, index: number) {
  const text = `lesson_inputs[${index}]`
  switch (type) {
    case 'str': return `${text}.clone()`
    case 'bool': return `${text} == "true"`
    case 'u8': return `(std.num.parse_u64(${text}) ?? 0).to_u8()`
    case 'f64': return `std.num.parse_f64(${text}) ?? 0.0`
    default: return `std.num.parse_${type}(${text}) ?? 0`
  }
}

// Build the same lesson with the editable literals coming from WASI stdin.
// This transformation runs on the developer machine, never on learner code.
export function wasmSource(lesson: Lesson) {
  const source = readSource(lesson)
  const fields = fieldsFor(source, lesson.example)
  if (!fields.length) throw new Error(`${lesson.id} has no editable values`)
  const lines = source.split('\n')
  fields.forEach((field, i) => {
    lines[field.line] = lines[field.line].slice(0, field.column) + readField(field, i)
  })
  lines.splice(fields[0].line, 0,
    '    let lesson_data = std.sys.Stdio.read_all_bytes(4096)?',
    '    let lesson_inputs = (lesson_data.to_str() ?? "").split("\\n")',
  )
  return lines.join('\n')
}

export function fingerprint(lesson: Lesson) {
  return createHash('sha256').update([version, readSource(lesson), wasmSource(lesson)].join('\0')).digest('hex').slice(0, 16)
}

export function modulePath(lesson: Lesson) {
  return `src/wasm/${lesson.id}.${fingerprint(lesson)}.wasm`
}
