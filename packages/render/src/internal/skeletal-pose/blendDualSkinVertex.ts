import { SKIN_JOINT_STRIDE } from "./SKIN_JOINT_STRIDE";
import { SKIN_STRETCH_STRIDE } from "./SKIN_STRETCH_STRIDE";
import { dualSkinHemisphereSign } from "./dualSkinHemisphereSign";

/**
 * Dual quaternion blend of one vertex from the table entries at offsets
 * `a..d`: align each influence to the largest-weight one (lowest slot on a
 * tie), sum, normalize by the rotation's length and apply; a direction takes
 * the rotation alone. Writes three numbers into `out` at `at`.
 *
 * With a stretch table, a point first moves to the weighted mean of its
 * influences' stretched images, the shader's scale phase; each influence's
 * stretch sits at its joint offset over `SKIN_JOINT_STRIDE` times
 * `SKIN_STRETCH_STRIDE`.
 */
export function blendDualSkinVertex(
  t: Float64Array,
  a: number,
  b: number,
  c: number,
  d: number,
  wa: number,
  wb: number,
  wc: number,
  wd: number,
  vx: number,
  vy: number,
  vz: number,
  point: boolean,
  out: Float32Array | Float64Array,
  at: number,
  stretch: Float64Array | null = null,
): void {
  let px: number = vx;
  let py: number = vy;
  let pz: number = vz;
  if (stretch !== null && point) {
    const total: number = wa + wb + wc + wd;
    const sa: number = (a / SKIN_JOINT_STRIDE) * SKIN_STRETCH_STRIDE;
    const sb: number = (b / SKIN_JOINT_STRIDE) * SKIN_STRETCH_STRIDE;
    const sc: number = (c / SKIN_JOINT_STRIDE) * SKIN_STRETCH_STRIDE;
    const sd: number = (d / SKIN_JOINT_STRIDE) * SKIN_STRETCH_STRIDE;
    const qx: number =
      (wa * stretchRow(stretch, sa, px, py, pz) +
        wb * stretchRow(stretch, sb, px, py, pz) +
        wc * stretchRow(stretch, sc, px, py, pz) +
        wd * stretchRow(stretch, sd, px, py, pz)) /
      total;
    const qy: number =
      (wa * stretchRow(stretch, sa + 4, px, py, pz) +
        wb * stretchRow(stretch, sb + 4, px, py, pz) +
        wc * stretchRow(stretch, sc + 4, px, py, pz) +
        wd * stretchRow(stretch, sd + 4, px, py, pz)) /
      total;
    const qz: number =
      (wa * stretchRow(stretch, sa + 8, px, py, pz) +
        wb * stretchRow(stretch, sb + 8, px, py, pz) +
        wc * stretchRow(stretch, sc + 8, px, py, pz) +
        wd * stretchRow(stretch, sd + 8, px, py, pz)) /
      total;
    px = qx;
    py = qy;
    pz = qz;
  }
  let p: number = a;
  let best: number = wa;
  if (wb > best) {
    best = wb;
    p = b;
  }
  if (wc > best) {
    best = wc;
    p = c;
  }
  if (wd > best) p = d;
  const ka: number = dualSkinHemisphereSign(t, a, p) * wa;
  const kb: number = dualSkinHemisphereSign(t, b, p) * wb;
  const kc: number = dualSkinHemisphereSign(t, c, p) * wc;
  const kd: number = dualSkinHemisphereSign(t, d, p) * wd;
  let rx: number =
    ka * t[a + 16]! + kb * t[b + 16]! + kc * t[c + 16]! + kd * t[d + 16]!;
  let ry: number =
    ka * t[a + 17]! + kb * t[b + 17]! + kc * t[c + 17]! + kd * t[d + 17]!;
  let rz: number =
    ka * t[a + 18]! + kb * t[b + 18]! + kc * t[c + 18]! + kd * t[d + 18]!;
  let rw: number =
    ka * t[a + 19]! + kb * t[b + 19]! + kc * t[c + 19]! + kd * t[d + 19]!;
  let dx: number =
    ka * t[a + 20]! + kb * t[b + 20]! + kc * t[c + 20]! + kd * t[d + 20]!;
  let dy: number =
    ka * t[a + 21]! + kb * t[b + 21]! + kc * t[c + 21]! + kd * t[d + 21]!;
  let dz: number =
    ka * t[a + 22]! + kb * t[b + 22]! + kc * t[c + 22]! + kd * t[d + 22]!;
  let dw: number =
    ka * t[a + 23]! + kb * t[b + 23]! + kc * t[c + 23]! + kd * t[d + 23]!;
  const norm: number = Math.sqrt(rx * rx + ry * ry + rz * rz + rw * rw);
  rx /= norm;
  ry /= norm;
  rz /= norm;
  rw /= norm;
  dx /= norm;
  dy /= norm;
  dz /= norm;
  dw /= norm;

  // v + 2 r x (r x v + w v), then the translation 2 (w d - dw r + r x d)
  const cx: number = ry * pz - rz * py + rw * px;
  const cy: number = rz * px - rx * pz + rw * py;
  const cz: number = rx * py - ry * px + rw * pz;
  let x: number = px + 2 * (ry * cz - rz * cy);
  let y: number = py + 2 * (rz * cx - rx * cz);
  let z: number = pz + 2 * (rx * cy - ry * cx);
  if (point) {
    x += 2 * (rw * dx - dw * rx + (ry * dz - rz * dy));
    y += 2 * (rw * dy - dw * ry + (rz * dx - rx * dz));
    z += 2 * (rw * dz - dw * rz + (rx * dy - ry * dx));
  }
  out[at] = x;
  out[at + 1] = y;
  out[at + 2] = z;
}

/** One row of the stretch at `o` applied to the point. */
function stretchRow(
  s: Float64Array,
  o: number,
  px: number,
  py: number,
  pz: number,
): number {
  return s[o]! * px + s[o + 1]! * py + s[o + 2]! * pz + s[o + 3]!;
}
