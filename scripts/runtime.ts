import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { version } from '../src/course/model.ts'
import { programInput } from '../src/runner/compiler.ts'
import { execute, executeWithStreams } from '../src/runner/wasi.ts'
import { buildLibrary } from './library.ts'

const commit = 'c3b7430d145ebedb7248e0b92a86780d14c8c211'
const sha256 = '750d52fa3c48b1154b3a7447a8b04148acb41a951adb3f4a729ca03afca16fe6'

async function getArchive() {
  if (process.argv[2]) return readFileSync(process.argv[2])
  const response = await fetch(`https://api.github.com/repos/anomalyco/blood/tarball/${commit}`)
  if (!response.ok) throw new Error(`Could not fetch Blood ${version}: ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}

const installed = execFileSync('blood', ['--version'], { encoding: 'utf8' })
assert(installed.startsWith(`blood ${version} `), `Install Blood ${version} to build the browser compiler.`)
const archive = await getArchive()
assert.equal(createHash('sha256').update(archive).digest('hex'), sha256, 'Unexpected Blood source archive')
const work = mkdtempSync(join(tmpdir(), 'hello-blood-runtime-'))
const cwd = join(work, 'blood')
const linker = join(work, 'link')
const env = {
  ...process.env,
  BLOOD_TOOLCHAIN: 'local',
  BLOOD_OFFLINE: '1',
  BLOOD_JOBS: process.env.BLOOD_JOBS || '3',
  XDG_CACHE_HOME: join(work, 'cache'),
  TMPDIR: join(work, 'tmp'),
  COURSE_WASM_LD: process.env.BLOOD_WASM_LD || 'wasm-ld',
  BLOOD_WASM_LD: linker,
}
const blood = (...args: string[]) => execFileSync('blood', args, { cwd, env, stdio: 'inherit' })

try {
  for (const path of [cwd, env.XDG_CACHE_HOME, env.TMPDIR]) mkdirSync(path)
  execFileSync('tar', ['-xzf', '-', '--strip-components', '1'], { cwd, input: archive })
  for (const patch of ['blood', 'test-linker']) {
    execFileSync('patch', ['-p1', '-F', '0', '-i', resolve(`runtime/${patch}.patch`)], { cwd, stdio: 'inherit' })
  }
  writeFileSync(linker, '#!/bin/sh\nexec "$COURSE_WASM_LD" "$@" --max-memory=402653184 --strip-all\n', { mode: 0o700 })
  const drivers = ['check', 'collect', 'program', 'test_runner'].map(name => {
    const path = `compiler/drive/course_${name}.blood`
    copyFileSync(`runtime/${name}.blood`, join(cwd, path))
    return path
  })
  const digest = (input: Buffer) => {
    const values = Array.from(createHash('sha256').update(input).digest(), byte => `${byte}u8`)
    writeFileSync(join(cwd, 'compiler/drive/course_digest.blood'),
      `namespace blood.drive\npriv fn course_digest() -> [u8; 32] { [${values.join(', ')}] }\n`)
  }
  // The collector builds before the final digest is available. It runs only on
  // the build host, while the public entry accepts only the pinned library.
  digest(Buffer.alloc(0))
  blood('check', ...drivers)
  blood('lint', ...drivers)
  blood('build', 'blood.drive.collect_course', '--offline', '--dev', '--opt', '1', '-o', '../collect')
  const library = buildLibrary(cwd, join(work, 'collect'))
  digest(library)
  blood('build', 'blood.drive.run_course', '--offline', '--dev', '--opt', '2', '--target', 'wasm32-wasip1',
    '--wasm-stack-size', '8388608', '-o', '../blood.wasm')
  const wasm = readFileSync(join(work, 'blood.wasm'))
  const module = new WebAssembly.Module(wasm)
  assert.deepEqual(WebAssembly.Module.imports(module).map(i => `${i.module}.${i.name}`).sort(), [
    'wasi_snapshot_preview1.fd_read', 'wasi_snapshot_preview1.fd_write', 'wasi_snapshot_preview1.proc_exit',
  ])
  const main = readFileSync('lessons/hello-blood.blood', 'utf8')
  assert.equal(execute(module, programInput(library, { mode: 'program', main })), 'Hello, Blood 🩸')
  const diagnostic = 'namespace hello\npub fn main() needs { std.sys.Stdio } { std.sys.Stdio.eprintln("test") }'
  assert.deepEqual(executeWithStreams(module, programInput(library, { mode: 'program', main: diagnostic })),
    { output: '', stderr: 'test' })
  const failure = 'namespace hello\npriv struct Bad {}\npub fn main() fails { Bad } { fail Bad {} }'
  assert.throws(() => execute(module, programInput(library, { mode: 'program', main: failure })), /hello\.Bad/)
  assert.equal(execute(module, programInput(library, {
    mode: 'cli', main: readFileSync('lessons/cli.blood', 'utf8'), argument: '', region: 'east',
  })), 'Report region: east')
  assert.match(execute(module, programInput(library, {
    mode: 'test', main: readFileSync('lessons/unit-tests.blood', 'utf8'),
  })), /^pass unit_tests\./)
  mkdirSync('src/engine', { recursive: true })
  for (const [name, bytes] of Object.entries({ blood: wasm, library })) {
    const compressed = gzipSync(bytes, { level: 9 })
    writeFileSync(`src/engine/${name}.bin`, compressed)
    console.log(`${name}: ${bytes.length} bytes, ${compressed.length} gzip`)
  }
} finally {
  rmSync(work, { recursive: true, force: true })
}
