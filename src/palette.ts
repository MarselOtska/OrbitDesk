import { get, icon } from './ui'

export type Command = { label: string; hint: string; icon: string; run: () => void }

const box = get<HTMLDialogElement>('#palette')
const input = get<HTMLInputElement>('#query')
const list = get('#results')
let source: () => Command[] = () => []
let shown: Command[] = []
let active = 0

function render() {
  const words = input.value.toLowerCase().split(/\s+/).filter(Boolean)
  shown = source().filter(({ label, hint }) =>
    words.every((word) => `${label} ${hint}`.toLowerCase().includes(word)),
  )
  active = 0
  list.replaceChildren(
    ...shown.map((command, i) => {
      const row = document.createElement('li')
      row.id = `command-${i}`
      row.setAttribute('role', 'option')
      row.innerHTML = `${icon(command.icon)}<span></span><small></small>`
      row.querySelector('span')!.textContent = command.label
      row.querySelector('small')!.textContent = command.hint
      row.onpointermove = () => i !== active && mark(i)
      row.onclick = () => run(i)
      return row
    }),
  )
  get('#nothing').hidden = shown.length > 0
  mark(0)
}

function mark(i: number) {
  if (!shown.length) return input.removeAttribute('aria-activedescendant')
  list.children[active]?.setAttribute('aria-selected', 'false')
  active = (i + shown.length) % shown.length
  list.children[active].setAttribute('aria-selected', 'true')
  list.children[active].scrollIntoView({ block: 'nearest' })
  input.setAttribute('aria-activedescendant', `command-${active}`)
}

function run(i: number) {
  box.close()
  shown[i]?.run()
}

input.oninput = render
input.onkeydown = (e) => {
  if (e.key === 'ArrowDown') mark(active + 1)
  else if (e.key === 'ArrowUp') mark(active - 1)
  else if (e.key === 'Enter') run(active)
  else return
  e.preventDefault()
}
box.onclick = (e) => {
  if (e.target === box) box.close()
}

export function togglePalette() {
  if (box.open) return box.close()
  input.value = ''
  box.showModal()
  render()
}

export function commands(provider: () => Command[]) {
  source = provider
}
