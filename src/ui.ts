const icons = import.meta.glob<string>('./icons/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
})

export const get = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!

export const icon = (name: string) =>
  icons[`./icons/${name}.svg`].replace('<svg', '<svg aria-hidden="true"')

export const btn = (name: string, label: string, id = '') =>
  `<button type="button"${id && ` id="${id}"`} aria-label="${label}" title="${label}">${icon(name)}</button>`

/** Stacked panels on phones and short screens; free-floating windows everywhere else. */
export const compact = matchMedia('(max-width: 760px), (max-height: 580px)')
export const reduced = matchMedia('(prefers-reduced-motion: reduce)')

let timeout = 0
export function toast(text: string) {
  get('#toast').textContent = text
  clearTimeout(timeout)
  timeout = window.setTimeout(() => (get('#toast').textContent = ''), 3900)
}

export const dialog = get<HTMLDialogElement>('#modal')
export function modal(title: string, html: string) {
  get('#title').textContent = title
  get('#content').innerHTML = html
  if (!dialog.open) dialog.showModal()
}
get('#close').innerHTML = icon('x')
get('#close').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close()
}

/** Returns null when storage is blocked, so callers can tell the user nothing was saved. */
export function storage(key: string, value?: string) {
  try {
    if (value !== undefined) localStorage.setItem('od-' + key, value)
    return localStorage.getItem('od-' + key)
  } catch {
    return null
  }
}

export function stored<T>(key: string, fallback: T): T {
  try {
    return (JSON.parse(storage(key) ?? 'null') as T) ?? fallback
  } catch {
    return fallback
  }
}
