import { initialValues, validate, type Field, type Values } from './course/model.ts'

const prefix = 'hello-blood:v1:'
const memory = new Map<string, string | null>()
let failed = false

function fallback() {
  if (failed) return
  failed = true
  window.dispatchEvent(new Event('storage-unavailable'))
}

export function usingMemory() {
  return failed
}

export function read(key: string): string | null {
  if (memory.has(key)) return memory.get(key) ?? null
  try {
    return localStorage.getItem(prefix + key)
  } catch {
    fallback()
    return null
  }
}

export function save(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(prefix + key)
    else localStorage.setItem(prefix + key, value)
    memory.delete(key)
  } catch {
    memory.set(key, value)
    fallback()
  }
}

export function loadEdits(id: string, fields: Field[]): Values {
  const values = initialValues(fields)
  try {
    const saved = JSON.parse(read(`edit:${id}`) ?? '{}')
    for (const field of fields) {
      const value = saved?.[field.name]
      if (!validate(field, value)) values[field.name] = value
    }
  } catch {
    // Ignore a malformed draft without losing progress in other lessons.
  }
  return values
}

// Per-file keys keep tabs editing different files from overwriting each other.
export function loadSources(id: string, filenames: string[]): Record<string, string> {
  const files: Record<string, string> = {}
  for (const name of filenames) {
    const text = read(`source:${id}:${name}`)
    if (text !== null) files[name] = text
  }
  return files
}

export function onStorageChange(event: StorageEvent) {
  if (event.key === null) memory.clear()
  else if (event.key.startsWith(prefix)) memory.delete(event.key.slice(prefix.length))
  else return false
  return true
}

export function isReset(event: StorageEvent) {
  return event.key === null || event.key === `${prefix}reset`
}
