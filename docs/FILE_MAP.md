# Architecture and file map

The project uses React for interface state, Babylon.js for rendering and animation, and Vite for development and production builds. Its normal entry point remains `npm run dev`.

| File | Responsibility |
|---|---|
| [src/main.tsx](../src/main.tsx) | React entry point and global styles |
| [src/App.tsx](../src/App.tsx) | Galaxy chooser, visual layout, search, inspector, guided tours, and controls |
| [src/App.css](../src/App.css) | Desktop, tablet, and mobile layout and styling |
| [src/panels.ts](../src/panels.ts) | Educational facts and source links for each catalog object type |
| [src/render/mapScene.ts](../src/render/mapScene.ts) | Babylon scene and camera lifecycle, world frames, picking, camera animation, scale ruler, and time controls |
| [src/render/galaxyGraphics.ts](../src/render/galaxyGraphics.ts) | Seeded stellar and gas distributions, dust and landmark effects, and GPU point shaders |
| [src/render/planetGraphics.ts](../src/render/planetGraphics.ts) | Globe meshes, maps, lighting, atmospheres, and Saturn’s rings |
| [src/render/focusScene.ts](../src/render/focusScene.ts) | Interactive close-up globe with independent camera and lighting |
| [src/render/hostSystem.ts](../src/render/hostSystem.ts) | AU-scale circular orbit models for exoplanets with listed orbit sizes |
| [src/data/atlas.ts](../src/data/atlas.ts), [src/data/externalGalaxies.ts](../src/data/externalGalaxies.ts) | Common galaxy profile, landmarks, inclinations, Earth distances, and tours |
| [src/data/galaxyData.ts](../src/data/galaxyData.ts), [src/data/coordinates.ts](../src/data/coordinates.ts) | Milky Way landmarks and sky-coordinate conversion |
| [src/data/orbits.ts](../src/data/orbits.ts), [src/data/solarSystem.ts](../src/data/solarSystem.ts) | JPL orbital elements, Kepler solver, and Solar System catalog |
| [src/data/localStars.ts](../src/data/localStars.ts), [src/data/exoplanets.ts](../src/data/exoplanets.ts) | Bundled HYG and NASA catalog snapshots |
| [src/data/observations.ts](../src/data/observations.ts), [src/data/planetAppearance.ts](../src/data/planetAppearance.ts) | Local imagery references and display parameters |
| [tests/](../tests/) | Playwright regression checks and screenshots for the atlas, simulation, and object focus |

## How the views fit together

React sends camera and selection commands to the scene. Babylon returns the selected ID, calibrated view radius and ruler, flight status, and simulation time. The active galaxy owns one map scene. Switching galaxies releases its WebGL resources and builds the next scene. The globe dialog loads its scene when opened and pauses map rendering while it covers the atlas.

| Frame | Origin | Distance per scene unit |
|---|---|---|
| Galactic disk | Active galaxy nucleus | 1,000 light-years |
| Nearby catalog | Sun | 10 light-years |
| Solar System | Sun | 1 AU |
| Exoplanet host system | Catalog host star | 1 AU |

Each frame owns its visible layers and defined camera limits. Camera flights interpolate the orbit target, viewing angles, and radius. When reduced motion is enabled, transitions place the camera immediately. Pointer picking uses screen-space distance to the currently visible catalog points. This makes small objects selectable without enlarging the physical mesh.

## Build and maintain

`npm run lint` runs Oxlint. `npm run build` produces the static client bundle and the existing static asset handler for Sites. `npm run preview` serves the build locally through Vite. `npm run test:e2e` starts a local test server on port 5177 and exercises desktop and touch layouts. The browser settings are in [playwright.config.ts](../playwright.config.ts).

The [star generator](../scripts/build-star-data.js) and [exoplanet generator](../scripts/build-exoplanet-data.js) regenerate the committed snapshots when their expected raw files are supplied. The renderer uses the committed data. For source and attribution details, see [Data and image credits](DATA_SOURCES.md).
