# OrbitDesk

A spatial workspace for desktop and mobile browsers. Watch the light change over a procedurally drawn mountain range, write a note, and play a five-tone ambient chord.

![OrbitDesk at dusk](orbit1440.jpg)

## Try it

Open [index.html](index.html) after downloading the project. No build step is required. Serve over HTTPS or localhost for service worker caching.

- Drag desktop title bars and scroll over them to adjust window size. Use the bottom dock to hide or restore windows.
- Switch between Amber dusk and Blue hour. A seeded terrain generator keeps the mountain silhouettes consistent.
- Notes stay in local browser storage when available. Clearing site data removes them.
- Headset view arranges the open panels into two read-only views with horizontal disparity. It is an experimental browser preview without head tracking, lens correction or native app launching.

## Mobile layout

<img src="orbit390.jpg" width="320" alt="OrbitDesk with stacked windows on a phone">

## Development

The project uses Canvas 2D, Web Audio and browser storage. Run the smoke tests with Chrome installed using `npm install --prefix tests --no-save playwright` followed by `node tests/smoke.cjs`. The tests regenerate both screenshots using the current local time.

Interface icons come from [Lucide](https://lucide.dev/) under the [included license](icons/LICENSE).
