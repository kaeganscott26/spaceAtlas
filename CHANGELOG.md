# Changelog

## Unreleased — four-galaxy Babylon.js atlas

### Atlas and navigation

- Rebuilt the interface around a galaxy switcher, a central map, a navigation panel, and a source-linked object inspector. Added responsive panels, an inspector shortcut for touch layouts, and a keyboard-accessible search.
- Added Andromeda (M31), Triangulum (M33), and Whirlpool (M51). Each contains a distinct galaxy model, catalog landmarks, tours, an Earth-facing camera, and telescope imagery.
- Preserved direct selection, search, guided tours, fly-to and Return, time controls, and object focus. Added face-on views, map zoom buttons, explicit scale presets, and a live perspective scale ruler. Orbit gestures no longer trigger clicks at the release point.
- Used separate coordinate frames for galactic disks, the heliocentric star catalog, the Solar System, and selected exoplanet host systems. External galaxies present observed landmarks with estimated or projected positions.

### Graphics and science

- Replaced Three.js and GSAP with Babylon.js rendering, cameras, animation, glow rendering, planet materials, and custom point shaders for the disk, stars, gas, and dust.
- Added spacecraft-derived texture maps, globe lighting, atmosphere rims, Saturn’s ring geometry, and independent rotation and zoom in Object focus. Identified where appearances use illustration, enhanced color, or partial observations.
- Used JPL elements and a Kepler solver for Solar System orbit geometry. Applied physical body sizes in AU and provided locator markers to help find planets from system scale.
- Aligned HYG positions and velocities with the galactic axes of the NASA Exoplanet Archive snapshot. Kept exoplanet map points at their host locations and added AU-scale orbital examples where the archive supplies a semi-major axis.
- Refined Milky Way landmark coordinates and gamma-ray lobes. Added locally bundled, credited images from Hubble and Webb for the galaxy inspector and selected landmarks.

### Project and checks

- Updated npm dependencies and the lockfile, retained React/Vite and the local production build, and removed the old renderer dependencies.
- Updated the README, user guide, architecture map, data credits, and Obsidian index. Added Playwright checks for all galaxy routes, picking versus drag, exoplanet host scale, and orbital geometry alongside the existing regression suite.

### Validation

- Milky Way migration checkpoint: rendered the disk, searched for Earth, and opened the Solar System and Babylon.js focus view in Chromium.
- Four-galaxy checkpoint: verified desktop and mobile switching, camera views, search, tours, imagery, drag versus pick, and the exoplanet host frame.
- Final regression: TypeScript/Vite build and Oxlint passed. Playwright reported 12 passing tests and four project-specific skips. A production browser check verified Earth’s corrected texture orientation and Saturn’s ringed globe. The production dependency audit found zero vulnerabilities. Vite still flags large catalog and rendering chunks.
