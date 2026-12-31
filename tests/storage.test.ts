import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fieldsFor } from '../src/course/model.ts'
import { loadEdits, loadSources, onStorageChange, read, save, usingMemory } from '../src/storage.ts'

const store = new Map<string, string>()
const events = new EventTarget()
const prefix = 'hello-blood:v1:'
Object.defineProperties(globalThis, {
  window: { value: events, configurable: true },
  localStorage: {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    },
  },
})

test('drafts retain valid fields and discard unknown, invalid, or malformed data', () => {
  const fields = fieldsFor('    let title = "Atlas"\n    let pages: u64 = 96', {
    edit: { title: 'Orbit', pages: '240' }, initial: '', target: '',
  })
  const original = { title: 'Atlas', pages: '96' }
  assert.deepEqual(loadEdits('book', fields), original)
  save('edit:book', JSON.stringify({ title: 'A new book', pages: '-4', extra: 'ignore' }))
  assert.deepEqual(loadEdits('book', fields), { title: 'A new book', pages: '96' })
  for (const corrupt of ['{', '"draft"', 'null', '{"pages":500,"title":null}']) {
    save('edit:book', corrupt)
    assert.deepEqual(loadEdits('book', fields), original)
  }
  save('edit:book', null)
  assert.equal(read('edit:book'), null)
})

test('progress keys are isolated and a browser-wide clear event triggers refresh', () => {
  store.set('done:lesson', 'unrelated')
  save('done:lesson', '1')
  const key = [...store.keys()].find(k => k.endsWith(':done:lesson'))
  assert(key)
  assert.equal(onStorageChange({ key } as StorageEvent), true)
  assert.equal(onStorageChange({ key: 'done:lesson' } as StorageEvent), false)
  assert.equal(onStorageChange({ key: null } as StorageEvent), true)
  save('done:lesson', null)
  assert.equal(store.get('done:lesson'), 'unrelated')
})

test('source drafts preserve empty text and stay isolated by lesson and filename', () => {
  const files = ['main.blood', 'greetings.blood']
  save('source:packages:main.blood', '')
  save('source:packages:greetings.blood', 'namespace hello\n// 🩸')
  save('source:packages:elsewhere.blood', 'ignored')
  save('source:unit-tests:main.blood', 'my tests')
  assert.deepEqual(loadSources('packages', files), {
    'main.blood': '', 'greetings.blood': 'namespace hello\n// 🩸',
  })
  save('source:packages:greetings.blood', null)
  assert.deepEqual(loadSources('packages', files), { 'main.blood': '' })
  assert.deepEqual(loadSources('unit-tests', files), { 'main.blood': 'my tests' })
})

test('a quota failure saving the resume key leaves unopened drafts readable', t => {
  const fields = fieldsFor('    let title = "Atlas"', {
    edit: { title: 'Orbit' }, initial: '', target: '',
  })
  store.set(`${prefix}edit:unopened`, '{"title":"Saved draft"}')
  store.set(`${prefix}last`, 'start')
  let warnings = 0
  const warn = () => warnings++
  events.addEventListener('storage-unavailable', warn)
  t.after(() => events.removeEventListener('storage-unavailable', warn))
  assert.equal(usingMemory(), false)
  t.mock.method(localStorage, 'setItem', () => { throw new DOMException('No space', 'QuotaExceededError') })
  save('last', 'intro')
  assert.equal(read('last'), 'intro')
  assert.deepEqual(loadEdits('unopened', fields), { title: 'Saved draft' })
  save('done:intro', '1')
  assert.equal(usingMemory(), true)
  assert.equal(read('done:intro'), '1')
  assert.equal(warnings, 1)
})

test('a failed deletion hides the old value until a later write succeeds', t => {
  const key = 'edit:deleted'
  save(key, 'old draft')
  const remove = t.mock.method(localStorage, 'removeItem', () => {
    throw new DOMException('Blocked', 'SecurityError')
  })
  save(key, null)
  assert.equal(store.get(prefix + key), 'old draft')
  assert.equal(read(key), null)
  remove.mock.restore()
  save(key, 'new draft')
  assert.equal(store.get(prefix + key), 'new draft')
  assert.equal(read(key), 'new draft')
})

test('cross-tab changes discard affected memory values, including failed deletions', t => {
  const changed = 'edit:changed'
  const removed = 'edit:removed'
  const other = 'edit:other'
  save(changed, 'old saved value')
  save(removed, 'old saved value')
  t.mock.method(localStorage, 'setItem', () => { throw new DOMException('No space', 'QuotaExceededError') })
  t.mock.method(localStorage, 'removeItem', () => { throw new DOMException('Blocked', 'SecurityError') })
  save(changed, 'unsaved value')
  save(removed, null)
  save(other, 'other unsaved value')

  store.delete(prefix + changed)
  onStorageChange({ key: prefix + changed } as StorageEvent)
  store.set(prefix + removed, 'replacement draft')
  onStorageChange({ key: prefix + removed } as StorageEvent)
  assert.equal(read(changed), null)
  assert.equal(read(removed), 'replacement draft')
  assert.equal(read(other), 'other unsaved value')

  store.clear()
  onStorageChange({ key: null } as StorageEvent)
  assert.equal(read(removed), null)
  assert.equal(read(other), null)
})

test('a blocked localStorage getter does not revive earlier saved values', t => {
  const key = 'edit:blocked'
  save(key, 'saved draft')
  assert.equal(read(key), 'saved draft')
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')!
  t.after(() => Object.defineProperty(globalThis, 'localStorage', descriptor))
  Object.defineProperty(globalThis, 'localStorage', {
    get() { throw new DOMException('Blocked', 'SecurityError') },
  })

  assert.equal(read(key), null)
  save(key, 'unsaved draft')
  assert.equal(read(key), 'unsaved draft')
  onStorageChange({ key: prefix + key } as StorageEvent)
  assert.equal(read(key), null)
})
