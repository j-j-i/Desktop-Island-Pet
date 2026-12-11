<h1 align="center">Desk Island</h1>

<p align="center"><b>A tiny 3D world that lives on your desktop, like a desk pet.</b></p>

<p align="center"><sub>Built on <a href="https://github.com/chaos-xxl/protocol-chaos"><b>OpenWorld</b></a> by <a href="https://github.com/chaos-xxl">@chaos-xxl</a>. See <a href="#credit">Credit</a>.</sub></p>

<p align="center">
  <img src="docs/fork/desktop.jpg" width="100%" alt="A Mac desktop with a lake-and-mountains wallpaper. In the bottom-right corner the castle world floats on top of the wallpaper as a small 3D island, with no window frame or background around it.">
</p>

[OpenWorld](https://github.com/chaos-xxl/protocol-chaos) grows a small 3D world from a person's life and shows it in a web browser. Desk Island takes it **out of the browser and onto the desktop**. The island floats in a corner of your screen, above your other windows, with no frame or background, while you work.

The major changes are:
1. **[The desktop app](#1-the-desktop-app)**
2. **[A new camera](#2-the-new-camera)**
3. **[A world of my own, Castle Lake](#3-a-world-of-my-own-castle-lake)**, with people who walk and fly

## 1. The desktop app

**Desk Island** ([`desk-island/`](desk-island/)) is a small Electron app for Mac. Windows is next.

- **Floats on top.** The window is see-through and frameless, so only the island shows. It stays above other windows, and on every desktop.
- **Lives in the menu bar.** Click the island icon for the menu:

  | Menu | What it does |
  |---|---|
  | **Hide / Show island** | Also from any app with **⌃⌥I** (Control-Option-I) |
  | **World** | Your own world, the magic school, or any of the seven example worlds |
  | **Size** | Small, Medium or Large |
  | **Corner / Snap to corner** | Put it in any corner of the screen |
  | **People** | None, or 1 to 5 people walking around |
  | **Motion** | Smooth (60 fps), Normal (30 fps) or Battery saver (15 fps) |
  | **Click through** | The mouse passes through the island to whatever is underneath |
  | **Ambient sound** | The world's soft background sound |

- **Move it anywhere.** Hold **Option** and drag the island. It remembers where you left it, and your other settings, next time.
- **Light on the battery.** It runs at 30 frames a second by default and slows down when it's hidden.

### Run it

You need [Node.js](https://nodejs.org) 20 or later.

```sh
npm install --prefix fangcun/viewer   # the 3D engine, once
cd desk-island
npm install                           # Electron, once
npm start
```

The island appears in the bottom-right corner, and its icon appears in the menu bar.

## 2. The new camera

<p align="center">
  <img src="docs/fork/camera.gif" width="520" alt="An animation of the castle world: dragging tilts the camera from a low side view to straight down from above, dragging sideways turns it, scrolling zooms in on the castle towers, dragging moves around while zoomed in, and a double-click eases back to the starting view. A caption names each move.">
</p>

The original turns the world sideways only. Desk Island adds:

| Do this | And the camera |
|---|---|
| **Drag up and down** | Tilts, from a low side view (12°) to almost straight down (80°) |
| **Drag sideways** | Turns the world, as before |
| **Scroll or pinch** | Zooms in toward the cursor, up to 4×, to see the details |
| **Drag while zoomed in** | Moves around the world |
| **Double-click** | Eases back to the starting view |

It works in every world, both in the desk app and in the browser. Two new options in the address bar help the desk app:
- **`?clear=1`** drops the background and the buttons, so the world can float.
- **`?fps=30`** caps the frame rate.

The share card now keeps the tilt, zoom and pan as well as the turn.

## 3. A world of my own: Castle Lake

<p align="center">
  <img src="docs/fork/castle-lake.jpg" width="100%" alt="A small 3D world: a stone castle with slate-roofed towers on a rock crag, a lit room cut into the cliff below it, a dark lake with lantern-lit rowing boats and a waterfall over the edge, stone stairs up the cliff, a snowy mountain with an owl tower, a pitch with golden goal hoops, a pine forest, and robed people walking and flying on brooms.">
</p>

This world grew from **Wren**, a fictional student at an original school of magic. Wren and the school are made up, and the world copies no film, book or game. Everything is built from blocks in code. There are no 3D model files.

Wren's 95 matters (classes, the library, broomstick sport, the lake, the highlands, the common room) pick a **new landform, Castle Lake**, made just for this world:

| Where | What's there |
|---|---|
| **The crag** (back left) | The school's three stone halls, joined by crenellated walls and a gatehouse. Floors follow how much each matter holds: classes have 4, the library 3, broomstick sport 3. |
| **In the cliff** | The common room, cut into the rock and lit warm, with its cat, bookshelf and curtains, looking over the water. |
| **The lake** (front left) | Rowing boats with lanterns, fish, a jetty, reeds, and a waterfall spilling over the front edge. |
| **The mountain** (back right) | Snow falling, snowy pines, the owl tower on a walled ledge, and a stone viaduct across to the castle. |
| **The pitch** (middle right) | Golden goal hoops and white lines. |
| **The forest** (front right) | Dark pines and fallen leaves. |

Stone stairs with lanterns climb the cliff from the shore to the gate.

### People who walk and fly

- **Walkers** stroll every walkable part of a world: shore, jetty, courtyard, pitch and forest edge. They climb steps, find their way around things, and stop for a while. Each one heads for open ground away from the others, so they spread out naturally.
- **Broom riders** loop over the pitch, the lake, the forest, the castle towers and the mountain. Each has its own height, speed and direction, and they rise, dip and lean into the turns.
- In the magic world everyone wears robes and pointed hats. In the other worlds, people walk around in everyday clothes.

### See it in the browser

```sh
npm install --prefix fangcun/viewer
node fangcun/user/serve.mjs
```

Then open http://localhost:5176/b/?world=wizard&walkers=5&walkerStyle=robes. To see the other sides, add `&az=90`, `180` or `270`.

## What I changed

| File | What it is |
|---|---|
| [`desk-island/`](desk-island/) | **New:** the desktop app |
| [`fangcun/user/b/main.js`](fangcun/user/b/main.js), `index.html` | The new camera, `?clear=1`, `?fps=` |
| [`fangcun/user/core/land/castlelake.js`](fangcun/user/core/land/castlelake.js) | **New:** the Castle Lake landform, used when a world's biggest matter has `"style": "castle"` |
| [`fangcun/user/core/place/castle.js`](fangcun/user/core/place/castle.js) | **New:** a stone castle hall, with arched lit windows, a steep roof, a bell cote and turrets |
| [`fangcun/user/examples/wizard/`](fangcun/user/examples/wizard/) | **New:** Wren's life story and matters, and three custom items: `wizard_castle`, `owl_tower` and `goal_hoops` |
| [`fangcun/user/b/walker.js`](fangcun/user/b/walker.js), `life.js` | **New:** walkers, and broom riders as an actor called `brooms` |
| `fangcun/user/core/land/index.js`, `core/place/index.js`, `derive.mjs` | Castle-style worlds use Castle Lake and castle halls |

Without the new options, the original seven worlds look and behave as before. The original tests pass: 74 of 74, and 85 of 86 with none failing.

## Credit

**OpenWorld and Protocol Chaos are by [@chaos-xxl](https://github.com/chaos-xxl) (Xue Xinglong)**, in **[chaos-xxl/protocol-chaos](https://github.com/chaos-xxl/protocol-chaos)**. That includes the world engine, the block builder, the landforms, the seven original worlds, the viewer and the memory protocol underneath. Desk Island adds to their work and couldn't exist without it.

- **The original project:** [github.com/chaos-xxl/protocol-chaos](https://github.com/chaos-xxl/protocol-chaos). Star it, follow it, or help build it.
- **The original README**, unchanged, is in **[ORIGINAL-README.md](ORIGINAL-README.md)**. It explains how OpenWorld and Protocol Chaos work, and how to grow a world from your own life.
- **The live demo of the original worlds:** [chaos-xxl.github.io/protocol-chaos](https://chaos-xxl.github.io/protocol-chaos/)

## Licence

Like the original, this project is under the [Apache License 2.0](LICENSE). The original copyright notice is kept in [NOTICE](NOTICE): © 2026 Xue Xinglong. Each original file changed here says so in a note at the top, and the changes are offered under the same licence.
