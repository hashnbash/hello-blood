import { sections } from './index.ts'
import { fieldsFor, packageFiles, version } from './model.ts'

const files = import.meta.glob<string>('../../lessons/**/*.blood', {
  query: '?raw', import: 'default', eager: true,
})
const modules = import.meta.glob<string>('../wasm/*.wasm', {
  query: '?url', import: 'default', eager: true,
})
const urls = new Map(Object.entries(modules).map(([path, url]) => [path.split('/').at(-1)!.split('.')[0], url]))

export const pages = sections.flatMap(section => section.chapters.flatMap(chapter => chapter.lessons.map(lesson => {
  const raw = files[`../../lessons/${lesson.id}.blood`]
  const source = raw.trimEnd()
  const packaged = 'action' in lesson.example && lesson.example.action !== 'run'
  const bundle = packaged
    ? packageFiles(lesson, raw, name => files[`../../lessons/${lesson.id}/${name}`])
    : null
  const filename = packaged ? 'main.blood' : lesson.id === 'hello-blood' ? 'hello.blood' : `${lesson.id}.blood`
  return {
    ...lesson,
    chapter: chapter.title,
    section: section.title,
    filename,
    sourceFiles: bundle ? Object.keys(bundle).filter(name => name !== 'package.blood') : [filename],
    bundle,
    source,
    fields: fieldsFor(source, lesson.example),
    url: urls.get(lesson.id),
    href: `/lessons/${lesson.id}`,
    docs: `https://github.com/anomalyco/blood/blob/v${version}/${lesson.reference}`,
  }
}))).map((lesson, index) => ({ ...lesson, index, number: String(index + 1).padStart(2, '0') }))

export type Page = typeof pages[number]

const searchable = pages.map(page => {
  const topic = `${page.title} ${page.id} ${page.keywords ?? ''}`.toLowerCase()
  const headings = `${topic} ${page.chapter} ${page.section}`.toLowerCase()
  const content = [headings, ...page.body, page.challenge, ...Object.values(page.bundle ?? { main: page.source })]
    .join(' ').replaceAll('`', '').toLowerCase()
  return { topic, headings, content }
})

export function searchLessons(search: string) {
  const query = search.toLowerCase().trim().replace(/\s+/g, ' ')
  if (!query) return pages
  if (/^\d+$/.test(query)) return pages.filter(p => p.index + 1 === Number(query))
  const terms = query.split(' ')
  // Prefer the lessons that teach a topic. For example, almost every program
  // mentions IoError, but only a few explain error handling.
  const matches = (text: string) => terms.every(term => ` ${text}`.includes(` ${term}`))
  const topics = pages.filter(p => matches(searchable[p.index].headings))
  if (!topics.length) {
    // Keep commands such as "blood run" together before trying scattered words.
    const phrase = pages.filter(p => searchable[p.index].content.includes(query))
    if (phrase.length || terms.length === 1) return phrase
    return pages.filter(p => terms.every(term => searchable[p.index].content.includes(term)))
  }
  const rank = (p: Page) => {
    if (p.id === query || p.title.toLowerCase() === query) return 0
    if (p.keywords?.split(' ').includes(query)) return 1
    return matches(searchable[p.index].topic) ? 2 : 3
  }
  // Keep keyboard navigation in the same chapter order as the displayed links.
  const groups = new Map<string, Page[]>()
  for (const page of topics.sort((a, b) => rank(a) - rank(b))) {
    if (!groups.has(page.chapter)) groups.set(page.chapter, [])
    groups.get(page.chapter)!.push(page)
  }
  return Array.from(groups.values()).flat()
}
