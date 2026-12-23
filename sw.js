// Bump the key whenever a file under world/, wasm/ or hands.task changes.
const key = 'orbitdesk-v3'
const fixed = /\/(assets|world|wasm)\/|\.(task|svg|png)$/

async function precache() {
  const cache = await caches.open(key)
  const page = await fetch('./', { cache: 'reload' })
  const html = await page.clone().text()
  await cache.put('./', page)
  const assets = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1])
  const styles = assets.filter((url) => url.endsWith('.css'))
  const fonts = await Promise.all(
    styles.map(async (url) => {
      const css = await (await fetch(url)).text()
      const base = new URL(url, location.href)
      return [...css.matchAll(/url\(([^)]+-latin-[^)]+woff2)\)/g)].map(
        (m) => new URL(m[1], base).href,
      )
    }),
  )
  await cache.addAll([
    './mark.svg',
    ...['lakeside_sunrise', 'horn-koppe_snow', 'chinese_garden', 'golden_bay'].map(
      (name) => `./world/${name}-preview.webp`,
    ),
    ...assets,
    ...fonts.flat(),
  ])
  await self.skipWaiting()
}

self.addEventListener('install', (event) => event.waitUntil(precache()))
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith('orbitdesk-') && name !== key) await caches.delete(name)
      await self.clients.claim()
    })(),
  ),
)

async function answer(request) {
  const cache = await caches.open(key)
  const page = request.mode === 'navigate'
  const saved = await cache.match(page ? './' : request)
  if (saved && fixed.test(new URL(request.url).pathname)) return saved
  try {
    const response = await fetch(request)
    if (response.status === 200) await cache.put(page ? './' : request, response.clone())
    return response
  } catch {
    return saved || Response.error()
  }
}
self.addEventListener('fetch', (event) => {
  if (event.request.method === 'GET' && new URL(event.request.url).origin === location.origin)
    event.respondWith(answer(event.request))
})
