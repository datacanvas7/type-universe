# TYPE UNIVERSE

**Words become galaxies.** Type anything and every letter turns into its own world: a planet, a star, a pulsar, a spiral galaxy. It happens live, keystroke by keystroke. There is no Generate button.

### [Open it → type-universe.vercel.app](https://type-universe.vercel.app)

[![Watch the promo video](media/preview.gif)](media/type-universe-promo.mp4)

**Promo video, 42 s:** [landscape 16:9](media/type-universe-promo.mp4) · [vertical 9:16](media/type-universe-promo-vertical.mp4)

## What you can do

- **Type and watch.** The universe grows as you type. Shooting stars streak in with each keystroke.
- **Explore.** Drag to orbit, scroll to zoom, and click any world to read about it.
- **Change the mood.** Six presets: Deep Space, Supernova, Nebula Dreams, Frozen Cosmos, Golden Universe and Alien World.
- **Arrange it.** Arc, orbit, spiral or cascade, or draw the letters as constellations.
- **Your name.** Name mode builds a universe from a name, and the panel hides itself when you stop typing.
- **Keep it.** Download a PNG, or share a link that reopens the same universe.

## Run it locally

```bash
npm install
npm run dev
```

`npm run build` type-checks and writes the production site to `dist/`.

**Optional music:** put an audio file you have the rights to at `public/music/theme.mp3`. It starts when you type with sound on. Without it, the site plays its own synthesized ambient sound.

## How it works

- Each universe comes from the text plus a seed, so the same link gives the same result.
- Planets, atmospheres, rings and nebulae are GLSL shaders ([`src/shaders`](src/shaders)), not image textures.
- Ambient sound is synthesized in the browser with the Web Audio API ([`src/lib/audio.ts`](src/lib/audio.ts)).
- Detail scales with the device ([`src/lib/quality.ts`](src/lib/quality.ts)).

Built with React, TypeScript, Three.js, React Three Fiber, Zustand, Framer Motion, Tailwind CSS and Vite. The promo was made with Remotion, using footage recorded from the site itself.
