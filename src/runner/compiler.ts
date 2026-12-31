import { stringLiteral } from '../course/model.ts'

export type Program = { main: string } & (
  | { mode: 'program' | 'test' }
  | { mode: 'package'; greetings: string }
  | { mode: 'cli'; argument: string; region: string }
)

const modes = { program: 0, package: 1, test: 2, cli: 3 }

// Blood counts Unicode scalar values from 1. Textarea ranges are zero-based
// UTF-16 offsets, so characters such as 🩸 occupy two positions.
export function sourcePosition(source: string, row: number, col: number) {
  const line = row - 1
  const text = source.split(/\r\n?|\n/)[line]
  if (text === undefined || col < 1) return
  const start = line === 0 && text.startsWith('\uFEFF') ? 1 : 0
  const chars = Array.from(text.slice(start))
  if (col > chars.length + 1) return
  const column = start + chars.slice(0, col - 1).join('').length
  const length = text.slice(column).match(/^(?:\w+|.)/u)?.[0].length ?? 0
  return { line, column, length }
}

function extraSource(program: Program) {
  if (program.mode === 'package') return program.greetings
  if (program.mode !== 'cli') return ''
  const { argument, region } = program
  return `namespace course_env
pub fn setup() needs { std.sys.Env.TestControl } {
    ${argument ? `std.sys.Env.Test.push_arg(${stringLiteral(argument)})` : ''}
    ${region ? `std.sys.Env.Test.set("REPORT_REGION", ${stringLiteral(region)})` : ''}
}
`
}

export function checkSource(program: Program) {
  const { main } = program
  const extra = extraSource(program)
  if (!main.trim() && !(program.mode === 'package' && extra.trim())) {
    throw new Error('Enter some Blood code before running.')
  }
  if (/[\0\ud800-\udfff]/u.test(main) || /[\0\ud800-\udfff]/u.test(extra)) {
    throw new Error('Remove the incomplete character or NUL byte from the source.')
  }
  const encoder = new TextEncoder()
  const size = encoder.encode(main).length + encoder.encode(extra).length
  if (size > 16384) throw new Error('Source exceeds 16 KiB. Shorten it or run the download locally.')
}

// runtime/program.blood verifies the library digest before it ingests user files.
// Lengths are UTF-8 byte counts, so a string can contain any number of newlines.
export function programInput(library: Uint8Array, program: Program) {
  checkSource(program)
  const encoder = new TextEncoder()
  const main = encoder.encode(program.main)
  const extra = encoder.encode(extraSource(program))
  const end = library.length + 4
  const input = new Uint8Array(end + 5 + main.length + extra.length)
  const view = new DataView(input.buffer)
  view.setUint32(0, library.length, true)
  input.set(library, 4)
  input[end] = modes[program.mode]
  view.setUint32(end + 1, main.length, true)
  input.set(main, end + 5)
  input.set(extra, end + 5 + main.length)
  return input
}
