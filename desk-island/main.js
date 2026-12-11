// Desk Island: an OpenWorld world floating on top of the desktop, like a desk pet.
// A frameless, see-through, always-on-top window in a screen corner, with a menu-bar / tray icon.
const { app, BrowserWindow, Tray, Menu, screen, nativeImage, globalShortcut, ipcMain } = require('electron');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

// Where the OpenWorld code lives (the cloned repo's fangcun folder), and your own world's data.
// The OpenWorld files: next to this folder inside the repo (desk-island/ beside fangcun/), or in a protocol-chaos checkout beside it.
const FANGCUN = process.env.FANGCUN_DIR || [path.join(__dirname, '..', 'fangcun'), path.join(__dirname, '..', 'protocol-chaos', 'fangcun')]
  .find((p) => fs.existsSync(path.join(p, 'user', 'b', 'index.html'))) || path.join(__dirname, '..', 'fangcun');
const DATA = process.env.FANGCUN_DATA || path.join(os.homedir(), '.protocol-chaos', 'fangcun');
const hasOwnWorld = () => fs.existsSync(path.join(DATA, 'world.json'));

const SIZES = { Small: 240, Medium: 340, Large: 480 };   // window width; height keeps the 6:5 shape
const CORNERS = ['Bottom right', 'Bottom left', 'Top right', 'Top left'];
const MARGIN = 12;
const STYLE = { wizard: 'robes' };   // walker outfits per world

const HOTKEY = 'Control+Alt+I';   // hide / show from any app: ⌃⌥I on Mac, Ctrl+Alt+I on Windows

const state = {
  size: 'Medium',
  corner: 'Bottom right',
  pos: null,            // { x, y } once you've moved it yourself; null means "use the corner"
  world: hasOwnWorld() ? 'mine' : 'diver',
  clickThrough: false,
  sound: false,
  fps: 30,
  walkers: 2,          // little people walking around the island
};

// Remember size, corner, position, world and motion between launches.
const SAVED = () => path.join(app.getPath('userData'), 'desk-island.json');
const KEEP = ['size', 'corner', 'pos', 'world', 'fps', 'walkers'];
function load() {
  try {
    const saved = JSON.parse(fs.readFileSync(SAVED(), 'utf8'));
    for (const k of KEEP) if (k in saved) state[k] = saved[k];
    if (state.world === 'mine' && !hasOwnWorld()) state.world = 'diver';
  } catch {}
}
function save() {
  try { fs.writeFileSync(SAVED(), JSON.stringify(Object.fromEntries(KEEP.map((k) => [k, state[k]])), null, 2)); } catch {}
}

