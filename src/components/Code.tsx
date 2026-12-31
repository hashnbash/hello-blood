import { useRef, useState } from 'react'
import { asLiteral, validate, type Field, type Values } from '../course/model.ts'
import type { Location } from './Inline.tsx'

const keywords = new Set(
  'namespace pub priv fn struct enum const type where test prop let loop while if else match continue break return requires ensures view mut move self Self for in is linear trait impl service layer extern needs fails fail try catch provide assert quote defer errdefer scope fork all race race_ok with_timeout bundle default shareable from'.split(' '),
)
const tokens = /\/\/.*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|@\w+|\b\d[\d_]*(?:\.\d+)?(?:[fiu]\d+)?\b|\b[a-zA-Z_]\w*|->|=>|\?\??|[{}()[\];,<>=:|&.+*/%!-]|\s+|./gu

export function highlight(text: string, focus?: Location, guided = false) {
  return Array.from(text.matchAll(tokens), ({ 0: t, index }) => {
    const start = focus && Math.max(0, focus.column - index)
    const end = focus && Math.min(t.length, focus.column + focus.length - index)
    const marked = start !== undefined && end !== undefined && start < end
    let kind = ''
    if (t.startsWith('//')) kind = 'comment'
    else if (/^["']/.test(t) && !marked) {
      return <span className="syntax-string" key={index}>
        {t.split(/(\$[a-zA-Z_]\w*|\$\{[^}]*\}|\\.)/g).map((part, i) =>
          i % 2 ? <span className="syntax-escape" key={i}>{part}</span> : part,
        )}
      </span>
    } else if (/^["']/.test(t)) kind = 'string'
    else if (keywords.has(t)) kind = 'keyword'
    else if (/^(true|false|@|\d)/.test(t)) kind = 'value'
    else if (/^(?:[iuf]\d+|str|bool)$/.test(t) || /^[A-Z]/.test(t)) kind = 'type'
    else if (/^[a-z_]/.test(t) && text[index + t.length] === '(') kind = 'fn'
    else if (/^[^\w\s]/u.test(t)) kind = 'punct'
    if (!kind && !marked) return t
    return <span className={kind ? `syntax-${kind}` : undefined} key={index}>
      {marked ? <>{t.slice(0, start)}<mark>{t.slice(start, end)}</mark>{t.slice(end)}</> : t}
      {guided && t === '.' && /[a-zA-Z_]/.test(text[index + 1] ?? '') && <wbr />}
    </span>
  })
}

function Input({ field, value, edit, run }: {
  field: Field; value: string; edit: (value: string) => void; run: () => void
}) {
  const [focused, setFocused] = useState(false)
  const beforeFocus = useRef(value)
  const isText = field.type === 'str'
  const props = {
    'data-field': field.name,
    'aria-label': `Edit ${field.name}`,
    'aria-describedby': 'edit-help',
    'title': `Edit ${field.name} (${field.type})`,
  }
  if (field.type === 'bool') {
    return <button {...props} className="field syntax-value" aria-label={`Edit ${field.name}: ${value}`} aria-pressed={value === 'true'}
      onClick={() => edit(value === 'true' ? 'false' : 'true')}>{value}</button>
  }
  const visible = isText && !focused ? asLiteral(field, value).slice(1, -1) : value
  const Control = isText ? 'textarea' : 'input'
  return <span className={isText ? 'syntax-string string-field' : 'syntax-value'}>
    {isText && <span>"</span>}
    <span className="field input-width">
      <span aria-hidden="true">{visible || ' '}</span>
      <Control {...props} {...(isText ? { rows: 1 } : { type: 'text' })}
        aria-invalid={!!validate(field, value)}
        autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false}
        inputMode={isText || field.type === 'i64' ? 'text' : field.type === 'f64' ? 'decimal' : 'numeric'}
        maxLength={isText ? field.max : 20} value={visible}
        onMouseDown={e => {
          if (e.button === 0 && document.activeElement !== e.currentTarget) {
            e.preventDefault()
            e.currentTarget.focus()
          }
        }}
        onFocus={e => {
          beforeFocus.current = value
          setFocused(true)
          const input = e.currentTarget
          input.select()
          if (visible !== value) requestAnimationFrame(() => {
            if (document.activeElement === input && input.value === value) input.select()
          })
        }}
        onBlur={() => setFocused(false)}
        onChange={e => edit(e.target.value.replace(/[\r\n]/g, ''))}
        onKeyDown={e => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape') {
            edit(beforeFocus.current)
            e.currentTarget.blur()
          }
          if (e.key === 'Enter' && !e.metaKey && !e.ctrlKey) {
            e.preventDefault()
            if (validate(field, value)) e.currentTarget.select()
            else e.currentTarget.blur()
            run()
          }
        }}
      />
    </span>
    {isText && <span>"</span>}
  </span>
}

export function Code({ source, fields, values, edit, run, location }: {
  source: string; fields: Field[]; values: Values; edit: (name: string, value: string) => void
  run: () => void; location: Location | null
}) {
  return (
    <div className="editor" tabIndex={0} role="region" aria-label="Blood source code">
      <pre><code>
        {source.split('\n').map((line, i) => {
          const field = fields.find(f => f.line === i)
          const focus = location?.line === i ? location : undefined
          return (
            <span className={`line${focus ? ' emphasized' : ''}${field && focus?.column === field.column ? ' editing' : ''}`}
              data-line={i} key={i} tabIndex={-1} role={focus ? 'group' : undefined}
              aria-label={focus ? `Line ${i + 1}: ${line.trim()}` : undefined}>
              <span className="line-number" aria-hidden="true">{i + 1}</span>
              <span className="line-source">{field ? <>
                {highlight(line.slice(0, field.column), focus, true)}
                <Input field={field} value={values[field.name]} edit={next => edit(field.name, next)} run={run} />
              </> : highlight(line, focus, true)}</span>
            </span>
          )
        })}
      </code></pre>
    </div>
  )
}
