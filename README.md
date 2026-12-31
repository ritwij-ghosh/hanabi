# Atlanta Midtown Fireworks

Happy New Year fireworks simulator for Ritwij Ghosh. Click the night sky over an illustrated Atlanta Midtown skyline to launch peony, willow, or chrysanthemum shells.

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
- Use **Mute** to silence launch and burst sounds.

The skyline sits in the bottom third of the screen. Clicks on the buildings do not launch shells.

## Architecture

- `fireworkRegistry.ts` lists firework types. Add a type by implementing `FireworkType` and appending it to the registry.
- Enabled types are stored as a list (`enabledTypeIds`). The MVP picker selects one, but launch already picks at random from every enabled type.
- `backdropRegistry.ts` lists skylines. Add a backdrop by implementing `Backdrop` and appending it to the registry.

## Deploy

The app is a static Vite build and can go to Vercel as-is. This project was built for local review first.