// Same static layout as fangcun/user/serve.mjs, on a private port, only on this computer.
function startServer() {
  const roots = [
    ['/three/', path.join(FANGCUN, 'viewer', 'node_modules', 'three')],
    ['/data/', DATA],
    ['/', path.join(FANGCUN, 'user')],
  ];
  const types = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const server = http.createServer((req, res) => {
    const url = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const [prefix, dir] = roots.find(([p]) => url.startsWith(p));
    const file = path.resolve(dir, '.' + url.slice(prefix.length - 1));
    if (!file.startsWith(path.resolve(dir))) { res.writeHead(403).end(); return; }
    const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    fs.readFile(target, (err, body) => {
      if (err) { res.writeHead(404).end('not found'); return; }
      res.writeHead(200, { 'content-type': types[path.extname(target)] || 'application/octet-stream' }).end(body);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server.address().port)));
}

let win, tray, port, quietUntil = 0;   // ignore 'moved' events caused by the app itself

function bounds() {
  const w = SIZES[state.size], h = Math.round(w * 400 / 480);
  if (state.pos) {
    // Keep a remembered spot only if it is still on one of the screens.
    const d = screen.getDisplayMatching({ x: state.pos.x, y: state.pos.y, width: w, height: h }).workArea;
    const x = Math.max(d.x, Math.min(d.x + d.width - w, state.pos.x)), y = Math.max(d.y, Math.min(d.y + d.height - h, state.pos.y));
    return { x, y, width: w, height: h };
  }
  const area = screen.getPrimaryDisplay().workArea;
  const right = state.corner.includes('right'), bottom = state.corner.includes('Bottom');
  return {
    x: right ? area.x + area.width - w - MARGIN : area.x + MARGIN,
    y: bottom ? area.y + area.height - h - MARGIN : area.y + MARGIN,
    width: w, height: h,
  };
}

function worldUrl() {
  const q = new URLSearchParams({ clear: '1', fps: String(state.fps), walkers: String(state.walkers) });
  if (state.world !== 'mine') q.set('world', state.world);
  if (STYLE[state.world]) q.set('walkerStyle', STYLE[state.world]);
  return `http://127.0.0.1:${port}/b/?${q}`;
}

// A small grip that shows on hover: drag it to move the island anywhere.
const GRIP = `
(() => {
  if (document.getElementById('desk-grip')) return;
  const s = document.createElement('style');
  s.textContent = '#desk-grip{position:fixed;top:4px;left:50%;transform:translateX(-50%);width:56px;height:14px;border-radius:7px;background:rgba(40,40,40,.35);-webkit-app-region:drag;opacity:0;transition:opacity .2s;z-index:9}body:hover #desk-grip{opacity:1}';
  const g = document.createElement('div'); g.id = 'desk-grip'; g.title = 'Drag to move';
  document.head.appendChild(s); document.body.appendChild(g);
})();`;

function createWindow() {
  win = new BrowserWindow({
    ...bounds(),
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: { backgroundThrottling: true, preload: path.join(__dirname, 'preload.js') },
  });
  win.setAlwaysOnTop(true, 'floating');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.webContents.on('did-finish-load', () => {
    win.webContents.executeJavaScript(GRIP);
    state.sound = false;
    rebuildMenu();
  });
  win.loadURL(worldUrl());
}

function apply() {
  quietUntil = Date.now() + 500;
  win.setBounds(bounds());
  save();
  win.setIgnoreMouseEvents(state.clickThrough, { forward: true });
  rebuildMenu();
}

function rebuildMenu() {
  const radio = (label, key, value, after) => ({
    label, type: 'radio', checked: state[key] === value,
    click: () => { state[key] = value; if (key === 'corner') state.pos = null; after ? after() : apply(); },
  });
  const reload = () => { win.loadURL(worldUrl()); apply(); };
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: win.isVisible() ? 'Hide island' : 'Show island', accelerator: HOTKEY, click: toggle },
    { type: 'separator' },
    { label: 'World', submenu: [
      { label: hasOwnWorld() ? 'My world' : 'My world (not grown yet)', type: 'radio', enabled: hasOwnWorld(), checked: state.world === 'mine', click: () => { state.world = 'mine'; reload(); } },
      { type: 'separator' },
      radio('Wizard school', 'world', 'wizard', reload),
      { type: 'separator' },
      ...['diver', 'cafe', 'skier', 'gardener', 'runner', 'newmom', 'illustrator'].map((w) => radio(`Demo: ${w}`, 'world', w, reload)),
    ] },
    { label: 'Size', submenu: Object.keys(SIZES).map((s) => radio(s, 'size', s)) },
    { label: state.pos ? 'Snap to corner' : 'Corner', submenu: CORNERS.map((c) => ({ ...radio(c, 'corner', c), checked: !state.pos && state.corner === c })) },
    { label: 'People', submenu: [0, 1, 2, 3, 5].map((n) => radio(n ? `${n} walking around` : 'None', 'walkers', n, reload)) },
    { label: 'Motion', submenu: [
      radio('Smooth (60 fps)', 'fps', 60, reload),
      radio('Normal (30 fps)', 'fps', 30, reload),
      radio('Battery saver (15 fps)', 'fps', 15, reload),
    ] },
    { type: 'separator' },
    { label: 'Click through (ignore the mouse)', type: 'checkbox', checked: state.clickThrough, click: (i) => { state.clickThrough = i.checked; apply(); } },
    { label: 'Ambient sound', type: 'checkbox', checked: state.sound, click: async (i) => {
      state.sound = await win.webContents.executeJavaScript('window.__fcB?.sound.toggle()', true) ?? false;
      rebuildMenu();
    } },
    { type: 'separator' },
    { label: 'Quit Desk Island', role: 'quit' },
  ]));
}

function toggle() {
  win.isVisible() ? win.hide() : win.showInactive();
  rebuildMenu();
}

// Option/Alt + drag (from preload.js) moves the window; the spot is remembered when you let go.
ipcMain.on('desk:move-by', (_e, dx, dy) => {
  const [x, y] = win.getPosition();
  win.setPosition(Math.round(x + dx), Math.round(y + dy));
});
ipcMain.on('desk:move-end', () => { const [x, y] = win.getPosition(); state.pos = { x, y }; save(); rebuildMenu(); });

app.whenReady().then(async () => {
  if (process.platform === 'darwin') app.dock.hide();
  load();
  port = await startServer();
  const icon = nativeImage.createFromPath(path.join(__dirname, 'tray.png'));
  tray = new Tray(icon);
  tray.setToolTip('Desk Island');
  createWindow();
  // The grey grip also moves the window (the system handles that drag), so remember where it ends up.
  win.on('moved', () => { if (Date.now() < quietUntil) return; const [x, y] = win.getPosition(); state.pos = { x, y }; save(); rebuildMenu(); });
  if (!globalShortcut.register(HOTKEY, toggle)) console.error(`Shortcut ${HOTKEY} is taken by another app`);
  rebuildMenu();
  screen.on('display-metrics-changed', apply);
});

app.on('window-all-closed', (e) => e.preventDefault());
app.on('will-quit', () => globalShortcut.unregisterAll());
