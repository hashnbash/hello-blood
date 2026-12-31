export const version = '0.0.28'

export interface Chapter {
  title: string
  lessons: Lesson[]
}

interface LiveExample {
  // A sample solution, keyed by the editable Blood bindings in main.
  edit: Record<string, string>
  initial: string
  target: string
  acceptAnyChange?: boolean
  max?: Record<string, number>
}

type ToolExample =
  | { action: 'run'; args: string }
  | { action: 'test'; engine?: 'vm' | 'native' }
  | { action: 'bench' }
  | { action: 'package'; files: string[] }

export interface Lesson {
  id: string
  title: string
  keywords?: string
  body: string[]
  challenge: string
  hint: string
  reference: string
  example: LiveExample | ToolExample
}

export interface Field {
  name: string
  line: number
  column: number
  type: 'str' | 'bool' | 'u64' | 'i64' | 'u8' | 'f64'
  initial: string
  max: number
}

export type Values = Record<string, string>

// Only whole literal bindings can become inputs. The authored .blood files
// stay standalone programs, including when copied from the editor.
export function fieldsFor(source: string, example: Lesson['example']): Field[] {
  if (!('edit' in example)) return []
  const fields: Field[] = []
  for (const [line, row] of source.split('\n').entries()) {
    const match = /^    let (\w+)(?:: (u64|i64|u8|f64|bool|str))? = ("[^"\\$]*"|true|false|-?\d+(?:\.\d+)?)$/.exec(row)
    if (!match) continue
    const [, name, annotation, literal] = match
    if (!Object.hasOwn(example.edit, name)) continue
    if (!annotation && /^-?\d/.test(literal)) throw new Error(`Add a numeric type to ${name}.`)
    const type = (annotation || (literal.startsWith('"') ? 'str' : 'bool')) as Field['type']
    fields.push({
      name,
      line,
      column: row.length - literal.length,
      type,
      initial: type === 'str' ? literal.slice(1, -1) : literal,
      max: example.max?.[name] ?? (type === 'u8' ? 255 : type === 'str' ? 96 : 1000000),
    })
  }
  const names = new Set(fields.map(field => field.name))
  if (!fields.length || names.size !== fields.length || names.size !== Object.keys(example.edit).length) {
    throw new Error(`Missing or repeated input: ${Object.keys(example.edit).join(', ')}`)
  }
  return fields
}

export function initialValues(fields: Field[]): Values {
  return Object.fromEntries(fields.map(({ name, initial }) => [name, initial]))
}

// In a source draft the binding may have moved, and a parameter or struct
// field with the same name can appear before it. Select only the value.
export function literalLocation(lines: string[], name: string) {
  let location
  for (const [line, row] of lines.entries()) {
    const binding = /^\s*let\s+(\w+)\s*(?::\s*\w+\s*)?=\s*("(?:\\.|[^"\\])*"|true|false|-?\d[\d_]*(?:\.[\d_]+)?)\s*(?:\/\/.*)?$/d.exec(row)
    if (!binding?.indices?.[2] || binding[1] !== name) continue
    if (location) return
    const [start, end] = binding.indices[2]
    const quote = binding[2].startsWith('"') ? 1 : 0
    location = { line, column: start + quote, length: end - start - 2 * quote }
  }
  return location
}

export function validate(field: Field, value: string): string | undefined {
  const { name, type, max } = field
  if (typeof value !== 'string') return `Enter a value for ${name}.`
  if (type === 'str') {
    if (/[\ud800-\udfff]/u.test(value)) return `Remove the incomplete character in ${name}.`
    if (value.length > max || /[\u0000-\u001f\u007f]/u.test(value)) {
      return `Use a single line of up to ${max} characters for ${name}.`
    }
  } else if (type === 'bool') {
    if (!['true', 'false'].includes(value)) return `Choose true or false for ${name}.`
  } else {
    const min = type.startsWith('u') ? 0 : -max
    const format = type === 'f64' ? /^-?\d+\.\d+$/ : /^-?\d+$/
    if (value.length > 20 || !format.test(value) || Number(value) > max || Number(value) < min || (min === 0 && value.startsWith('-'))) {
      return `For ${name}, enter a ${type === 'f64' ? 'decimal' : 'whole number'} from ${min} to ${max}.`
    }
  }
}

export function inputFor(fields: Field[], values: Values): string {
  // End with a sentinel so an empty final string is a real field.
  const input = fields.map(field => {
    const error = validate(field, values[field.name])
    if (error) throw new Error(error)
    return values[field.name]
  }).join('\n') + '\n.'
  if (new TextEncoder().encode(input).length > 4096) throw new Error('Shorten your inputs to fit in 4 KiB.')
  return input
}

export function stringLiteral(value: string) {
  return '"' + value.replace(/["\\$]/g, char => (char === '$' ? '$$' : '\\' + char)) + '"'
}

export function asLiteral(field: Field, value: string): string {
  return field.type === 'str' ? stringLiteral(value) : value
}

export function withValues(source: string, fields: Field[], values: Values): string {
  const lines = source.split('\n')
  for (const field of fields) {
    lines[field.line] = lines[field.line].slice(0, field.column) + asLiteral(field, values[field.name])
  }
  return lines.join('\n')
}

export function packageManifest(source: string) {
  const name = /^namespace (\w+)$/m.exec(source)?.[1]
  if (!name) throw new Error('The program needs a namespace.')
  return `Package {\n    name: "${name}"\n    version: "0.1.0"\n    entry: "${name}.main"\n}\n`
}

export function packageFiles(lesson: Lesson, source: string, load: (name: string) => string) {
  const files: Record<string, string> = { 'main.blood': source }
  if ('action' in lesson.example && lesson.example.action === 'package') {
    for (const name of lesson.example.files) files[name] = load(name)
  }
  files['package.blood'] = packageManifest(source)
  return files
}

export function solved(example: LiveExample, output: string) {
  return example.acceptAnyChange ? output !== example.initial : output === example.target
}
