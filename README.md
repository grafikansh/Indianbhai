# INDIANBHAI

**Created by Ansh**

**INDIANBHAI** is a lightweight, browser-based 3D open-world action game inspired by classic GTA-style city exploration, driving, and combat — engineered for Android mobile browsers, smart TVs, and desktop browsers with static Netlify hosting support.

## Features

- **Open-World Indian Coastal City**: Explorable 3D city with paved roads, zebra crossings, streetlamps, shops (including enterable interiors), houses, parks, palm trees, parked & traffic vehicles, and **INDIANBHAI** billboards.
- **5 Playable Modes**:
  - **Free Roam**: Explore the city, drive vehicles, collect weapons, and trigger police chases.
  - **Survival**: Fight escalating waves of hostile NPCs.
  - **Team Battle**: Fight alongside friendly allies against rival squads.
  - **Mission Battle**: Complete multi-stage city objectives (visit landmarks, collect briefcases, clear hostiles, reach extraction).
  - **Practice Mode**: Test movement, aiming, shooting, and reloading against range targets.
- **FBX Character Import System**: Upload `.fbx` models from device storage, preview in 3D, auto-scale and orient, detect skeletons/bones, retarget animations, switch active characters, or delete imported characters.
- **Vehicles & Traffic**: Auto-rickshaws, sedans, muscle cars, street bikes, and police interceptors with ambient road traffic and player enter/drive/exit controls.
- **Weapons & Pickups**: Pistol, Rifle, and Shotgun pickups placed across the city with weapon switching, aiming, firing, reloading, and pooled impact particles.
- **Wanted & Police System**: 5-star wanted indicator with pursuing police officers and cruisers that cool down when evading.
- **Mobile & Landscape Touch Controls**: Left virtual joystick, right-side camera drag, dedicated Jump, Run, Aim, Fire, Reload, Pickup, Interact, and Driving controls, plus full keyboard/mouse support (`WASD`, `Space`, `Shift`, `E`/`F`, `R`, `1-4`).

## Local Setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Production Build & Netlify Hosting

```bash
npm run build
```

This generates a static bundle in `dist/`.

### Deploy to Netlify

1. **Drag & Drop**: Run `npm run build` and drag the `dist/` folder into [Netlify Drop](https://app.netlify.com/drop).
2. **Git / CLI**: Connect the repository to Netlify (it reads `netlify.toml` automatically: build command `npm run build`, publish directory `dist`), or run:
   ```bash
   npx netlify-cli deploy --prod --dir=dist
   ```
