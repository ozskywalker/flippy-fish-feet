# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

- **Dev server:** `npm run dev` (Vite with HMR)
- **Build:** `npm run build` (outputs to `dist/`)
- **Lint:** `npm run lint` (ESLint with react-hooks and react-refresh plugins)
- **Preview production build:** `npm run preview`
- **Deploy to GitHub Pages:** `npx gh-pages -d dist` (base path is `/flippy-fish-feet/`)

## Architecture

This is a single-component canvas-based game built with React 19 + Vite 7. The entire game lives in one file:

- `src/main.jsx` — Entry point, renders `<FlippyFish />` in StrictMode
- `src/flippy-fish.jsx` — The complete game: state management, game loop, input handling, and all Canvas 2D rendering

### Game structure in `flippy-fish.jsx`

The `FlappyFish` component manages three screens (`menu`, `play`, `over`) via React state. Game state lives in a `useRef` (`gameRef`) to avoid re-renders during the game loop. The game loop runs via `requestAnimationFrame` and handles physics, collision, pipe spawning, and drawing in a single `useEffect`.

Key game mechanics:
- **Gravity flipping:** Every ~8 seconds (`FLIP_INTERVAL=480` frames), gravity reverses
- **Jetpack pickups:** Spawn with `JETPACK_CHANCE=0.3` probability in pipe gaps
- **Lobster cutscene:** Triggered when collecting a jetpack; pauses gameplay and grants temporary "feet" power-up
- **Feet power-up:** Lasts `FEET_BOOST_DURATION=600` frames; modifies gravity (0.8x), flap force (1.25x), and collision box

All rendering is done with Canvas 2D draw helpers (no sprites/images). Drawing functions are standalone module-level functions: `drawFish`, `drawPipes`, `drawBackground`, `drawBubbles`, `drawSeaweed`, `drawParticles`, `drawJetpacks`, `drawHUD`, `drawLobsterSprite`.

## Lint Rules

- `no-unused-vars` ignores variables starting with uppercase or underscore (`varsIgnorePattern: '^[A-Z_]'`)
- ESLint flat config format with `eslint/config` imports
