# Milky Way Learning Map

Explore the Milky Way, Andromeda, Triangulum, and Whirlpool in a browser-based 3D atlas. Each galaxy has its own interactive disk, searchable landmarks, source links, and guided tour. The Milky Way additionally includes the HYG star catalog subset, 6,292 positioned exoplanets from a NASA archive snapshot, eight planets, and five dwarf planets.

## Run locally

Use Node.js 22.12+ or a newer supported LTS and npm.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. The atlas uses local data and imagery files, so the running app works offline. Source links open the original references when connected.

```sh
npm run lint
npm run build
npx playwright install chromium
npm run test:e2e -- --workers=1
```

The production command checks TypeScript, builds the React app with Vite, and generates the existing static server entry point in `dist/server`. Playwright starts a local Vite instance and tests desktop and mobile Chromium.

## Explore

- Choose a galaxy at the top. Drag to orbit, right-drag to pan, and scroll to zoom. Touch controls support one-finger orbit and two-finger pan or pinch.
- Use the camera buttons for face-on, edge-on, Earth-facing where available, and reset views. The map scale bar follows the camera, including manual zoom.
- Pick a visible marker, choose a landmark, use search, or advance the tour. The inspector gives the object’s context, facts, and citations. **Return** restores the previous camera and scale.
- In the Milky Way, choose **Galaxy**, **Nearby**, or **Solar**. Use **Object focus** to rotate a planet or the Sun independently. Exoplanets with an orbital size also offer **View host system**.
- Use the simulation controls to advance time, then choose **Present** to reset. The detailed simulation is available in the Milky Way, where the map has stellar velocities and orbital periods.

Babylon.js draws the galaxy structures as models calibrated to approximate observed sizes. Markers identify catalog locations, estimates, and selected illustrative features. Individual stars in the rendered galaxy disks, gas and dust volumes, and speculative world surfaces are illustrative. The inspector includes telescope and spacecraft images where available. The atlas switches coordinate frames so light-year and AU distances remain meaningful at their respective scales.

[User guide](docs/START_HERE.md) · [Architecture and file map](docs/FILE_MAP.md) · [Data and image credits](docs/DATA_SOURCES.md) · [Changelog](CHANGELOG.md) · [Obsidian index](OBSIDIAN_INDEX.md)
# spaceAtlas
