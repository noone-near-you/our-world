export type Row = number[];
export const cl = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const sst = (u: number) => { const k = cl(u); return k * k * (3 - 2 * k); };
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** 0 before a, 1 after b, smooth in between */
export const ramp = (t: number, a: number, b: number) => sst((t - a) / (b - a));
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export const angDamp = (a: number, b: number, k: number, dt: number) => a + angDiff(a, b) * (1 - Math.exp(-k * dt));

/** Catmull-Rom through the rows: continuous, cinematic camera moves */
export function kfc(rows: Row[], t: number): number[] {
  const n = rows.length, out: number[] = [];
  if (t <= rows[0][0]) return rows[0].slice(1);
  if (t >= rows[n - 1][0]) return rows[n - 1].slice(1);
  let i = 0; while (i < n - 2 && t > rows[i + 1][0]) i++;
  const p0 = rows[Math.max(0, i - 1)], p1 = rows[i], p2 = rows[i + 1], p3 = rows[Math.min(n - 1, i + 2)];
  const u = (t - p1[0]) / (p2[0] - p1[0]), u2 = u * u, u3 = u2 * u, dt1 = p2[0] - p1[0];
  for (let k = 1; k < p1.length; k++) {
    const m1 = (p2[k] - p0[k]) / Math.max(0.001, p2[0] - p0[0]) * dt1, m2 = (p3[k] - p1[k]) / Math.max(0.001, p3[0] - p1[0]) * dt1;
    out.push((2 * u3 - 3 * u2 + 1) * p1[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[k] + (u3 - u2) * m2);
  }
  return out;
}
/** linear (constant speed) or smooth segments */
/** where a path is at time t (same rows as walk()) */
export function pathAt(rows: Row[], t: number): { x: number; z: number; yaw: number; moving: boolean } {
  const n = rows.length;
  if (t <= rows[0][0]) return { x: rows[0][1], z: rows[0][2], yaw: rows[0][3], moving: false };
  if (t >= rows[n - 1][0]) return { x: rows[n - 1][1], z: rows[n - 1][2], yaw: rows[n - 1][3], moving: false };
  let k = 0; while (k < n - 2 && t > rows[k + 1][0]) k++;
  const a = rows[k], b = rows[k + 1], u = (t - a[0]) / (b[0] - a[0]), dx = b[1] - a[1], dz = b[2] - a[2], mv = Math.hypot(dx, dz) > 0.05;
  return { x: a[1] + dx * u, z: a[2] + dz * u, yaw: mv ? Math.atan2(dx, dz) : a[3] + angDiff(a[3], b[3]) * u, moving: mv };
}

