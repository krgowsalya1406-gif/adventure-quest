# Adventure Quest – Open World

A third-person 3D open-world adventure for desktop browsers, built with Three.js and Vite.

## Run it
Needs Node 20.19 or newer.

    npm install
    npm run dev          # http://localhost:5173
    npm run build        # production build in dist/
    npm run preview      # serve the build

## Controls
| Key | Action |
| --- | --- |
| W A S D / arrows | Move, or drive |
| Mouse (click to capture, or drag) / wheel | Look / zoom |
| Shift | Sprint (bicycle: pedal harder) |
| Space | Jump, or brake |
| C / X | Crouch / toggle walking |
| E | Talk, pick up, open, rest, drink |
| F | Enter or exit a vehicle |
| Left click | Use the equipped tool, or punch |
| M / I / J | Map / inventory and crafting / mission journal |
| V | Third or first person |
| O | Save a picture of the view |
| Q | Phone: bank, jobs, businesses, messages, contacts, map |
| T / H | Torch / horn |
| Esc or P | Pause |

**Fishing:** buy a rod (20 coins) from Nila or Old Koa, equip it in the inventory, face water and left click.
When the bobber dips, left click again. Old Koa buys your catch.

**Puppy:** press E beside the puppy near the village well to adopt Biscuit. He follows you and barks when a wolf is near.

**Fast travel:** open the map (M) and click any place you have already discovered.

**Christmas:** from 20 December to 6 January there is a tree in Willowbrook with snow and a present to open.

Walk into a ladder holding W to climb it.

## What is in the world
Willowbrook village, Port Sterling city, a farm, Whisperwood forest, the Emerald Jungle and its temple,
northern mountains, Hollow Echo cave, Silverveil Falls, the river and bridge, Coral Beach, the Secret Isle
and the abandoned Ironworks. There are 8 main missions, 6 side missions, 6 vehicles and 4 characters.

## Deploy to Render
1. Put this folder in a GitHub repository (include `package-lock.json`).
2. In Render choose **New > Blueprint** and pick the repository. `render.yaml` does the rest.

To set it up by hand instead: **New > Static Site**, build command `npm ci && npm run build`, publish directory `dist`.

## Tests
    pip install playwright          # uses an installed Google Chrome or Chromium
    npm run build && npm run preview &
    npm test

## Project layout
    src/data.js      game content (places, items, NPCs, missions) - edit this to add more
    src/core/        input, audio, saving
    src/world/       terrain, buildings, vegetation, collisions, weather
    src/entities/    player, camera, vehicles, NPCs, wildlife, pickups
    src/systems/     missions, inventory, survival, progression
    src/ui/          menus, HUD, map, styles
    public/models/   character models (GLB)

## Assets and limits
- Characters: KayKit Adventurers pack by Kay Lousberg, CC0. If a model fails to load, a simple built-in figure is used.
- Terrain, buildings, vehicles, wildlife, textures, music and sound effects are generated in code.
- The art style is stylised low-poly, not photorealistic.
- Swimming and climbing are animated in code (the model pack has no clips for them).
- Touch controls are a basic starting point and have not been tested on a phone.
- Saves live in the browser's localStorage, so they do not move between devices.
