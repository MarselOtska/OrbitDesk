const key = "orbitdesk-v1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(key)
      .then((cache) =>
        cache.addAll([
          "./",
          "index.html",
          "desk.css",
          "sky.js",
          "desk.js",
          "app.webmanifest",
          "mark.svg",
          ...[
            "audio-lines",
            "clock-3",
            "glasses",
            "maximize-2",
            "moon",
            "notebook-pen",
            "rotate-ccw",
            "sun",
            "x",
          ].map((name) => "icons/" + name + ".svg"),
        ]),
      ),
  ),
);
self.addEventListener("fetch", (e) =>
  e.respondWith(
    caches
      .open(key)
      .then(
        async (cache) => (await cache.match(e.request)) || fetch(e.request),
      ),
  ),
);
