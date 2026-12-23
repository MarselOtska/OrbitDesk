# OrbitDesk design system

## Idea

The landscape is the product and the interface sits in it. One large clock, a few panes of dark glass, nothing else competing. Calm, precise, warm at the edges.

## Type

Hanken Grotesk Variable, self-hosted. Weight carries hierarchy, not extra families. The clock is the largest and lightest element; supporting text is the smallest. All changing numbers are tabular.

## Colour

Tokens live at the top of `src/desk.css`. White carries text, a cool off-white carries supporting text, and cream is the one accent: play, progress, open apps, focus and selection. Other colour comes from the environment. Text over a photograph always has a shade behind it.

## Layout

- Desktop: free windows in perspective.
- Tablet: the same, with a compact header.
- Phone or short screen: one scrolling column. Corner controls join the header.
- Targets are at least 44 px.

## Motion

- Windows coast briefly after a drag.
- Changing environment dips to black, so two places never cross-fade.
- Reduced motion turns off animation, parallax, coasting and the moving shader.

## Words

Plain verbs and sentence case. Say what happened and what to do next.
