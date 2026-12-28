# Nightshift

Nightshift is a night racing mini game for a Cloud9 event booth. A visitor picks a car, a jet or a boat, starts a short run, and can return to the menu for the next player.

Play in the browser: [https://rifugiozen.me/nightshift/](https://rifugiozen.me/nightshift/)

The GitHub Pages address [https://metrama183-lab.github.io/nightshift/](https://metrama183-lab.github.io/nightshift/) redirects to the same demo.

## What you can do

- Drive a car through a night city with traffic, tunnels, bridges and curved circuits
- Fly a jet over the same city and follow aerial gates
- Pilot a boat through the harbour and lagoon channels
- Open the 360° garage, buy vehicles with credits, and switch first-person view
- Use Free Road / Free Ride with no route timer
- Crash: hard car hits damage the chassis, a hard jet hit falls and explodes, a hard boat hit sinks, then the run recovers

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate / climb / throttle | Up arrow | On-screen arrows |
| Brake / dive | Down arrow | On-screen arrows |
| Steer | Left / Right | On-screen arrows |
| Drift or boost | Space | BOOST / DRIFT |
| Camera | C | VIEW |
| Sound | SOUND button | SOUND button |
| Back to menu | MENU | MENU |

A mouse or trackpad is enough for the garage: drag to rotate, scroll to zoom.

## Run locally

You only need Python 3. From this folder:

```bash
python3 -m http.server 5200 -b 127.0.0.1
```

Then open [http://127.0.0.1:5200/](http://127.0.0.1:5200/).

Optional: install the Three.js package used during development, then run the physics tests:

```bash
npm install
npm test
```

The game itself does not need `npm install`. Three.js is already in `vendor/three/`.

## Booth reset

Press MENU, or finish / crash a run, to return to the start screen. Credits and unlocked vehicles stay in the browser `localStorage`. To give the next visitor a clean booth machine, clear site data for this page.

## Project layout

- `index.html`, `run.js`: menu, HUD and game loop
- `drive.mjs`, `ride.mjs`: car, jet and boat simulation
- `coast.js`, `voyage.js`, `streets.js`: city, harbour and rendering
- `garage.mjs`, `studio.js`: vehicles and 360° showroom
- `materials/`: Poly Haven CC0 textures
- `vendor/three/`: Three.js runtime files

## Hackathon notes

This repository is the Category 3 entry for Cloud9 x JetBrains: Sky's The Limit Hackathon 2026.

- Methodology: [METHODOLOGY.md](METHODOLOGY.md)
- JetBrains tools: [TOOLING.md](TOOLING.md)
- License: [LICENSE](LICENSE)

JetBrains use is required for a valid submission. Read `TOOLING.md` before entering the project on Devpost.
