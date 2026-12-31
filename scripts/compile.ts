import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'
import { chapters } from '../src/course/index.ts'
import { fieldsFor, initialValues, inputFor, version, withValues, type Chapter, type Lesson } from '../src/course/model.ts'
import { execute } from '../src/runner/wasi.ts'
import { buildBenchmarks } from './benchmark.ts'
import { buildCLI } from './cli.ts'
import { modulePath, readPackage, readSource, wasmSource } from './source.ts'

function blood(cwd: string, ...args: string[]) {
  const output = execFileSync('blood', args, {
    cwd, encoding: 'utf8', timeout: 120000, stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, BLOOD_TOOLCHAIN: 'local' },
  })
  return output.replace(/\n$/, '')
}

function compile(lesson: Lesson) {
  const source = readSource(lesson)
  const cwd = mkdtempSync(join(tmpdir(), 'hello-blood-'))
  const main = join(cwd, 'main.blood')
  try {
    for (const [file, contents] of Object.entries(readPackage(lesson))) writeFileSync(join(cwd, file), contents)
    blood(cwd, 'check')
    blood(cwd, 'lint')
    const { example } = lesson
    if ('action' in example) {
      if (example.action === 'test') blood(cwd, 'test', '--engine', example.engine ?? 'vm')
      else if (example.action === 'bench') {
        blood(cwd, 'bench', '--samples', '10')
        buildBenchmarks()
      } else if (example.action === 'package') blood(cwd, 'run')
      else {
        blood(cwd, 'run', '--', ...example.args.split(' '))
        buildCLI()
      }
      return
    }
    const fields = fieldsFor(source, example)
    const values = initialValues(fields)
    assert.equal(blood(cwd, 'run'), example.initial, 'Initial output on the host')
    writeFileSync(main, withValues(source, fields, example.edit))
    assert.equal(blood(cwd, 'run'), example.target, 'Exercise output on the host')
    writeFileSync(main, wasmSource(lesson))
    blood(cwd, 'build', '--target', 'wasm32-wasip1', '--opt', 'z', '-o', 'main.wasm')
    const bytes = readFileSync(join(cwd, 'main.wasm'))
    const module = new WebAssembly.Module(bytes)
    assert.equal(execute(module, inputFor(fields, values)), example.initial, 'Initial output in WASM')
    assert.equal(execute(module, inputFor(fields, example.edit)), example.target, 'Exercise output in WASM')
    const path = modulePath(lesson)
    writeFileSync(path, bytes)
    for (const file of readdirSync('src/wasm')) {
      if (file.startsWith(`${lesson.id}.`) && file.endsWith('.wasm') && path !== `src/wasm/${file}`) {
        rmSync(`src/wasm/${file}`)
      }
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}

assert(blood('.', '--version').startsWith(`blood ${version} `), `Install Blood ${version} to build the lessons.`)
mkdirSync('src/wasm', { recursive: true })
const selected = process.argv.slice(2)
const fullBuild = selected.length === 0
let scope = chapters
if (selected[0] === '--chapter') {
  const [, key] = selected.splice(0, 2)
  assert(/^[a-z]+$/.test(key), 'Use a chapter module name after --chapter.')
  const chapter: Chapter = (await import(`../src/course/${key}.ts`))[key]
  assert(chapter?.lessons, `Unknown chapter: ${key}`)
  scope = [chapter]
}
const lessons = scope.flatMap(c => c.lessons).filter(l => !selected.length || selected.includes(l.id))
assert(!selected.length || lessons.length === selected.length, 'Unknown or repeated lesson ID')
let failed = 0
for (const lesson of lessons) {
  try {
    compile(lesson)
    console.log(`✓ ${lesson.id}`)
  } catch (error) {
    failed++
    console.error(`✗ ${lesson.id}: ${error instanceof Error ? error.message : error}`)
  }
}
if (failed) process.exitCode = 1
else if (fullBuild) {
  const current = new Set(lessons.filter(l => 'edit' in l.example).map(modulePath))
  for (const file of readdirSync('src/wasm')) {
    const path = `src/wasm/${file}`
    if (file.endsWith('.wasm') && !current.has(path)) rmSync(path)
  }
}
