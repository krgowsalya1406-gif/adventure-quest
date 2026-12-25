// World map, rotating GPS minimap, fog of war and road routing.
import { WORLD, HALF, PLACES } from '../data.js';
import { dist2d, clamp } from '../util.js';
import { ROADS } from '../world/terrain.js';

const SIZE = 600, K = SIZE / WORLD, CELL = 40, GRID = WORLD / CELL;
const px = (x) => (x + HALF) * K;

export class GameMap {
  constructor(game) {
    this.game = game;
    this.base = this.render();
    this.waypoint = null;
    this.view = { x: 0, z: 0, zoom: 1 };
    this.buildGraph();
    this.mini = document.createElement('canvas');
    this.mini.width = this.mini.height = 190;
    this.mini.id = 'minimap';
  }

  render() {
    const { terrain, colliders } = this.game;
    const c = document.createElement('canvas'); c.width = c.height = SIZE;
    const g = c.getContext('2d'), img = g.createImageData(SIZE, SIZE);
    const col = { r: 0, g: 0, b: 0, setRGB(r, gg, b) { this.r = r; this.g = gg; this.b = b; } };
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      const x = i / K - HALF, z = j / K - HALF, h = terrain.height(x, z);
      const shade = clamp(1 + (terrain.height(x - 3, z - 3) - h) * -0.06, 0.65, 1.3);
      if (terrain.water(x, z) > -100) { col.r = 0.2; col.g = 0.47; col.b = 0.66; }
      else {
        terrain.color(x, z, h, Math.abs(terrain.height(x + 2, z) - h) / 2, col);
        col.r *= shade; col.g *= shade; col.b *= shade;
      }
      img.data.set([col.r * 255, col.g * 255, col.b * 255, 255], (j * SIZE + i) * 4);
    }
    g.putImageData(img, 0, 0);
    g.lineCap = g.lineJoin = 'round';
    for (const [style, w] of [['#4a3b28', 4], ['#f0d9a0', 2]]) {
      g.strokeStyle = style; g.lineWidth = w;
      for (const road of ROADS) { g.beginPath(); road.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), px(z))); g.stroke(); }
    }
    const seen = new Set();
    g.fillStyle = '#7b5446';
    for (const list of colliders.cells.values()) for (const b of list) {
      if (seen.has(b) || b.r !== undefined || b.hw < 2.5 || b.hd < 2.5 || b.y1 - b.y0 < 2.5 || b.noStand) continue;
      seen.add(b);
      g.save(); g.translate(px(b.x), px(b.z)); g.rotate(-Math.atan2(b.sin, b.cos));
      g.fillRect(-b.hw * K, -b.hd * K, b.hw * 2 * K, b.hd * 2 * K); g.restore();
    }
    return c;
  }

  // ---- road graph for GPS directions
  buildGraph() {
    this.nodes = []; this.adj = [];
    const index = new Map();
    const node = (x, z) => {
      const k = `${x},${z}`;
      if (!index.has(k)) { index.set(k, this.nodes.length); this.nodes.push([x, z]); this.adj.push([]); }
      return index.get(k);
    };
    for (const road of ROADS) for (let i = 1; i < road.length; i++) {
      const a = node(...road[i - 1]), b = node(...road[i]), d = dist2d(...road[i - 1], ...road[i]);
      this.adj[a].push([b, d]); this.adj[b].push([a, d]);
    }
  }
  route(from, to) {
    const nearest = (p) => this.nodes.reduce((best, n, i) => (dist2d(...n, ...p) < dist2d(...this.nodes[best], ...p) ? i : best), 0);
    if (dist2d(...from, ...to) < 50) return [from, to];
    const a = nearest(from), b = nearest(to);
    const dist = this.nodes.map(() => Infinity), prev = [], open = new Set([a]);
    dist[a] = 0;
    while (open.size) {
      let u = -1;
      for (const i of open) if (u < 0 || dist[i] < dist[u]) u = i;
      open.delete(u);
      if (u === b) break;
      for (const [v, d] of this.adj[u]) if (dist[u] + d < dist[v]) { dist[v] = dist[u] + d; prev[v] = u; open.add(v); }
    }
    const path = [];
    for (let i = b; i !== undefined; i = prev[i]) path.unshift(this.nodes[i]);
    return [from, ...path, to];
  }

  get goal() {
    if (this.waypoint) return this.waypoint;
    if (this.game.economy?.spot) return this.game.economy.spot;
    const id = this.game.state.tracked;
    return id ? this.game.missions.target(id) : null;
  }

  reveal(x, z) {
    const ex = this.explored;
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const cx = Math.floor((x + HALF) / CELL) + i, cz = Math.floor((z + HALF) / CELL) + j;
      if (cx >= 0 && cz >= 0 && cx < GRID && cz < GRID && i * i + j * j <= 6 && !ex.has(cz * GRID + cx)) {
        ex.add(cz * GRID + cx);
        this.game.state.explored.push(cz * GRID + cx);
      }
    }
  }
  reset(state) { this.explored = new Set(state.explored); this.waypoint = null; }
  isExplored(x, z) { return this.explored.has(Math.floor((z + HALF) / CELL) * GRID + Math.floor((x + HALF) / CELL)); }

  /** Draw markers in map-pixel space; `s` keeps icons a constant screen size. */
  markers(g, s, full) {
    const { npcs, pickups, vehicles, missions, state } = this.game;
    const dot = (x, z, color, r = 3.5) => {
      g.beginPath(); g.arc(px(x), px(z), r * s, 0, 7); g.fillStyle = color; g.fill();
      g.lineWidth = s; g.strokeStyle = '#111'; g.stroke();
    };
    for (const p of pickups.list) if (!p.taken && this.isExplored(p.x, p.z)) dot(p.x, p.z, p.item === 'coin' ? '#ffd23f' : '#d78bff', p.item === 'coin' ? 2 : 3);
    for (const c of pickups.chests) if (!state.collected[`chest_${c.id}`] && this.isExplored(c.x, c.z)) dot(c.x, c.z, '#ff9f1c', 4);
    for (const n of npcs.list) if (this.isExplored(n.pos.x, n.pos.z)) dot(n.pos.x, n.pos.z, '#6ee7ff', 3);
    for (const v of vehicles.list) if (vehicles.owned(v)) dot(v.group.position.x, v.group.position.z, '#7dff8a', 3);
    for (const m of missions.active()) {
      const t = missions.target(m.id);
      if (!t) continue;
      g.save(); g.translate(px(t[0]), px(t[1])); g.scale(s, s); g.rotate(Math.PI / 4);
      const big = m.id === state.tracked;
      g.fillStyle = m.main ? '#ffb000' : '#4dabf7'; g.strokeStyle = big ? '#fff' : '#000'; g.lineWidth = 2;
      g.fillRect(-5, -5, 10, 10); g.strokeRect(-5, -5, 10, 10); g.restore();
    }
    if (this.waypoint) dot(...this.waypoint, '#ff3b6b', 5);
    if (full) {
      g.font = `600 ${11 * s}px system-ui`; g.textAlign = 'center'; g.lineWidth = 3 * s; g.strokeStyle = '#000c'; g.fillStyle = '#fff';
      for (const [id, p] of Object.entries(PLACES)) {
        const name = state.discovered[id] ? p.name : '?';
        g.strokeText(name, px(p.x), px(p.z) - 9 * s); g.fillText(name, px(p.x), px(p.z) - 9 * s);
      }
    }
  }

  path(g, s, pos) {
    const goal = this.goal;
    if (!goal) return;
    const r = this.route([pos.x, pos.z], goal);
    g.beginPath(); r.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](px(x), px(z)));
    g.strokeStyle = '#ff5fa2'; g.lineWidth = 3 * s; g.setLineDash([6 * s, 4 * s]); g.stroke(); g.setLineDash([]);
  }

  arrow(g, pos, yaw, s) {
    g.save(); g.translate(px(pos.x), px(pos.z)); g.rotate(Math.PI - yaw); g.scale(s, s);
    g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath();
    g.fillStyle = '#fff'; g.strokeStyle = '#d6336c'; g.lineWidth = 2.5; g.fill(); g.stroke(); g.restore();
  }

  fog(g) {
    g.fillStyle = 'rgba(12,18,28,.88)';
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) if (!this.explored.has(j * GRID + i)) g.fillRect(i * CELL * K, j * CELL * K, CELL * K + 0.6, CELL * K + 0.6);
  }

  drawMini(pos, camYaw) {
    const g = this.mini.getContext('2d'), w = this.mini.width, scale = 2.6, s = 1 / scale;
    g.clearRect(0, 0, w, w);
    g.save();
    g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 2, 0, 7); g.clip();
    g.fillStyle = '#16283a'; g.fillRect(0, 0, w, w);
    g.translate(w / 2, w / 2); g.rotate(camYaw - Math.PI); g.scale(scale, scale); g.translate(-px(pos.x), -px(pos.z));
    g.drawImage(this.base, 0, 0);
    this.path(g, s, pos);
    this.markers(g, s, false);
    const v = this.game.player.vehicle;
    this.arrow(g, pos, v ? v.yaw : this.game.player.yaw, s);
    g.restore();
    // objective arrow on the rim and north marker
    const rim = (angle, color, label) => {
      const x = w / 2 + Math.sin(angle) * (w / 2 - 12), y = w / 2 - Math.cos(angle) * (w / 2 - 12);
      g.fillStyle = color; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill();
      g.fillStyle = '#111'; g.font = 'bold 11px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x, y + 0.5);
    };
    rim(camYaw - Math.PI, '#fff', 'N');
    const goal = this.goal;
    if (goal && dist2d(pos.x, pos.z, ...goal) > 34) {
      // screen angle, clockwise from straight ahead
      const a = camYaw - Math.atan2(goal[0] - pos.x, goal[1] - pos.z);
      rim(a, '#ffb000', '◆');
    }
  }

  /** Interactive full-screen map. */
  open(canvas) {
    const pos = this.game.player.vehicle?.group.position || this.game.player.pos;
    this.view = { x: pos.x, z: pos.z, zoom: 1.6 };
    this.canvas = canvas;
    let drag = null;
    canvas.onmousedown = (e) => { drag = { x: e.clientX, y: e.clientY, moved: false }; };
    canvas.onmousemove = (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      if (drag.moved) { const k = this.scale() * K; this.view.x -= dx / k; this.view.z -= dy / k; drag.x = e.clientX; drag.y = e.clientY; this.drawFull(); }
    };
    canvas.onmouseup = (e) => {
      if (drag && !drag.moved) {
        const r = canvas.getBoundingClientRect(), k = this.scale() * K;
        const x = this.view.x + (e.clientX - r.left - r.width / 2) / k, z = this.view.z + (e.clientY - r.top - r.height / 2) / k;
        this.waypoint = this.waypoint && dist2d(x, z, ...this.waypoint) < 14 / k ? null : [x, z];
        this.drawFull();
      }
      drag = null;
    };
    canvas.onwheel = (e) => { e.preventDefault(); this.view.zoom = clamp(this.view.zoom * (e.deltaY > 0 ? 0.85 : 1.18), 0.9, 6); this.drawFull(); };
    this.drawFull();
  }
  scale() { return (Math.min(this.canvas.width, this.canvas.height) / SIZE) * this.view.zoom; }
  drawFull() {
    const cv = this.canvas;
    cv.width = cv.clientWidth; cv.height = cv.clientHeight;
    const g = cv.getContext('2d'), k = this.scale(), pos = this.game.player.vehicle?.group.position || this.game.player.pos;
    g.fillStyle = '#0c121c'; g.fillRect(0, 0, cv.width, cv.height);
    g.translate(cv.width / 2, cv.height / 2); g.scale(k, k); g.translate(-px(this.view.x), -px(this.view.z));
    g.drawImage(this.base, 0, 0);
    this.fog(g);
    this.path(g, 1 / k, pos);
    this.markers(g, 1 / k, true);
    this.arrow(g, pos, this.game.player.vehicle?.yaw ?? this.game.player.yaw, 1 / k);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
}

