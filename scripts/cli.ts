import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { version } from '../src/course/model.ts'

const lesson = new URL('../lessons/cli.blood', import.meta.url)
const output = new URL('../src/cli/report.wasm', import.meta.url)
const manifest = `Package {
    name: "report"
    version: "0.1.0"
    entry: "report.browser.main"
}
`

// The browser provides two lines of values followed by a sentinel. The
// separate entry wires them into Blood's Env service for the original main.
const wrapper = `namespace report.browser

pub fn main() needs { std.sys.Stdio } fails { std.sys.IoError, std.Malformed } {
    let data = std.sys.Stdio.read_all_bytes(4096)?
    let fields = data.to_str()?.split("\\n")
    if fields.len() != 3 || fields[2] != "." {
        fail std.Malformed { at: 0 }
    }
    provide { std.sys.Env.Test } {
        if !fields[0].is_empty() {
            std.sys.Env.Test.push_arg(fields[0])
        }
        if !fields[1].is_empty() {
            std.sys.Env.Test.set("REPORT_REGION", fields[1])
        }
        report.main()?
    }
}
`

export const cliFingerprintSection = 'blood.cli.inputs'

export function cliFingerprint(source = readFileSync(lesson)): Buffer {
  return createHash('sha256')
    .update([version, manifest, wrapper, ''].join('\0'))
    .update(source)
    .digest()
}

export function buildCLI(): void {
  const cwd = mkdtempSync(join(tmpdir(), 'hello-blood-cli-'))
  const env = { ...process.env, BLOOD_TOOLCHAIN: 'local', BLOOD_OFFLINE: '1', BLOOD_JOBS: '3' }
  try {
    const installed = execFileSync('blood', ['--version'], { cwd, env, encoding: 'utf8', timeout: 120000 })
    assert(installed.startsWith(`blood ${version} `), `Install Blood ${version} to build the CLI lesson.`)
    const source = readFileSync(lesson)
    writeFileSync(join(cwd, 'cli.blood'), source)
    writeFileSync(join(cwd, 'package.blood'), manifest)
    writeFileSync(join(cwd, 'browser.blood'), wrapper)
    const built = join(cwd, 'report.wasm')
    execFileSync('blood', ['build', '--target', 'wasm32-wasip1', '--opt', 'z', '-o', built], {
      cwd, env, timeout: 120000, stdio: ['ignore', 'pipe', 'inherit'],
    })
    const name = Buffer.from(cliFingerprintSection)
    const fingerprint = cliFingerprint(source)
    // WebAssembly custom section: ID 0, payload length, name length, name, data.
    // With a fixed short name and a 32-byte digest, both lengths fit in one byte.
    const header = Buffer.from([0, 1 + name.length + fingerprint.length, name.length])
    mkdirSync(new URL('.', output), { recursive: true })
    writeFileSync(output, Buffer.concat([readFileSync(built), header, name, fingerprint]))
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
