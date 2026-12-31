import type { Field, Values } from '../course/model.ts'

export const cliInputs: Field[] = [
  { name: 'argument', initial: 'west', line: 0, column: 0, max: 96, type: 'str' },
  { name: 'REPORT_REGION', initial: 'east', line: 0, column: 0, max: 96, type: 'str' },
]

function shellWord(value: string) {
  return /^[\w./-]+$/.test(value) ? value : `'${value.replaceAll("'", "'\\''")}'`
}

export function cliCommand(filename: string, { argument, REPORT_REGION: region }: Values) {
  const prefix = region ? `REPORT_REGION=${shellWord(region)}` : 'env -u REPORT_REGION'
  return `${prefix} blood run ${shellWord(filename)}${argument ? ` -- ${shellWord(argument)}` : ''}`
}
