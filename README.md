# Pixel Pomodoro Garden

[![Deploy to GitHub Pages](https://github.com/idyogi/pixel-pomodoro-garden/actions/workflows/deploy.yml/badge.svg)](https://github.com/idyogi/pixel-pomodoro-garden/actions/workflows/deploy.yml)

**Live demo:** https://idyogi.github.io/pixel-pomodoro-garden/

A cozy **HTML5 Canvas + TypeScript** Pomodoro timer where focus sessions grow a pixel-art garden.

Built for people who want a tiny productivity tool that feels like a game: complete focus sessions, earn seeds, plant tiles, and slowly build a garden. Everything is local-first via `localStorage`.

## Features

- Focus / short break / long break Pomodoro modes
- Custom timer durations
- Pixel-art circular progress timer
- Clickable HTML5 Canvas garden grid
- Complete focus session = earn seed + grow plants
- Auto-planting reward loop for quick visible progress
- Local save with `localStorage`
- Demo helper button: **Complete Session**
- Procedural WAV sound effects with a saved Sound On/Off toggle
- GitHub Pages deployment workflow included

## Quick Start

```bash
npm install
npm run dev
```

Then open the local Vite URL.

## Build

```bash
npm run build
```

The static site will be generated in `dist/`.

## Project Structure

```text
pixel-pomodoro-garden/
├── index.html
├── src/
│   ├── main.ts
│   ├── sound.ts
│   └── style.css
├── public/sounds/
├── screenshots/
├── .github/workflows/deploy.yml
├── README.md
├── LICENSE
└── package.json
```

## Gameplay Loop

1. Start a focus timer.
2. Complete the session.
3. Earn one seed.
4. Existing plants grow one stage.
5. Plant seeds manually by clicking empty tiles, or let the app auto-plant one for immediate reward.

## Roadmap

- Sound effects and optional ambient music
- Daily streaks
- Plant collection book
- More plant types and seasonal themes
- Export/import save file
- Achievements
- PWA offline install

## License

MIT © IDYOGI
