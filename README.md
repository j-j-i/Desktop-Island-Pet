<h1 align="center">Desk Island</h1>

<p align="center"><b>A tiny magical world that lives on your desktop.</b></p>

<p align="center"><sub>Built on <a href="https://github.com/chaos-xxl/protocol-chaos"><b>OpenWorld</b></a> by <a href="https://github.com/chaos-xxl">@chaos-xxl</a>. See <a href="#credit">Credit</a>.</sub></p>

<p align="center">
  <img src="docs/fork/castle-lake.jpg" width="100%" alt="A small 3D world: a stone castle with slate-roofed towers on a rock crag, a lit room cut into the cliff below it, a dark lake with lantern-lit rowing boats and a waterfall over the edge, stone stairs up the cliff, a snowy mountain with an owl tower, a pitch with golden goal hoops, a pine forest, and robed people walking and flying on brooms.">
</p>

Desk Island takes [OpenWorld](https://github.com/chaos-xxl/protocol-chaos), which grows small 3D worlds from a person's life, and adds three things:
- a new world of its own: a school of magic on a castle crag above a lake
- little people who walk the grounds and fly on brooms
- camera controls and a see-through mode, so a world can float in a corner of your screen like a desk pet

Everything is built from blocks in code. There are no 3D model files.

## Showcase

### Castle Lake: a world of its own

The world above grew from **Wren**, a fictional student at an original school of magic. Wren and the school are made up, and the world copies no film, book or game. Wren's 95 matters (classes, the library, broomstick sport, the lake, the highlands, the common room) pick a landform made just for it:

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

- **Walkers** stroll every walkable part of the world: shore, jetty, courtyard, pitch and forest edge. They climb steps, find their way around things, stop for a while, and each one heads for open ground away from the others, so they spread out naturally.
- **Broom riders** loop over the pitch, the lake, the forest, the castle towers and the mountain. Each has its own height, speed and direction, and they rise, dip and lean into the turns.
- In the magic world everyone wears robes and pointed hats. People work in the other worlds too, in everyday clothes.

### A world as a desk pet

- **Tilt:** drag up and down to look from low down or from above.
- **Zoom:** scroll or pinch toward the cursor, up to 4×.
- **Pan:** drag to move around when zoomed in. Double-click to reset.
- **See-through mode:** `?clear=1` drops the background and the buttons, so the world can float over the desktop.
- **Battery saver:** `?fps=30` caps the frame rate.

The Desk Island app itself, a small window that floats on top of the desktop with a menu-bar icon, isn't in this repository yet.

## Try it

You need [Node.js](https://nodejs.org) 20 or later.

```sh
npm install --prefix fangcun/viewer
node fangcun/user/serve.mjs
```

Then open:

- **The magic school, with people:** http://localhost:5176/b/?world=wizard&walkers=5&walkerStyle=robes
- **See-through, for the desktop:** http://localhost:5176/b/?world=wizard&walkers=3&walkerStyle=robes&clear=1
- **Another side:** add `&az=90`, `180` or `270`.
- **The original seven worlds, now with walkers:** replace `wizard` with `runner`, `cafe`, `diver`, `gardener`, `illustrator`, `newmom` or `skier`.

## What I changed

| File | What it is |
|---|---|
| [`fangcun/user/core/land/castlelake.js`](fangcun/user/core/land/castlelake.js) | **New:** the Castle Lake landform, used when a world's biggest matter has `"style": "castle"` |
| [`fangcun/user/core/place/castle.js`](fangcun/user/core/place/castle.js) | **New:** a stone castle hall with arched lit windows, a steep roof, a bell cote and turrets |
| [`fangcun/user/b/walker.js`](fangcun/user/b/walker.js) | **New:** walkers, and broom riders as an actor called `brooms` |
| [`fangcun/user/examples/wizard/`](fangcun/user/examples/wizard/) | **New:** Wren's life story and matters, plus three custom items: `wizard_castle`, `owl_tower` and `goal_hoops` |
| `fangcun/user/core/land/index.js` | Castle-style worlds use Castle Lake |
| `fangcun/user/core/place/index.js` | Castle-style lots in a hill town are drawn as castle halls |
| `fangcun/user/derive.mjs` | A matter's `style` is carried into the world |
| `fangcun/user/b/main.js`, `index.html`, `life.js` | Tilt, zoom and pan; see-through mode; frame-rate cap; people |

Without the new options, the original seven worlds look and behave as before. The original tests pass: 74 of 74, and 85 of 86 with none failing.

## Credit

**OpenWorld and Protocol Chaos are by [@chaos-xxl](https://github.com/chaos-xxl) (Xue Xinglong)**, in **[chaos-xxl/protocol-chaos](https://github.com/chaos-xxl/protocol-chaos)**. That includes the world engine, the block builder, the landforms, the seven original worlds, the viewer and the memory protocol underneath. Desk Island adds to their work and couldn't exist without it.

- **The original project:** [github.com/chaos-xxl/protocol-chaos](https://github.com/chaos-xxl/protocol-chaos). Star it, follow it, or help build it.
- **The original README**, unchanged, is in **[ORIGINAL-README.md](ORIGINAL-README.md)**. It explains how OpenWorld and Protocol Chaos work and how to grow a world from your own life.
- **The live demo of the original worlds:** [chaos-xxl.github.io/protocol-chaos](https://chaos-xxl.github.io/protocol-chaos/)

## Licence

Like the original, this project is under the [Apache License 2.0](LICENSE). The original copyright notice is kept in [NOTICE](NOTICE): © 2026 Xue Xinglong. Each original file changed here says so in a note at the top, and the changes are offered under the same licence.
