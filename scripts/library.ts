import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { chapters } from '../src/course/index.ts'
import { readSource } from './source.ts'

// Each program is checked as an ordinary user package in the browser. This
// build-time inventory asks the compiler which std declarations to include.
// Also keep the common APIs a reader can try beyond the starter programs.
const keep = [
  'std.Discard', 'std.dbg', 'std.dbg_site', 'std.sys.Stdio.read_all_bytes', 'std.test.RecordAsserts',
  'std/vec.blood', 'std/vec/ops.blood', 'std/vec/find.blood',
  'std/map.blood', 'std/map/ops.blood', 'std/map/writes.blood', 'std/map/table.blood',
  'std/option.blood', 'std/result.blood', 'std/num.blood',
  'std/bytes.blood', 'std/slice.blood', 'std/text.blood', 'std/text/ops.blood',
  'std/text/utf8.blood', 'std/text/split.blood', 'std/text/case.blood', 'std/text/fmt.blood',
  'std/sort.blood', 'std/math.blood', 'std/path.blood', 'std/tasks.blood', 'std/tape.blood',
]

function record(path: string, source: string | Buffer) {
  const name = Buffer.from(path)
  const body = Buffer.from(source)
  const sizes = Buffer.alloc(8)
  sizes.writeUInt32LE(name.length)
  sizes.writeUInt32LE(body.length, 4)
  return Buffer.concat([sizes, name, body])
}

function inventory(collector: string, library: Buffer) {
  const lessons = chapters.flatMap(c => c.lessons)
  const cli = lessons.find(lesson => lesson.id === 'cli')
  assert(cli)
  const programs = lessons.filter(lesson => 'edit' in lesson.example).map((lesson, i) => record(
    `src/example${i}.blood`, readSource(lesson).replace(/^namespace \w+/, `namespace example${i}`),
  ))
  const main = `namespace course_capture
pub fn main() -> str {
    try {
        provide { std.sys.Stdio.Capture } {
${programs.map((_, i) => `            example${i}.main()?`).join('\n')}
            let _ = std.num.parse_f64("2.5")?
            provide { std.sys.Env.Test } {
                std.sys.Env.Test.push_arg("west")
                std.sys.Env.Test.set("REPORT_REGION", "east")
                report.main()?
            }
            std.sys.Stdio.Capture.stdout_text()?
        }
    } catch { _ => "" }
}
`
  const sources = Buffer.concat([library, ...programs, record('src/report.blood', readSource(cli))])
  const length = Buffer.alloc(4)
  length.writeUInt32LE(sources.length)
  const metadata = execFileSync(collector, [], {
    input: Buffer.concat([length, sources, Buffer.from(main)]),
    stdio: ['pipe', 'pipe', 'inherit'],
    maxBuffer: 32 * 1024 ** 2,
    encoding: 'utf8',
  })
  return metadata.trimEnd().split('\n').map(row => {
    const [id, mark, name, path, start, width, docs, follow, namespace] = row.split('\t')
    return {
      id, name, path, namespace, used: mark === 'true', start: Number(start), width: Number(width),
      docs: Number(docs), follow: follow.split(' ').filter(Boolean), span: `${path}:${start}`,
    }
  })
}

export function buildLibrary(root: string, collector: string) {
  const files = new Map<string, Buffer>()
  for (const name of readdirSync(join(root, 'std'), { recursive: true, encoding: 'utf8' }).sort()) {
    if (!name.endsWith('.blood') || name.endsWith('package.blood') || /(?:_tests?|_spec|^tests)\.blood$/.test(name)) continue
    if (name.split('/').some(part => part === 'tests' || part.startsWith('.'))) continue
    files.set(`std/${name}`, readFileSync(join(root, 'std', name)))
  }
  const full = Buffer.concat(Array.from(files, ([path, source]) => record(path, source)))
  const declarations = inventory(collector, full)
  const byId = new Map(declarations.map(d => [d.id, d]))
  const spans = new Map<string, typeof declarations>()
  const chosen = new Set<string>()
  const roots = new Set(keep)
  const unmatched = new Set(roots)
  for (const d of declarations) {
    if (!spans.has(d.span)) spans.set(d.span, [])
    spans.get(d.span)!.push(d)
    if (d.used || roots.has(d.name) || roots.has(d.path)) chosen.add(d.id)
    unmatched.delete(d.name)
    unmatched.delete(d.path)
  }
  assert(!unmatched.size, `Unknown standard library roots: ${Array.from(unmatched).join(', ')}`)
  // Set iteration visits appended IDs, closing over dependencies and declarations
  // sharing the same source span (for example, methods in one implementation).
  for (const id of chosen) {
    const declaration = byId.get(id)
    assert(declaration, `Unresolved library declaration ${id}`)
    for (const sibling of spans.get(declaration.span)!) chosen.add(sibling.id)
    for (const target of declaration.follow) chosen.add(target)
  }
  const byFile = new Map<string, typeof declarations>()
  for (const siblings of spans.values()) {
    if (!chosen.has(siblings[0].id)) continue
    const d = siblings.reduce((a, b) => a.width >= b.width ? a : b)
    if (!byFile.has(d.path)) byFile.set(d.path, [])
    byFile.get(d.path)!.push(d)
  }
  const records = []
  for (const path of Array.from(byFile.keys()).sort()) {
    const file = files.get(path)
    assert(file, `Missing source ${path}`)
    let source = ''
    let namespace = ''
    for (const d of byFile.get(path)!.sort((a, b) => a.start - b.start)) {
      assert(d.namespace, `Missing namespace for ${d.name}`)
      if (namespace !== d.namespace) {
        namespace = d.namespace
        source += `namespace ${namespace};\n`
      }
      source += file.subarray(d.start + d.docs, d.start + d.width).toString() + '\n\n'
    }
    records.push(record(path, source))
  }
  const library = Buffer.concat(records)
  inventory(collector, library)
  console.log(`Library: ${chosen.size} declarations from ${records.length} files.`)
  return Buffer.concat([library, record('std/sys/lesson_stdio.blood', readFileSync('runtime/lesson_stdio.blood'))])
}
