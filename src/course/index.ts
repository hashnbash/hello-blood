import { basics } from './basics.ts'
import { control } from './control.ts'
import { collections } from './collections.ts'
import { data } from './data.ts'
import { failures } from './failures.ts'
import { ownership } from './ownership.ts'
import { types } from './types.ts'
import { services } from './services.ts'
import { testing } from './testing.ts'
import { concurrency } from './concurrency.ts'
import { tools } from './tools.ts'
import { projects } from './projects.ts'

export const sections = [
  { title: 'Fundamentals', chapters: [basics, control, collections] },
  { title: 'Data & ownership', chapters: [data, failures, ownership] },
  { title: 'Advanced', chapters: [types, services, testing, concurrency] },
  { title: 'In practice', chapters: [tools, projects] },
]

export const chapters = sections.flatMap(section => section.chapters)
