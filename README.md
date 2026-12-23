# OrbitDesk

A spatial workspace in the browser. Arrange notes, a focus timer, generative music and 3D models inside a landscape, then bring them into your room with a camera, your hands or AR.

**[Open OrbitDesk](https://marselotska.github.io/OrbitDesk/)**

![OrbitDesk with Music and Notes floating over a lake at sunrise](orbit1440.jpg)

## What it does

- **Six environments.** Sunrise, Aurora, Garden, Lunar, Harbour and Void. One GLSL shader lights and animates them: moving water, aurora curtains, a clouded Earth, twinkling stars. Each has its own synthesised ambience.
- **Seven apps.** Music (three generative pieces), Notes (several, with Markdown export), Focus (work and break timer that survives a reload), Gallery, Cinema (local video), Studio (GLB viewer) and Weather.
- **Windows with depth.** Drag them, push them back with the scroll wheel, or do both from the keyboard. The layout is restored on the next visit.
- **Command menu.** `Cmd K` or `Ctrl K` reaches every app, environment and setting.
- **Hand tracking.** Pinch to press and drag, pinch with both hands to pull a window closer.
- **AR.** On ARCore phones, WebXR places a live card with your clock, timer and note on a real surface.
- **Works offline** after the first visit, and installs as an app.

| Shortcut | Action |
| --- | --- |
| `Cmd K` / `Ctrl K` | Command menu |
| `1` to `7` | Open or close an app |
| `Z` | Hide everything but the view |
| `M` | Environment sound |
| `?` | How it works |

<img src="orbit390.jpg" width="320" alt="OrbitDesk on a phone, with windows stacked in one column">

## Privacy

No account and no analytics. Notes, layout and timer live in the browser's local storage. Camera frames are processed on the device and never uploaded. The only third-party request is Weather, which sends the city you type to [Open-Meteo](https://open-meteo.com/).

## Device support

The workspace runs in current desktop and mobile browsers, and falls back to a still photograph without WebGL. Hand tracking needs a camera. Placing in AR needs Chrome on an [ARCore phone](https://developers.google.com/ar/devices).

The automated tests cover the workspace, offline use and hand-tracking start-up with a simulated camera, in Chrome. WebXR, real-hand tracking and the Android app have not yet been tested on physical devices.

## Development

```sh
npm install
npm run dev
npm run build
npm test        # runs against the build, needs Google Chrome
```

| Path | Purpose |
| --- | --- |
| `src/world.ts` | Panorama shader and adaptive resolution |
| `src/main.ts` | Windows, layout, settings and shortcuts |
| `src/apps.ts`, `src/studio.ts` | The seven apps |
| `src/music.ts` | Web Audio synthesis |
| `src/input.ts` | Pointer, keyboard, camera and hand input |
| `src/xr.ts` | WebXR hit testing and anchors |
| `android/` | Native ARCore companion that anchors a clock to a surface |

Build the Android companion with JDK 17 and Android SDK 35: `cd android && ./gradlew assembleDebug`.

The visual system is described in [DESIGN.md](DESIGN.md). Photography, icon, font and library credits are in [licenses.txt](public/licenses.txt).

## Licence

Copyright (c) 2026 MarselOtska. All rights reserved. The source is public for viewing only: copying, modifying, redistributing or reusing it needs written permission. See [LICENSE](LICENSE). Third-party material keeps its own licences.
