# Hanabi

Launch fireworks over Atlanta’s Midtown skyline, or play a continuous show in fullscreen.

## Run locally

```bash
cd /Users/ritwij/Desktop/stuff/code/hanabi
npm install
npm run dev
```

Then open the URL Vite prints (usually `http://localhost:5173`).

```bash
npm run build
npm run preview
```

## Play

- Click or tap the sky to launch the selected firework toward that point.
- Choose **Peony**, **Willow**, or **Chrysanthemum**.
- Press **Play** to start autoplay. All three types are enabled by default. You can still launch the selected shell by hand. **Pause** stops new automatic launches and lets the last bursts fade.
- Open **Autoplay settings** beside Play to change the launch frequency, intensity (1–5× launch density), burst size and horizontal spread. Higher intensity sends up more shells at random intervals. Select one or more firework types for autoplay. Changes apply to upcoming launches and are saved in this browser.
- Use **Reset** to restore the defaults. Press Escape or tap the settings button again to close the panel.
- Use the speaker to mute or restore sound. The fullscreen button appears on supported browsers.
- The logo and tagline stay centered for 0.5 seconds after their entrance finishes. Then move the pointer, tap the skyline or press Tab to reveal the controls. They fade with the cursor after 3.5 seconds of inactivity unless the settings panel is open.
- With the sky focused, press Enter or Space to launch. Use the arrow keys in the firework picker.

The skyline sits in the bottom third of the screen. Clicks on the buildings do not launch shells.

## Architecture

- `fireworkRegistry.ts` lists firework types. Add a type by implementing `FireworkType` and appending it to the registry.
- The picker sets `enabledTypeIds` for manual launches. `autoplay.ts` spaces out individual launches and draws from a separate selection. The simulation clock controls the pace.
- `backdropRegistry.ts` lists skylines. Add a backdrop by implementing `Backdrop` and appending it to the registry.

## Startup and sound

The interactive sky loads first. The app fetches the Midtown map and renderer separately while it prepares the clouds and five synthesized sound buffers. The skyline is built over several frames. Before the map arrives, shells still launch and produce direct sound. Building echoes need the map.

The lift and fuse start as soon as the browser grants audio access. On touchscreens this can happen on release. On iPhone the first tap also marks the page as media playback, so fireworks still sound when the silent switch is on. `soundDelay` in `midtown/soundPath.ts` controls whether the boom waits for travel time. It is `false` for now, so the report plays with the flash. Set it to `true` to restore the 0.6–1.2 second delay and the later building echoes. The simulation draws at about 30 fps when only the background is moving and returns to the display cadence for launches.

Run `node --test tests/*.test.mjs` for the simulation and audio regression tests. For a cold-start check, serve the production build, disable browser caching, throttle the connection and tap before the skyline appears. Check for one lift and fuse, then a boom. Repeat after rotating the device, muting and unmuting, and returning from another app.

## Midtown backdrop

The camera is fixed above the Georgia Tech side of the Downtown Connector, looking east with a slight turn south. A cylindrical projection fits One Atlantic Center on the left and distant Truist Plaza on the right. The renderer extrudes simplified footprints, draws façades and crowns in perspective, then caches the static view at the current screen resolution. Portrait layouts increase the vertical scale to keep the full skyline visible. Clouds and haze use the same wind field as firework smoke, with separate Brownian motion for each parcel.

### Map data

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The derived database in [midtown/map.json](midtown/map.json) is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The bundled data comes from an Overpass snapshot dated 2026-12-31. The map ships with the app and needs no external tile service or API key.

- Building rows contain the OSM way ID, modelled height in metres, storeys, residential flag and flattened east/north coordinates in metres relative to 33.780° N, 84.390° W.
- Road rows contain the road class and two east/north endpoints. Traffic follows connected, directed map segments. Highway lanes are modelled with different cruising speeds and small, independent Brownian variations in velocity. The cars, lane counts, trees and distant lights are simulated. No live traffic feed is used.
- Heights use map tags where available, with selected corrections and estimates in [extract.py](midtown/extract.py). Façades, rooftop details, camera altitude and lighting are artistic reconstructions.

References include the [NCR campus](https://www.kimley-horn.com/project/ncr-global-headquarters/), [1105 West Peachtree](https://www.skyscrapercenter.com/building/1105-west-peachtree-street-office-tower/28083), [The Mark](https://www.skyscrapercenter.com/building/the-mark-at-atlanta/43996) and the [Midtown Alliance development inventory for Hub Atlanta](https://ctycms.com/ga-midtown/docs/midtown-development-activity-071923.pdf). The Mark's 96 m height is estimated. Hub Atlanta uses 20 storeys at an estimated 3.5 m per storey.

Run `python3 midtown/extract.py` to refresh the data from Overpass or pass a saved Overpass JSON file as the first argument. Run `node --test tests/*.test.mjs` to check landmark placement, launch clearance and fireworks physics. Review a fresh render after updating the map since way IDs and building parts can change.

## Deploy

The app is a static Vite build and can go to Vercel as-is. This project was built for local review first.
