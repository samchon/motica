import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionPortLoop,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import { shearConstructionPortHost } from "./shearConstructionPortHost";

describe("shearConstructionPortHost", () => {
  // A cylinder of radius 80 mm about +y, station u in millimetres down -y, phase v from +x toward +z.
  const R: number = 80;
  const at = (u: number, v: number): AutoMovieVector3Tuple => [R * Math.cos(v), -u, R * Math.sin(v)];
  const cylinder: IAutoMovieSolidSurface = {
    name: "wall",
    orientation: 1,
    period: 2 * Math.PI,
    domain: [0, 200],
    jet: (u: number, v: number): IAutoMovieSolidSurface.IJet => ({
      p: at(u, v),
      u: [0, -1, 0],
      v: [-R * Math.sin(v), 0, R * Math.cos(v)],
      uu: [0, 0, 0],
      uv: [0, 0, 0],
      vv: [-R * Math.cos(v), 0, -R * Math.sin(v)],
    }),
  };
  const loop: IAutoMovieConstructionPortLoop = {
    centre: { station: 0.1, phase: 0.2 },
    semi: { stationMetres: 0.00002, phaseRadians: 0.3 },
    sense: 1,
    bend: [-0.0027, -0.0003, 0, -0.0003, -0.0027],
  };

  test("reads the host at the station moved by the bend", () => {
    const shear = shearConstructionPortHost(cylinder, loop, 1);
    for (const v of [0.2, 0.35, 0.5, -0.1, 0.2 + 2 * Math.PI]) {
      const [u] = shear.toHost([100, v]);
      const p = shear.surface.jet(100, v).p;
      const q = cylinder.jet(u, v).p;
      p.forEach((x, i) => assert.ok(Math.abs(x - q[i]!) < 1e-12, `${v}: ${p} vs ${q}`));
      const back = shear.fromHost(u, v);
      assert.ok(Math.abs(back[0] - 100) < 1e-12 && back[1] === v);
    }
    // The centre's phase reads the middle offset; a semi-axis away, the last.
    assert.ok(Math.abs(shear.toHost([100, 0.2])[0] - 100) < 1e-12);
    assert.ok(Math.abs(shear.toHost([100, 0.5])[0] - 97.3) < 1e-9);
    assert.ok(Math.abs(shear.toHost([100, 0.2 + 2 * Math.PI])[0] - 100) < 1e-9, "a whole turn away reads the same branch");
  });

  test("gives the chain rule's 2-jet, matching central differences", () => {
    const shear = shearConstructionPortHost(cylinder, loop, 1);
    const h: number = 1e-4;
    for (const v of [0.06, 0.27, 0.44]) {
      const u: number = 100;
      const j = shear.surface.jet(u, v);
      const P = (a: number, b: number) => shear.surface.jet(a, b).p;
      const d = (f: (s: number) => AutoMovieVector3Tuple): AutoMovieVector3Tuple => {
        const a = f(h), b = f(-h);
        return [0, 1, 2].map((i) => (a[i]! - b[i]!) / (2 * h)) as AutoMovieVector3Tuple;
      };
      const pv = d((s) => P(u, v + s));
      const pvv = d((s) => shear.surface.jet(u, v + s).v);
      const puv = d((s) => shear.surface.jet(u + s, v).v);
      for (const [name, a, b, tol] of [
        ["v", j.v, pv, 1e-5],
        ["vv", j.vv, pvv, 1e-4],
        ["uv", j.uv, puv, 1e-6],
      ] as const)
        a.forEach((x, i) => assert.ok(Math.abs(x - b[i]!) < tol, `${name} at ${v}: ${a} vs ${b}`));
    }
  });

  test("shrinks the host's station domain by the bend's range over the reach", () => {
    const shear = shearConstructionPortHost(cylinder, loop, 1);
    const [d0, d1] = shear.surface.domain!;
    // The bend sampled densely over shares -1 to 1, millimetres.
    const offsets: number[] = Array.from({ length: 4001 }, (_, i) => shear.toHost([0, 0.2 + 0.3 * (-1 + i / 2000)])[0]);
    const low: number = Math.min(...offsets);
    const high: number = Math.max(...offsets);
    assert.ok(low <= -2.7 + 1e-9 && high >= -1e-9, `${low} ${high}`);
    assert.ok(Math.abs(d0 - (0 - low)) < 1e-6 && Math.abs(d1 - (200 - high)) < 1e-6, `${d0} ${d1}`);
  });
});
