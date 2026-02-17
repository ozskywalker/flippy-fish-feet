# Flippy Fish Feet

**An AI experiment built with the kids** — we used AI to help us make a game, and this is what came out of it.

## What is it?

A Flappy Bird-style browser game where you guide a fish through coral pipes underwater. But there's a twist (several, actually):

- **The current flips!** Every ~8 seconds gravity reverses, so you have to swim the other way.
- **Jetpacks appear** in the gaps between pipes. Grab one and...
- **A lobster shows up** and gives your fish **feet**. With sneakers.
- **Feet = power.** You get stronger flaps and lighter gravity for a limited time.

## How to play

- **Space / Up Arrow / Click / Tap** to swim
- Don't hit the pipes or the edges
- Collect jetpacks for a lobster visit and temporary feet power

## Running it locally

```bash
npm install
npm run dev
```

Then open the URL shown in your terminal.

## Building

```bash
npm run build
```

Output goes to `dist/`. The app is configured for GitHub Pages deployment at `/flippy-fish-feet/`.
