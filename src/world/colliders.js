// Spatial-hash collision world: oriented boxes and cylinders with a vertical extent.
const CELL = 16;

export class Colliders {
  constructor() { this.cells = new Map(); this.stamp = 0; }

  add(c) {
    const ext = c.r ?? Math.hypot(c.hw, c.hd);
    c.keys = [];
    for (let i = Math.floor((c.x - ext) / CELL); i <= Math.floor((c.x + ext) / CELL); i++) {
      for (let j = Math.floor((c.z - ext) / CELL); j <= Math.floor((c.z + ext) / CELL); j++) {
        const k = i * 1000 + j;
        if (!this.cells.has(k)) this.cells.set(k, []);
        this.cells.get(k).push(c); c.keys.push(k);
      }
    }
    return c;
  }
  box(x, z, w, d, y0, y1, rot = 0, extra = {}) {
    return this.add({ x, z, hw: w / 2, hd: d / 2, y0, y1, cos: Math.cos(rot), sin: Math.sin(rot), ...extra });
  }
  circle(x, z, r, y0, y1, extra = {}) { return this.add({ x, z, r, y0, y1, ...extra }); }
  remove(c) {
    for (const k of c.keys) { const a = this.cells.get(k); const i = a.indexOf(c); if (i >= 0) a.splice(i, 1); }
  }
  near(x, z, radius = 4) {
    const out = [], s = ++this.stamp;
    for (let i = Math.floor((x - radius) / CELL); i <= Math.floor((x + radius) / CELL); i++) {
      for (let j = Math.floor((z - radius) / CELL); j <= Math.floor((z + radius) / CELL); j++) {
        for (const c of this.cells.get(i * 1000 + j) || []) if (c.s !== s) { c.s = s; out.push(c); }
      }
    }
    return out;
  }

  /** World point in the box's local frame (matches three.js rotation.y). */
  local(c, x, z) {
    const dx = x - c.x, dz = z - c.z;
    return [dx * c.cos - dz * c.sin, dx * c.sin + dz * c.cos];
  }

  /** Push a vertical capsule out of solids. Returns true if something was hit. */
  resolve(pos, radius, height, step = 0.55) {
    let hit = false;
    for (const c of this.near(pos.x, pos.z, radius + 2)) {
      if (c.noBlock || c.y1 <= pos.y + step || c.y0 >= pos.y + height) continue;
      if (c.r !== undefined) {
        const dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz), min = c.r + radius;
        if (d < min) { const k = (min - d) / (d || 1); pos.x += dx * k; pos.z += dz * k; hit = true; }
      } else {
        let [lx, lz] = this.local(c, pos.x, pos.z);
        const px = c.hw + radius - Math.abs(lx), pz = c.hd + radius - Math.abs(lz);
        if (px > 0 && pz > 0) {
          if (px < pz) lx += Math.sign(lx || 1) * px; else lz += Math.sign(lz || 1) * pz;
          pos.x = c.x + lx * c.cos + lz * c.sin;
          pos.z = c.z - lx * c.sin + lz * c.cos;
          hit = true;
        }
      }
    }
    return hit;
  }

  /** Highest box top under the given feet position (stairs, bridges, roofs, piers). */
  floorAt(x, z, y, step = 0.55) {
    let best = -Infinity;
    for (const c of this.near(x, z, 1)) {
      if (c.r !== undefined || c.noStand || c.y1 > y + step || c.y1 <= best) continue;
      const [lx, lz] = this.local(c, x, z);
      if (Math.abs(lx) <= c.hw && Math.abs(lz) <= c.hd) best = c.y1;
    }
    return best;
  }

  /** Is a point inside solid geometry? Used to keep the camera from clipping. */
  blocked(x, y, z) {
    for (const c of this.near(x, z, 1)) {
      if (c.noCamera || y < c.y0 || y > c.y1) continue;
      if (c.r !== undefined) { if (Math.hypot(x - c.x, z - c.z) < c.r) return true; continue; }
      const [lx, lz] = this.local(c, x, z);
      if (Math.abs(lx) < c.hw + 0.2 && Math.abs(lz) < c.hd + 0.2) return true;
    }
    return false;
  }
}
