> [!NOTE]
> **This is a fork.** It is [j-j-i/Desktopisland](https://github.com/j-j-i/Desktopisland), a personal fork of [**chaos-xxl/protocol-chaos**](https://github.com/chaos-xxl/protocol-chaos) by [@chaos-xxl](https://github.com/chaos-xxl) (Xue Xinglong). OpenWorld, Protocol Chaos and everything below the line are their work. This fork adds a castle world, people who walk and fly, and camera controls for running a world as a desktop pet. The changes are listed in [What this fork adds](#what-this-fork-adds); the original README follows them, unchanged.

## What this fork adds

<p align="center">
  <img src="docs/fork/castle-lake.jpg" width="100%" alt="A small 3D world: a stone castle with slate-roofed towers on a rock crag, a lit room cut into the cliff below it, a dark lake with lantern-lit rowing boats and a waterfall over the edge, stone stairs up the cliff, a snowy mountain with an owl tower, a pitch with golden goal hoops, a pine forest, and robed people walking and flying on brooms.">
</p>

All of it is in the `castle-lake` branch. Everything new follows the original's rules in [COMPOSE.md](fangcun/user/COMPOSE.md): it is built from blocks in code, with no 3D model files, and uses fictional data only.

### A new world: the magic school, on a new landform called Castle Lake

- **[examples/wizard/](fangcun/user/examples/wizard/)** is an eighth example person: Wren, a fictional student at an original school of magic. Their 95 matters grow into the world above. Wren and the school are made up, and the world copies no film, book or game.
- **[core/land/castlelake.js](fangcun/user/core/land/castlelake.js)** is a new landform, used when the biggest matter has `"style": "castle"`. It does not reuse the hill town:
  - **Back left:** a rock crag with the school's halls on top, joined by crenellated walls and a gatehouse.
  - **In the crag:** a lit common room cut into the cliff face.
  - **Front left:** a lake with rowing boats carrying lanterns, fish, a jetty, and a waterfall over the front edge.
  - **Back right:** a snowy mountain with snow falling, the owl tower on a ledge, and a stone viaduct to the castle.
  - **Middle right:** a pitch for the goal hoops.
  - **Front right:** a pine forest.
  - Stone stairs with lanterns climb from the shore to the gate.
- **[core/place/castle.js](fangcun/user/core/place/castle.js)** draws a stone castle hall: arched lit windows, string courses, a steep roof with a bell cote, and turrets. Floors follow the matter counts, like every other building. It is also used for hill-town lots whose matter has the castle style.
- **Custom items** in [examples/wizard/user/items/](fangcun/user/examples/wizard/user/items/): `wizard_castle`, `owl_tower` and `goal_hoops`. All three pass `fangcun.mjs item`.

### People: walkers and broom riders

- **[b/walker.js](fangcun/user/b/walker.js)** adds small people who walk the world. It works in any world, with `?walkers=1…6` and `?walkerStyle=robes` for robes and pointed hats.
  - They walk on every walkable area: paths, beaches, piers, lawns and courtyards.
  - They climb steps, find their way around obstacles, and stop for a while between walks.
  - Each one picks spots away from where the others are or are heading, so they spread out.
- **Broom riders** are a new actor, `brooms`. Each rider loops round its own spot, rising, dipping and leaning into turns. Castle Lake has five: over the pitch, the lake, the forest, the castle and the mountain.

### Camera and display, for running a world as a desktop pet

All of these are in the B viewer, [b/main.js](fangcun/user/b/main.js):

- **Camera:** drag up and down to tilt the camera between 12° and 80°. Scroll or pinch to zoom toward the cursor, up to 4×. Drag to pan when zoomed in, and double-click to reset.
- **`?clear=1`:** a transparent background with the buttons hidden, so the world can float over the desktop.
- **`?fps=`:** caps the frame rate to save battery.
- **Share card:** it now keeps the tilt, zoom and pan as well as the turn.

Without these parameters, the seven original worlds look and behave as before. Castle Lake applies only to castle-style worlds, and the people appear only when asked for. A small Electron app, Desk Island, shows any of the worlds floating in a corner of the desktop. It lives outside this repository for now.

### Files changed

| File | Change |
|---|---|
| `fangcun/user/core/land/castlelake.js` | new: the Castle Lake landform |
| `fangcun/user/core/place/castle.js` | new: the stone castle hall |
| `fangcun/user/b/walker.js` | new: walkers and broom riders |
| `fangcun/user/examples/wizard/` | new: the eighth example world and its three custom items |
| `fangcun/user/core/land/index.js` | castle-style worlds use Castle Lake |
| `fangcun/user/core/place/index.js` | castle-style hill-town lots use castle halls |
| `fangcun/user/derive.mjs` | a matter's `style` is carried into world.json |
| `fangcun/user/b/main.js`, `index.html`, `life.js` | camera, transparent mode, frame-rate cap, people |

### Checked as CONTRIBUTING.md asks

- `npm test` passes: 74 of 74 storage tests, and 85 of 86 conformance tests with none failing.
- The seven original example worlds load with no errors.
- Castle Lake was looked at from all four directions (`?az=0`, `90`, `180`, `270`).

### Credit and licence

OpenWorld and Protocol Chaos are by [@chaos-xxl](https://github.com/chaos-xxl), © 2026 Xue Xinglong, under the [Apache License 2.0](LICENSE); see [NOTICE](NOTICE). This fork keeps that licence and that notice. The changes it makes are offered under the same licence, and each original file it changes says so at the top. To follow the project, or to help build it, go to [the original repository](https://github.com/chaos-xxl/protocol-chaos).

---

<p align="center">
  <a href="https://chaos-xxl.github.io/protocol-chaos/">
    <picture>
      <source type="image/avif" srcset="https://raw.githubusercontent.com/chaos-xxl/protocol-chaos/main/docs/media/hero-en.avif">
      <img src="https://raw.githubusercontent.com/chaos-xxl/protocol-chaos/main/docs/media/hero-en.jpg" width="100%" alt="Seven small 3D worlds, slowly turning: a lake with a running track, a harbour town, a snowy mountain, a terraced farm, an island, a family house and a flat in the city. Each grew from one fictional person's matters. The eighth tile says: the next world could be yours to build.">
    </picture>
  </a>
</p>

<h1 align="center">OpenWorld</h1>

<p align="center"><sub>Built on <a href="#underneath-protocol-chaos-keeps-the-matters">Protocol Chaos</a></sub></p>

<p align="center"><b>The things you live for grow into a world.</b></p>

<p align="center">
  <a href="https://chaos-xxl.github.io/protocol-chaos/"><b>See the worlds move</b></a> ·
  <a href="#run-it">Run it</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#build-it-with-us">Build it with us</a> ·
  <a href="docs/README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/protocol-chaos"><img alt="npm: protocol-chaos" src="https://img.shields.io/npm/v/protocol-chaos?label=protocol-chaos"></a>
  <a href="https://www.npmjs.com/package/protocol-chaos-fangcun"><img alt="npm: protocol-chaos-fangcun" src="https://img.shields.io/npm/v/protocol-chaos-fangcun?label=openworld"></a>
  <a href="PROTOCOL.md"><img alt="Specification: draft 0.3" src="https://img.shields.io/badge/specification-draft%200.3-informational"></a>
  <a href="https://github.com/chaos-xxl/protocol-chaos/actions/workflows/test.yml"><img alt="Tests" src="https://github.com/chaos-xxl/protocol-chaos/actions/workflows/test.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="License: Apache 2.0" src="https://img.shields.io/badge/license-Apache_2.0-blue"></a>
</p>

Tell your AI assistants about your life as it goes, and OpenWorld grows it into a small 3D place of your own. The matter with the most going on decides what kind of place it is: a hill town, a harbour, an island, a snowy mountain, a terraced farm, a family house, a flat in the city or a lake with a running track. The next two change a part of it, and the sizes follow how much each one holds.

The matters are kept by **Protocol Chaos**, the open memory protocol in this repository. Your assistants (Claude Code, Codex, Hermes, Kiro and others) record what you tell them in one repository that you own: as matters, in your own words, with every change on record, so that one assistant can pick up where another left off. OpenWorld reads a snapshot of that repository and draws it. The world is the top layer of this project, and the protocol is the layer it stands on.

> [!IMPORTANT]
> **OpenWorld is early, and looking for people who make 3D worlds.** The product, its rules and its road are worked out, and the whole path runs today, from a sentence you tell an assistant to a world on your screen. The worlds themselves (terrain, water, light, materials, motion) are where help is needed most. [Build it with us](#build-it-with-us).
>
> If you would like a world of your own one day, ⭐ star the repo to follow along.

## Seven people, seven worlds

The worlds above belong to seven fictional people. Each has a life story and about 115 matters, kept as a Protocol Chaos repository in [fangcun/user/examples/](fangcun/user/examples/README.md). Nothing is placed by hand: one set of rules computes every world from its repository. Here are three, with what each part grew from. Click a picture to open the live world.

<table>
<tr>
<td width="40%" valign="top"><a href="https://chaos-xxl.github.io/protocol-chaos/worlds/newmom.html"><img src="https://raw.githubusercontent.com/chaos-xxl/protocol-chaos/main/docs/media/worlds/newmom.jpg" width="100%" alt="A family house with a yard. Its front is cut open, showing six rooms."></a></td>
<td valign="top">

**A family house.** A product designer with a nine-month-old daughter.

- **Her daughter, 79 matters.** The largest makes this a family house with a yard, its front cut open like a doll's house, with one room for each part of that matter. The crib is in the nursery, the tall cabinets and curtains from the renovation are in the living room, the stroller waits on the path and the toys lie on a blanket.
- **Her job, 14.** Two buildings at the side, for its two largest parts.
- **Recovering from the birth, 7.** A running loop in the yard.
- **Landmarks come from matters too.** The giant panda is a family trip planned for the week her daughter turns one, and the tower stands in the park across from the flat they are moving into.

</td>
</tr>
<tr>
<td width="40%" valign="top"><a href="https://chaos-xxl.github.io/protocol-chaos/worlds/cafe.html"><img src="https://raw.githubusercontent.com/chaos-xxl/protocol-chaos/main/docs/media/worlds/cafe.jpg" width="100%" alt="A harbour town: three buildings along a stone quay, and the sea in front with a temple on a rock."></a></td>
<td valign="top">

**A harbour town.** He runs a café, roasts his own beans and surfs before opening.

- **The café, 57 matters.** A harbour town: three buildings along the quay, one for each of the café's three largest parts, with floors by the number of matters in each. The part with the espresso machine sets tables and parasols out on the promenade.
- **Surfing, 16.** The sea takes the front third, cut open to show what is under the water, with palms and a surfboard on the sand.
- **Home, 29.** He lives above the café with his partner and a ginger cat: a cut-away cottage on the slope.
- **Landmarks.** The temple on the rock is a sunset he plans to see in Bali during a surf camp. The TV tower behind is Shanghai, where he is looking at spaces for a second café.

</td>
</tr>
<tr>
<td width="40%" valign="top"><a href="https://chaos-xxl.github.io/protocol-chaos/worlds/skier.html"><img src="https://raw.githubusercontent.com/chaos-xxl/protocol-chaos/main/docs/media/worlds/skier.jpg" width="100%" alt="A snowy mountain with pine forest, a chairlift and a lake at its foot."></a></td>
<td valign="top">

**A snowy mountain.** A software engineer who spends every winter weekend teaching snowboarding.

- **Snowboarding, 50 matters.** A snowy mountain 11 metres high, with two runs through the pines and a chairlift whose chairs move. Snow falls over the whole mountain, because one of these matters is about skiing.
- **Home, 27.** A cut-away log cabin at the foot, with the tall cabinets and curtains of the flat he is renovating for his parents.
- **Work, 18.** Two office buildings at the foot of the mountain, for its two largest parts.
- **Landmarks.** The ski jump is the one his seasonal flat looks out on, and the cathedral stands two streets from his parents' home.

</td>
</tr>
</table>

<p align="center"><img src="https://raw.githubusercontent.com/chaos-xxl/protocol-chaos/main/docs/media/turn-family-house.jpg" width="100%" alt="The family house seen from the front, the right, the back and the left."></p>

<p align="center"><sub>The family house from the front, the right, the back and the left. On the <a href="https://chaos-xxl.github.io/protocol-chaos/">live page</a>, drag to turn a world and switch on its sound.</sub></p>

## How it works

~~~mermaid
flowchart LR
  you(["You"]) -->|talk| agents["Your AI assistants<br/>Claude Code · Codex<br/>Hermes · Kiro · …"]
  agents <-->|"read and record<br/>over MCP"| repo[("Your repository<br/>matters · your words<br/>every change")]
  repo -->|"read-only<br/>snapshot"| world["OpenWorld<br/>one offline page"]
~~~

### Underneath: Protocol Chaos keeps the matters

People tell their assistants about trips, renovations, a new job, a child, a training plan. Each sounds like a one-off, and most belong to something larger. Protocol Chaos keeps them as **matters** (Events, in the specification) in one repository the user holds, where every connected assistant can read them, add to them and connect them.

- **A matter** has a title and a state, where it stands now, and its goal, constraints and plan in plain language. It can belong to larger matters, and it can refer to the people, places and things involved.
- **Your words are kept as you said them.** An assistant marks what it infers, with the basis, and your corrections win.
- **Every change is a revision** naming the assistant that made it and the words it rests on. Assistants write under their own names, never as you, and the server never reorganises matters on its own.
- **Answer first, record after.** An assistant answers you, then records what changed. An organizer folds the recorded words into the matters later, so the next conversation, in the same assistant or another, starts from where things stand.
- **The repository is yours.** It is a file on your computer, or on your own server when several computers share it. Protocol Chaos runs no service of its own.

Any MCP client can take part. The [specification](PROTOCOL.md) defines the records and operations, and the [conformance tests](conformance/README.md) check any server against it.

This is part of the designer's repository, the one the family house grew from. Each number counts a matter together with all its parts.

~~~text
79  Her daughter, born in March 2026
16  ├── Renovating a flat across from the park, moving in summer 2027
 9  ├── Feeding: breast milk, frozen milk and first solids
 8  ├── Family money: mortgage, rent and the renovation
 7  ├── Living with her mother-in-law, who came to help
 6  ├── Sleep: night waking and sleep training
 6  ├── Eczema since she was two months old
    └── …
14  Product designer, back at work after maternity leave
 7  Postpartum recovery
~~~

### On top: OpenWorld draws them

OpenWorld reads a read-only snapshot of that tree: each matter's id, title, state and parents, and nothing else.

1. **Count.** A top-level matter counts itself and all its parts. Cancelled ones are left out, and top-level matters about the same kind of place are counted together.
2. **Judge.** Your own assistant reads the titles and decides which kind of place each top-level matter belongs to, and which objects a matter involves: a crib, a surfboard, a chairlift, a landmark. It writes this down in a file next to the snapshot. OpenWorld itself calls no model.
3. **Build.** The largest matter picks the landform, and the next two change a part of it. Sizes follow the counts: a building for each part, with floors by its number of matters; a cut-away room for each part; the height of the mountain; the width of a field. Landmarks are small programs your assistant writes, which OpenWorld checks before drawing them ([ITEMS.md](fangcun/user/ITEMS.md)).
4. **Pack.** About 7,000 lines of JavaScript turn all of it into triangles, with no models and no image textures, and three.js r187 draws them. Everything packs into one HTML page that opens offline and carries no titles.

The world shows how a life is made up. It shows no text, progress or states. It does not change as time passes, only when your matters do, and the same repository always grows the same world.

| When the largest matter is about | The place is |
|---|---|
| Work, a shop, a studio | A hill town, or a harbour town when one of the next two is the sea |
| The sea: diving, surfing, islands | An island |
| Skiing, climbing, travel | A snowy mountain |
| A garden or fields | A terraced farm |
| Home, with a child or a dog | A family house with a yard |
| Home, with neither | A flat in an old block in the city |
| Running and other sport | A lake with a running track |
| A forest: hiking, camping | Not built yet |

The full rules, including what the other two matters become in each place, are in [COMPOSE.md](fangcun/user/COMPOSE.md), in Chinese for now.

## Run it

### The seven worlds, on your computer

No accounts and no API keys. Requires Node.js 20 or later.

~~~sh
git clone https://github.com/chaos-xxl/protocol-chaos
cd protocol-chaos
npm install --prefix fangcun/viewer
node fangcun/user/serve.mjs
~~~

It prints a link for each of the seven people. Drag to turn a world, double-click to come back to the front, and switch on the ambient sound in the corner. `?az=180` starts from behind and `?still=1` stops the motion. [fangcun/README.md](fangcun/README.md) maps the code.

### Your own world

1. **Connect your assistants to one repository.** On macOS or Linux, with Node.js 20 or later:

   ~~~sh
   npx protocol-chaos init
   ~~~

   The installer finds the assistants on your computer and connects the ones you choose. It has setup for Claude Code, Codex, DeepSeek Harness, Hermes, Kiro, Cursor, OpenCode, OpenClaw, Claude Desktop, GitHub Copilot and Pi, and it can import their existing memory files after showing you what it would read. [Setup details](server/README.md#installer).

   Or, in Claude Code, Codex or GitHub Copilot CLI, install the plugin instead. It brings the same server, a skill with its instructions, and a map of your open matters before the first answer of a session ([integrations/agent-plugin](integrations/agent-plugin/README.md)). In Claude Code:
   ~~~text
   /plugin marketplace add chaos-xxl/protocol-chaos
   /plugin install protocol-chaos@protocol-chaos
   ~~~
2. **Talk as you usually do.** Plans, trips, work and family become matters as they come up.
3. **Ask to see your little world.** Give an assistant that can run commands on your computer this guide, and ask it to show you your world:

   ~~~text
   https://github.com/chaos-xxl/protocol-chaos/blob/main/fangcun/user/JUDGE.md
   ~~~

   It exports a read-only snapshot, judges each top-level matter and runs `npx protocol-chaos-fangcun --open`. The page is written to `~/.protocol-chaos/fangcun/fangcun.html`. To share your world, save a share card from the corner of the page: it has no text on it.

## Where it stands

| | What works | Not yet |
|---|---|---|
| **OpenWorld 0.4** | Eight kinds of place, each with its own rules for the other two matters. A world grown from a real repository through the user's own assistant, packed into one offline page with turning, ambient sound and share cards. The seven example worlds run at 60 frames per second on a recent Mac. | A forest landform. Checks on phones, Safari, Firefox and Windows. A first round with real users. |
| **Protocol Chaos, draft 0.3** | The specification, 89 conformance checks, the reference server (0.3.1 on npm), and a second implementation in Python written from the specification alone. Both implementations pass every check. Setup and removal are tested for eleven assistants. | Real sessions recorded for most assistants: done for Hermes, and in part for DeepSeek Harness. Deletion, matters shared by several people, and recognising the same person across applications. |

[The status page](docs/status.md) lists each assistant, what its model is shown, and how to verify it in ten minutes.

## Build it with us

OpenWorld is at its beginning. I've worked out what it is, the rules a world follows and where it goes next, and I'll keep driving them. What it needs now is people who make 3D worlds: technical artists, graphics programmers, indie game developers, or anyone who builds lovely little scenes for fun. If that's you, I'd be glad to build this with you.

— Chaos ([@chaos-xxl](https://github.com/chaos-xxl))

**Where help is wanted most**

| Area | What would help |
|---|---|
| **Terrain and water** | More natural hills, slopes, creeks and waterfalls; the cut-away sea |
| **Light, materials and style** | Today it is a warm clay look, and it can be far better |
| **Motion** | Wind, water, birds and the camera, as fixed loops that never show progress |
| **Props** | Sixty-odd procedural buildings, trees, furniture and landmarks; more of them, and finer |
| **New landforms** | People whose largest matter is a forest have no place of their own yet |
| **Phones and interaction** | Performance on phones; opening a part to look inside; a photo mode |

**How to start.** Run the seven worlds, pick one and look at it from four sides (`?az=0`, `90`, `180`, `270`). Whatever bothers you most is a good place to begin, such as a stiff waterfall, flat light or a lonely tree, or take one of the [good first issues](https://github.com/chaos-xxl/protocol-chaos/labels/good%20first%20issue). The code is plain JavaScript, with three.js as its only runtime library: one file per landform in [fangcun/user/core/land/](fangcun/user/core/land/) (the hill town is in [core/place/](fangcun/user/core/place/)), the props in [library.js](fangcun/user/core/library.js), and the renderer, motion and sound in [fangcun/user/b/](fangcun/user/b/). Before a pull request, look at the seven people from four directions, check that the motion stays at 60 frames, and use fictional data only.

**The protocol welcomes help too.** Cases from real use where it falls short, implementations in other languages (the conformance suite tells you when yours is right), setup for more assistants (each one is an object in [server/install.mjs](server/install.mjs)), and real-session checks of an assistant you use.

**Where to talk.** [Discussions](https://github.com/chaos-xxl/protocol-chaos/discussions) for questions and ideas, [issues](https://github.com/chaos-xxl/protocol-chaos/issues) for bugs and proposals, and a private report for security problems, as [SECURITY.md](SECURITY.md) describes. [CONTRIBUTING.md](CONTRIBUTING.md) explains how changes are decided.

## Protocol Chaos in detail

**Connected plans. Shared memory. Yours to keep.** An open memory protocol and MCP server for personal AI assistants. This part is for people who want to use the repository on its own, build on it or implement it. The server is also listed on [Glama](https://glama.ai/mcp/servers/chaos-xxl/protocol-chaos), where you can browse its tools.

### Use the memory on its own

After `npx protocol-chaos init`:

1. **Tell one assistant about an ongoing plan.** For example: “I'd like to get into street photography, but only at weekends.”
2. **Continue in a new conversation.** Ask what you said about photography, in the same assistant or another connected one.
3. **Change a constraint**, and check that the next conversation reads the new plan.

The installer can select a connected assistant to organize newly recorded words in the background. If none is available, your assistant is prompted to update the matter in the conversation. Hermes uses its own [plugin](integrations/hermes/protocol-chaos/README.md). [How organizing works](server/README.md#organizing-in-the-background).

Use <code>npx protocol-chaos doctor</code> to check connections and <code>npx protocol-chaos uninstall</code> to undo setup. The repository is kept. [Your data](#your-data).

<details>
<summary>Manual MCP setup and multiple computers</summary>

To connect an assistant by hand instead, add the reference server under the name `protocol_chaos`:

- **Claude Code:**

  ```sh
  claude mcp add --scope user protocol_chaos -- npx -y protocol-chaos@0.3
  ```

- **Codex**, in `~/.codex/config.toml`:

  ```toml
  [mcp_servers.protocol_chaos]
  command = "npx"
  args = ["-y", "protocol-chaos@0.3"]
  ```

- **Claude Desktop, Cursor, Kiro** and other clients configured in JSON (`claude_desktop_config.json`, `~/.cursor/mcp.json`, `~/.kiro/settings/mcp.json`):

  ```json
  { "mcpServers": { "protocol_chaos": { "command": "npx", "args": ["-y", "protocol-chaos@0.3"] } } }
  ```

For assistants on several computers, run the server over HTTP and issue each assistant its own token: [remote setup](server/README.md#remote).

Manual setups should include the [standing instructions](docs/agent-guide.md#server-instructions), so assistants know when to read and record. The <code>init</code> command sets these up for supported clients.

</details>

### For personal-agent builders

A personal agent needs to keep track of the user's ongoing plans before it can decide what belongs on a home screen or in an answer. A broad goal, a plan within it and a recent change carry different meaning, even when all three could become cards. Protocol Chaos gives them a structure you can maintain over time: each matter has an identity, a current state, goals and constraints, links to larger matters, and the words and revisions behind it.

OpenWorld is one view built from these records. A planning page, a daily summary, or an answer about one matter with the user's current constraints can be built from the same records. Your app decides what to show, how to rank it and how to explain the choice.

Start with the directory returned by <code>context_pack</code>, read selected matters with <code>event_get_protocol</code>, and record new words with <code>event_note</code>. The [agent guide](docs/agent-guide.md) explains how to maintain them.

### What the protocol defines

| Part | What it is |
|---|---|
| **Events** | A matter: its title, state and progress; its goal, constraint and plan, in natural language; the people, places and things it involves; and the larger Events it is part of. |
| **Accounts** | The user's words an Event rests on, kept verbatim and never edited. |
| **Entities** | The people, animals, things and places the user refers to, the user included, each described by one-fact Statements. |
| **Revisions** | Every change, naming who made it and the words it rests on. |
| **Grants** | What each assistant may read, write, deliver, export or administer, for how long, and which actions need the user's own words. |
| **Uses** | Every response that carried content: which assistant, which Events and references, at which commit. Never the words themselves. |
| **Tasks** | One pending action with a time, kept apart from Events until the user's words make it a matter. |
| **Writer rules** | What to record and what not to, so that every assistant writing to the same repository behaves the same way. |
| **Levels** | Core, and the optional levels Entities, Authorization, Trace, Tasks, Search, Sync, Undo and Remote. |

How a client finds the Events a conversation is about, how it ranks them and when it tidies up are left to the client. The full rules are in **[PROTOCOL.md](PROTOCOL.md)**.

### Implementing the protocol

1. Read [PROTOCOL.md](PROTOCOL.md) and start with the Core level (§12).
2. Offer the operations as MCP tools (§9.1): over stdio on one computer, or over streamable HTTP, with a credential for each client, when several computers share a repository (§9.2).
3. Test your server, whatever its language, with no need to clone anything:

   ```sh
   npx -y -p protocol-chaos@0.3 protocol-chaos-conformance --stdio "node my-server.js --data {tmp}"
   ```

   `{tmp}` becomes a fresh, empty directory for each server the suite starts. The tests write data, so they refuse to run against a repository that is not empty.

The specification is meant to be enough on its own: you should not need to read the reference server to implement it.

### Your data

- By default, the reference server stores your repository at <code>~/.protocol-chaos/repository.json</code>. It belongs to you and can be exported and moved to another conforming server (§8.6).
- The reference server keeps it in one file on the computer it runs on. Protocol Chaos has no server of its own, and the reference server sends nothing to one. Two things leave the computer, both to the model of an agent you connected, through that agent's provider: when `init` set up an organizer, the matter being organized and its recent words; and when you agree to an import, the text of the memory files it reads (keys, tokens and long numbers hidden). Over HTTP the server answers only assistants that hold a token you issued.
- An assistant reads only what its Grant permits, and the owner can revoke a Grant at once (§8.7). Every response that carries content is recorded as a Use naming the assistant, the Events and references, and the commit (§8.8), so the owner can ask what was done with a person or a matter. A server without the Authorization and Trace levels reads everything and records nothing; connect only assistants you would trust with all of it. What an assistant reads enters its model context and is processed by its provider.
- Assistants are told never to record passwords, tokens or identity-document numbers (§7).
- OpenWorld reads a snapshot on your computer and writes one page there. Nothing is uploaded, and nothing is written back to the repository.

### Next for the protocol

- Real-session validation of recording, organizing and retrieval, one client at a time, recorded in [the status page](docs/status.md).
- More agents for `init`, a few at a time: next Antigravity, Devin Desktop and Devin CLI, Cline, Kilo Code and Gemini CLI.
- Recognising the same person across applications automatically (§13).
- Deleting or forgetting content, and how that meets the Use log (§13).
- Events held by several people (§13).

The [changelog](CHANGELOG.md) lists every release.

## FAQ

**Does OpenWorld send my matters anywhere?** No. It reads a snapshot on your computer and writes one page there. Your own assistant does the judging, so the titles it reads go to that assistant's model provider, as anything else it reads does.

**Do I need Blender, a GPU service or API keys?** No. The world is computed in JavaScript and drawn by three.js in your browser.

**Why does the world show no text or progress?** It shows how a life is made up. Matters move at their own pace, and the world does not count anything down or ask you to finish it.

**Do I need several assistants?** No. One assistant can use the same matters across new conversations. Connecting more lets them share the records, and the world grows from all of them.

**What if my AI account becomes unavailable?** The matters already saved in your repository stay on your computer or server. Another compatible assistant can use them, or you can move them to a conforming implementation. Conversations that were never saved there are not covered.

**Which assistants work with it?** Any MCP client. `init` sets up the eleven listed above. Over HTTP, the Remote level, assistants on other computers and cloud assistants that can reach your server share the same repository.

**Where is my data?** The repository is stored where you run the server. Content an assistant reads, or the organizer processes, may be sent to that assistant's model provider. See [Your data](#your-data).

## Repository contents

| Path | |
|---|---|
| [fangcun/](fangcun/README.md) | OpenWorld (方寸 in Chinese): grows a small 3D world from a repository and packs it into one offline page. The guide for assistants is [JUDGE.md](fangcun/user/JUDGE.md), and the rules are in [COMPOSE.md](fangcun/user/COMPOSE.md). |
| [PROTOCOL.md](PROTOCOL.md) | The specification. Normative. |
| [conformance/](conformance/README.md) | Conformance tests that check any server over MCP. |
| [server/](server/README.md) | The reference server, at every level from Core to Remote: over stdio on one computer, or over HTTP for several. |
| [implementations/python/](implementations/python/README.md) | A second implementation, in Python, written from the specification alone by a writer who had not read the reference server, with its list of the places the text was ambiguous. |
| [docs/agent-guide.md](docs/agent-guide.md) | How an assistant can use a repository well: answer first, record after, organise later. Not normative. |
| [docs/cases-draft-0.3.md](docs/cases-draft-0.3.md) | Sixty cases for draft 0.3 (Grants, Uses, Tasks, strength, Links and the edges) with what the protocol expects. Not normative. |
| [integrations/hermes/](integrations/hermes/protocol-chaos/README.md) | A plugin for [Hermes Agent](https://github.com/NousResearch/hermes-agent): a session overview, background recording and organizing, and optional per-turn context selection. |

## About

OpenWorld and Protocol Chaos were created by Xue Xinglong ([@chaos-xxl](https://github.com/chaos-xxl)), and are part of the Chaos family, alongside Doctor Chaos. They are licensed under the [Apache License 2.0](LICENSE). OpenWorld draws with [three.js](https://threejs.org) (MIT).
