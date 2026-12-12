import assert from "node:assert/strict";
import { requireGeometryValue } from "../internal/test/engine/geometry/requireGeometryValue";
import { describe, test } from "vitest";
import type {
  IAutoMovieConstructionNode,
  IAutoMovieConstructionRealization,
  IAutoMovieConstructionSplit,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

import {
  ConstructionRead,
} from "../internal/test/engine/construction/ConstructionRead";
import {
  ConstructionShapes,
} from "../internal/test/engine/construction/ConstructionShapes";
import {
  ConstructionSplitCompose as C,
} from "../internal/test/engine/construction/ConstructionSplitCompose";

describe("AutoMovieEngineConstructionSplitCompose", (): void => {
  /**
   * A child's declared `cut` lands its band on the skin's curve in that surface
   * instead of on a station ring.
   *
   * Fixture and closed forms: see `ConstructionSplitCompose` (cylinders of radius
   * 9 mm crossing the end plane z = -30 mm, `f.0` and `f.2` leaning by b = 0.3
   * toward and away from +x about x = +-15 mm, `f.1` straight down, a host
   * ellipse through the four forks x* = 15 cos b / (1 + cos b), y* = +-sqrt(81 -
   * x*^2), 8 columns, 4 rows, composed rails 6 mm with rounding 1 mm).
   *
   * Scenarios:
   *
   * 1. `f.1`'s rail cut by the plane through its facing end frame's point (0, 0,
   *    0.018) with the normal (0.3, 0, 1) in that frame (third axis into the
   *    child), without `compose`, puts `band.f.1`'s end edge on that plane within
   *    1e-7 mm at columns and between them.
   * 2. The station rail of the same tree without the cut stands more than 2 mm off
   *    the plane.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the sloped cut rail, its owning chart and the uncut station contrast.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the same split tree with and without the declared cut and samples the resulting band edge on and between its columns.
   * @evidence contracts/development/testing.md#independent-expectations The written frame point and normal fix a plane independently of mesh output. Every cut-edge point must lie on its plane while the corresponding station rail misses by more than 2 mm.
   */
  test("a child's declared `cut` lands its band on the skin's curve in that surface instead of on a station ring", (): void => {
    const declared: IAutoMovieConstructionSplit.ICut = {
      frame: "part",
      planes: [{ point: [0, 0, 0.018], normal: [0.3, 0, 1] }],
    };
    const cut = C.realize(
      C.split({ lean: C.LEAN, compose: null, host: C.roomy(), cut: declared }),
    );
    const plain = C.realize(
      C.split({ lean: C.LEAN, compose: null, host: C.roomy() }),
    );
    function away(p: readonly number[]): number {
      return (
        Math.abs(C.dot([0.3, 0, -1], [p[0]!, p[1]!, p[2]! + 36])) /
        Math.hypot(0.3, 1)
      );
    }
    assert.equal(cut.diagnostics.length, 0, "cut diagnostics");
    assert.ok(Math.max(
        ...C.clocks().map((c: number): number => away(C.end(cut, "band.f.1", c))),
      ) <= 1e-7, "cut rail");
    assert.ok(Math.max(
        ...C.clocks().map((c: number): number =>
          away(C.end(plain, "band.f.1", c)),
        ),
      ) > 2, "station rail is off the cut");
  });

  /**
   * A split whose end is composed of its children takes its forks and its seams'
   * planes and valleys from the children's own skins.
   *
   * Fixture and closed forms: see `ConstructionSplitCompose` (cylinders of radius
   * 9 mm crossing the end plane z = -30 mm, `f.0` and `f.2` leaning by b = 0.3
   * toward and away from +x about x = +-15 mm, `f.1` straight down, a host
   * ellipse through the four forks x* = 15 cos b / (1 + cos b), y* = +-sqrt(81 -
   * x*^2), 8 columns, 4 rows, composed rails 6 mm with rounding 1 mm).
   *
   * Scenarios:
   *
   * 1. Composed, no diagnostic; the faces are the host, the three children and the
   *    three bands.
   * 2. `band.f.0`'s two forks stand at x = x*, z = -30 and `band.f.2`'s at x = -x*,
   *    within 1e-6 mm, although the authored phases put them elsewhere. Without
   *    `compose`, `band.f.0`'s first fork stands more than 0.3 mm off x*.
   * 3. The seam columns lie in the bisector planes within 1e-6 mm, leave along the
   *    planes' normals (+-cos(b / 2), 0, sin(b / 2)) within 1e-9, stand within
   *    0.3 mm of `f.1`'s cylinder and reach more than 0.9 of the valley's depth
   *    (9 - x*) / tan(b / 2). Without `compose` the seam is the chord in the end
   *    plane: depth 0, more than 1 mm inside the cylinder, ruled more than 0.1
   *    off the normal.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names computed forks, bisector planes and cylinder valleys with an authored-phase control.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes composed and ordinary versions of the three-child split, then measures fork positions, seam directions and depth.
   * @evidence contracts/development/testing.md#independent-expectations Intersecting the two radius-9 cylinders yields the stated x* and y coordinates. Half the lean sets the bisector normal, and the child's radius sets valley reach.
   */
  test("a split whose end is composed of its children takes its forks and its seams' planes and valleys from the children's own skins", (): void => {
    const b: number = C.LEAN;
    const c2: number = Math.cos(b / 2);
    const s2: number = Math.sin(b / 2);
    const apex: number = (9 - C.fork(b)) / Math.tan(b / 2);
    const real: IAutoMovieConstructionRealization.IRealization = C.realize(
      C.split({ lean: b }),
    );
    const plain: IAutoMovieConstructionRealization.IRealization = C.realize(
      C.split({ lean: b, compose: null, host: C.roomy() }),
    );
    assert.equal(plain.diagnostics.length, 0, "plain diagnostics");
    assert.equal(real.diagnostics.length, 0, "composed diagnostics");
    const names: string = real.body.faces
      .map((f: { chain: string }): string => f.chain)
      .sort((x: string, y: string): number => (x < y ? -1 : x > y ? 1 : 0))
      .join(",");
    assert.equal(names, "band.f.0,band.f.1,band.f.2,f.0,f.1,f.2,trunk", "faces");

    function seam(
      r: IAutoMovieConstructionRealization.IRealization,
      name: string,
      sign: number,
    ) {
      const out = { plane: 0, ruling: 0, skin: 0, depth: 0 };
      for (let k: number = (3 * C.COLUMNS) / 4 + 1; k < C.COLUMNS; ++k) {
        const j: IAutoMovieSolidSurface.IJet = C.loop(r, name, k);
        const length: number = Math.hypot(j.u[0], j.u[1], j.u[2]);
        out.plane = Math.max(
          out.plane,
          Math.abs(
            C.dot(
              [-sign * c2, 0, -s2],
              [j.p[0] - sign * C.fork(b), j.p[1], j.p[2] + 30],
            ),
          ),
        );
        out.ruling = Math.max(
          out.ruling,
          Math.hypot(
            j.u[0] / length - sign * c2,
            j.u[1] / length,
            j.u[2] / length - s2,
          ),
        );
        out.skin = Math.max(out.skin, Math.abs(Math.hypot(j.p[0], j.p[1]) - 9));
        out.depth = Math.max(out.depth, -(j.p[2] + 30));
      }
      return out;
    }
    const sides: [string, number][] = [
      ["band.f.0", 1],
      ["band.f.2", -1],
    ];
    for (const [name, sign] of sides) {
      for (const k of [0, (3 * C.COLUMNS) / 4]) {
        const p: readonly number[] = C.loop(real, name, k).p;
        assert.ok(Math.abs(p[0]! - sign * C.fork(b)) <= 1e-6, `${name} fork x ${k}`);
        assert.ok(Math.abs(p[2]! + 30) <= 1e-6, `${name} fork z ${k}`);
      }
      const s = seam(real, name, sign);
      assert.ok(s.plane <= 1e-6, `${name} seam plane`);
      assert.ok(s.ruling <= 1e-9, `${name} seam ruling`);
      assert.ok(s.skin <= 0.3, `${name} seam on the cylinder`);
      assert.ok(s.depth > 0.9 * apex, `${name} seam depth`);
    }
    const chord = seam(plain, "band.f.0", 1);
    assert.ok(Math.abs(C.loop(plain, "band.f.0", 0).p[0]! - C.fork(b)) > 0.3, "plain fork is off");
    assert.ok(chord.ruling > 0.1, "plain seam ruling");
    assert.ok(chord.depth < 1e-6, "plain seam depth");
    assert.ok(chord.skin > 1, "plain seam inside the cylinder");
  });

  /**
   * A composed split is a function of the children's frames, and its profile
   * carries the ribbons only.
   *
   * Fixture and closed forms: see `ConstructionSplitCompose` (cylinders of radius
   * 9 mm crossing the end plane z = -30 mm, `f.0` and `f.2` leaning by b = 0.3
   * toward and away from +x about x = +-15 mm, `f.1` straight down, a host
   * ellipse through the four forks x* = 15 cos b / (1 + cos b), y* = +-sqrt(81 -
   * x*^2), 8 columns, 4 rows, composed rails 6 mm with rounding 1 mm).
   *
   * Scenarios:
   *
   * 1. With b = 0.45 and the plane written in the tree's frame the forks stand at
   *    the new x* within 1e-6 mm.
   * 2. A profile with no knots under `compose` is admitted; one with a knot, and one
   *    with a heading, are refused naming the conflict.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names frame-dependent relocation and admissible empty profile versus conflicting controls.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes the changed lean and plane, then submits empty, knotted and headed profiles to the same composed split.
   * @evidence contracts/development/testing.md#independent-expectations Using b = 0.45 in the crossing formula fixes the moved fork. Authored knots and heading conflict with planes determined from the child frames.
   */
  test("a composed split is a function of the children's frames, and its profile carries the ribbons only", (): void => {
    const wide = C.realize(
      C.split({
        lean: 0.45,
        compose: {
          frame: "tree",
          plane: { point: [0, 0, -0.03], normal: [0, 0, -1] },
          round: 0.001,
        },
      }),
    );
    assert.equal(wide.diagnostics.length, 0, "lean 0.45 diagnostics");
    const sides: [string, number][] = [
      ["band.f.0", 1],
      ["band.f.2", -1],
    ];
    for (const [name, sign] of sides)
      assert.ok(Math.abs(C.loop(wide, name, 0).p[0]! - sign * C.fork(0.45)) <= 1e-6, `lean 0.45 ${name}`);

    const turned = C.realize(
      C.split({ lean: C.LEAN, profile: { knots: [], corner: 0.3 } }),
    );
    assert.equal(turned.diagnostics.length, 0, "empty profile diagnostics");
    const chordHalf: number = Math.sqrt(81 - C.fork(C.LEAN) ** 2);
    const conflicts: [string, IAutoMovieConstructionSplit.IProfile][] = [
      [
        "a knot",
        { knots: [{ alongM: chordHalf / 1000, depthM: 0.006 }], corner: 0.3 },
      ],
      ["a heading", { knots: [], corner: 0.3, heading: [0, 0, -1] }],
    ];
    for (const [what, profile] of conflicts) {
      let message: string = "admitted";
      try {
        C.realize(C.split({ lean: C.LEAN, profile }));
      } catch (error: unknown) {
        message = error instanceof Error ? error.message : "refused";
      }
      assert.ok(message.includes("conflict"), `profile with ${what}`);
    }
  });

  /**
   * A composed split whose host is a composed split's child, as a palm that parts
   * from a wrist and is itself parted into fingers.
   *
   * Fixture: `f.0` and `f.2` about x = +-7.5 mm on a host of half extents 17 and
   * sqrt(81 - (7.5 cos b)^2) mm, `f.0` carrying a second composed split at its
   * far end (60 mm along its axis) into `g.0` and `g.1`, cylinders of radius 7 mm
   * 3.5 mm either side of its axis leaning 0.3 rad apart from it. Both splits
   * have the fixture's columns (`ConstructionSplitCompose.COLUMNS`).
   *
   * Scenarios:
   *
   * 1. No diagnostic; the faces hold both splits' bands and children.
   * 2. The outer forks still stand at x = 0 within 1e-6 mm.
   * 3. The two sections of the fingers cross in `f.0`'s end plane on the line U = 0,
   *    so the inner seam plane is that line's plane through `f.0`'s axis and the
   *    inner forks stand where it meets `f.0`'s end ring: on the axis in the
   *    first section axis and 9 mm either side along the second, within 1e-6 mm.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names both split levels, outer fork invariance and the inner frame check.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes a split whose child hosts another split and checks lists of bands and the generated fork positions in each owner frame.
   * @evidence contracts/development/testing.md#independent-expectations Symmetric outer children cross at x = 0. The inner mirrored pair crosses on U = 0, which intersects its host's radius-9 ring at ±9 on the second axis.
   */
  test("a composed split whose host is a composed split's child, as a palm that parts from a wrist and is itself parted into fingers", (): void => {
    const b: number = C.LEAN;
    const tip: C.V3 = [
      0.0075 + 0.06 * Math.sin(b),
      0,
      -0.03 - 0.06 * Math.cos(b),
    ];
    function twig(name: string, side: number): IAutoMovieConstructionNode {
      return ConstructionShapes.part(
        name,
        {
          origin: {
            x: tip[0] + side * 0.0035 * Math.cos(b),
            y: 0,
            z: tip[2] + side * 0.0035 * Math.sin(b),
          },
          u: { x: Math.cos(b + side * 0.3), y: 0, z: Math.sin(b + side * 0.3) },
          v: { x: 0, y: 1, z: 0 },
        },
        ConstructionShapes.uniform(-0.012, 0.04, 8),
        (): [number, number, number, number] => [0.007, 0.007, 0.007, 0.007],
        "open",
      );
    }
    const outer: IAutoMovieConstructionSplit = C.split({
      lean: b,
      two: true,
      host: C.trunk(17, Math.sqrt(81 - (7.5 * Math.cos(b)) ** 2)),
    });
    const inner: IAutoMovieConstructionSplit = {
      type: "split",
      name: "split.inner",
      host: outer.children[0].part,
      hostFace: "f.0",
      hostEnd: "top",
      seam: { startPhaseRad: -1, endPhaseRad: 1 },
      count: C.COLUMNS,
      rows: 4,
      children: [
        {
          band: "band.g.0",
          part: twig("g.0", 1),
          partFace: "g.0",
          partEnd: "bottom",
          rail: C.RAIL / 1000,
          correspondence: "length",
        },
        {
          band: "band.g.1",
          part: twig("g.1", -1),
          partFace: "g.1",
          partEnd: "bottom",
          rail: C.RAIL / 1000,
          correspondence: "length",
        },
      ],
      compose: {
        frame: "host",
        plane: { point: [0, 0, 0], normal: [0, 0, 1] },
        round: 0.001,
      },
    };
    const nested: IAutoMovieConstructionRealization.IRealization = C.realize({
      ...outer,
      children: [{ ...outer.children[0], part: inner }, outer.children[1]],
    });
    assert.equal(nested.diagnostics.length, 0, "nested diagnostics");
    const faces: string[] = nested.body.faces.map(
      (f: { chain: string }): string => f.chain,
    );
    for (const name of [
      "band.f.0",
      "band.f.2",
      "band.g.0",
      "band.g.1",
      "g.0",
      "g.1",
      "f.0",
      "f.2",
      "trunk",
    ])
      assert.ok(faces.includes(name), `nested face ${name}`);
    function fork(band: string, clock: number): readonly number[] {
      return requireGeometryValue(ConstructionRead.surface(nested, band).jet(0, clock)).p;
    }
    for (const clock of [0, Math.PI]) {
      assert.ok(Math.abs(fork("band.f.0", clock)[0]!) <= 1e-6, `outer fork ${clock}`);
      const p: readonly number[] = fork("band.g.0", clock);
      assert.ok(Math.hypot(
          p[0]! - 1000 * tip[0],
          Math.abs(p[1]!) - 9,
          p[2]! - 1000 * tip[2],
        ) <= 1e-6, `inner fork ${clock}`);
    }
  });

  /**
   * A composed split in two.
   *
   * Fixture: `f.0` and `f.2` about x = +-7.5 mm on a host of half extents 17 and
   * sqrt(81 - (7.5 cos b)^2) mm; `ConstructionSplitCompose` for the rest.
   *
   * Scenarios:
   *
   * 1. The split in two records no diagnostic; both forks stand at x = 0; the seam
   *    columns lie in the plane x = 0 within 1e-6 mm, within 0.3 mm of `f.0`'s
   *    skin there (y^2 + (d sin b + 7.5 cos b)^2 = 81 at the depth d) and reach
   *    0.9 of its depth (9 - 7.5 cos b) / sin b; `band.f.0`'s end edge lies on
   *    the zero set of the smooth minimum of its end plane and seam plane
   *    distances within 1e-7 mm.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names two-child forks, seam plane, cylinder-fit and smooth-distance end-edge checks.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes a two-child composed end and evaluates its band seam and rail against the stated geometric constraints.
   * @evidence contracts/development/testing.md#independent-expectations Mirror symmetry fixes both forks and the seam in x = 0. The cylinder equation supplies expected valley depth and the authored plane distances define the rail zero set.
   */
  test("a composed split in two", (): void => {
    const b: number = C.LEAN;
    const n: number = C.COLUMNS;
    function palm(): IAutoMovieConstructionSplit {
      return C.split({
        lean: b,
        two: true,
        host: C.trunk(17, Math.sqrt(81 - (7.5 * Math.cos(b)) ** 2)),
      });
    }
    const pair = C.realize(palm());
    assert.equal(pair.diagnostics.length, 0, "pair diagnostics");
    const deep: number = (9 - 7.5 * Math.cos(b)) / Math.sin(b);
    let plane: number = 0;
    let skin: number = 0;
    let depth: number = 0;
    let rail: number = 0;
    for (const k of [0, n / 2])
      plane = Math.max(plane, Math.abs(C.loop(pair, "band.f.0", k).p[0]!));
    for (let k: number = n / 2 + 1; k < n; ++k) {
      const p: readonly number[] = C.loop(pair, "band.f.0", k).p;
      const d: number = -(p[2]! + 30);
      plane = Math.max(plane, Math.abs(p[0]!));
      skin = Math.max(
        skin,
        Math.abs(Math.hypot(p[1]!, d * Math.sin(b) + 7.5 * Math.cos(b)) - 9),
      );
      depth = Math.max(depth, d);
    }
    for (const c of C.clocks())
      rail = Math.max(
        rail,
        Math.abs(
          C.minimum(
            [
              [
                [0, 0, -30],
                [0, 0, -1],
              ],
              [
                [0, 0, -30],
                [1, 0, 0],
              ],
            ],
            [Math.sin(b), 0, -Math.cos(b)],
            C.end(pair, "band.f.0", c),
            true,
          ),
        ),
      );
    assert.ok(plane <= 1e-6, "pair seam plane");
    assert.ok(skin <= 0.3, "pair seam on the skin");
    assert.ok(depth > 0.9 * deep, "pair seam depth");
    assert.ok(rail <= 1e-7, "pair rail");
  });

  /**
   * A composed split's rails are the children's skins cut by the moved planes.
   *
   * Fixture and closed forms: see `ConstructionSplitCompose` (cylinders of radius
   * 9 mm crossing the end plane z = -30 mm, `f.0` and `f.2` leaning by b = 0.3
   * toward and away from +x about x = +-15 mm, `f.1` straight down, a host
   * ellipse through the four forks x* = 15 cos b / (1 + cos b), y* = +-sqrt(81 -
   * x*^2), 8 columns, 4 rows, composed rails 6 mm with rounding 1 mm).
   *
   * Scenarios:
   *
   * 1. At every column and midway between columns, `band.f.1`'s end edge lies on the
   *    cylinder x^2 + y^2 = 81 and on the zero set of the smooth minimum of its
   *    three plane distances, `band.f.0`'s on that of its two, within 1e-7 mm.
   *    The station ring of the tree without `compose` leaves that zero set by
   *    more than 1 mm.
   * 2. Without `round`, `band.f.1`'s end edge lies on the zero set of the plain
   *    minimum of its three plane distances within 1e-7 mm.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names rounded and unrounded plane intersections, between-column samples and an ordinary-station negative control.
   * @evidence contracts/development/testing.md#behavioral-verification Evaluates the realized children's rails through sampled section points and compares the plane-distance minimum with and without rounding.
   * @evidence contracts/development/testing.md#independent-expectations The radius-9 cylinder and its declared planes determine the surface and cutting rules. Removing rounding switches the zero set from the smooth minimum to the plain minimum.
   */
  test("a composed split's rails are the children's skins cut by the moved planes", (): void => {
    const b: number = C.LEAN;
    const real = C.realize(C.split({ lean: b }));
    let middle: number = 0;
    let outer: number = 0;
    let radius: number = 0;
    for (const c of C.clocks()) {
      const p: readonly number[] = C.end(real, "band.f.1", c);
      middle = Math.max(middle, Math.abs(C.residual(1, b, p)));
      radius = Math.max(radius, Math.abs(Math.hypot(p[0]!, p[1]!) - 9));
      outer = Math.max(
        outer,
        Math.abs(C.residual(0, b, C.end(real, "band.f.0", c))),
      );
    }
    assert.ok(middle <= 1e-7, "middle rail");
    assert.ok(outer <= 1e-7, "outer rail");
    assert.ok(radius <= 1e-7, "rail on the cylinder");
    const plain = C.realize(C.split({ lean: b, compose: null, host: C.roomy() }));
    assert.ok(Math.max(
        ...C.clocks().map((c: number): number =>
          Math.abs(C.residual(1, b, C.end(plain, "band.f.1", c))),
        ),
      ) > 1, "station ring is off the cut");
    const hard = C.realize(
      C.split({
        lean: b,
        compose: {
          frame: "host",
          plane: { point: [0, 0, 0], normal: [0, 0, 1] },
        },
      }),
    );
    assert.equal(hard.diagnostics.length, 0, "hard diagnostics");
    assert.ok(Math.max(
        ...C.clocks().map((c: number): number =>
          Math.abs(C.residual(1, b, C.end(hard, "band.f.1", c), false)),
        ),
      ) <= 1e-7, "hard rail");
  });

  /**
   * A composed split refuses a premise it cannot meet with one named diagnostic
   * that leaves the host alone.
   *
   * Fixture and closed forms: see `ConstructionSplitCompose` (cylinders of radius
   * 9 mm crossing the end plane z = -30 mm, `f.0` and `f.2` leaning by b = 0.3
   * toward and away from +x about x = +-15 mm, `f.1` straight down, a host
   * ellipse through the four forks x* = 15 cos b / (1 + cos b), y* = +-sqrt(81 -
   * x*^2), 8 columns, 4 rows, composed rails 6 mm with rounding 1 mm).
   *
   * Scenarios:
   *
   * 1. Children 20 mm apart: `cross 0 times`.
   * 2. Children whose stations start past the end plane: `not admitted in the end
   *    plane`.
   * 3. Children that do not lean, so their skins never part: `never enters`.
   * 4. A host whose ring, of half extents 34 and 16 mm, stands farther from the
   *    composed outline than the rail: `from the composed outline`.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names independent crossing, plane, leaning and host-reach failure cases and host preservation.
   * @evidence contracts/development/testing.md#behavioral-verification Realizes each altered fixture and reads the resulting named diagnostic and retained host.
   * @evidence contracts/development/testing.md#independent-expectations The separated children cannot intersect at radius 9, nonleaning parallel skins cannot enter the needed valley, and the widened host exceeds the prescribed rail's reach.
   */
  test("a composed split refuses a premise it cannot meet with one named diagnostic that leaves the host alone", (): void => {
    function refused(o: C.IOptions, word: string, why: string): void {
      const r: IAutoMovieConstructionRealization.IRealization = C.realize(
        C.split(o),
      );
      assert.equal(r.diagnostics.length, 1, `${why} count`);
      assert.ok(ConstructionRead.diagnostics(r).includes(word), `${why} names it`);
      assert.ok(r.body.faces.every(
          (f: { chain: string }): boolean => f.chain === "trunk",
        ), `${why} leaves the host`);
    }
    refused({ lean: C.LEAN, spacing: 0.02 }, "cross 0 times", "children apart");
    refused(
      { lean: C.LEAN, from: 0.002 },
      "not admitted in the end plane",
      "children past the end plane",
    );
    refused(
      { lean: 0, host: C.through(C.LEAN) },
      "never enters",
      "children that never part",
    );
    refused(
      { lean: C.LEAN, host: C.trunk(34, 16) },
      "from the composed outline",
      "a host ring off the outline",
    );
  });

  /**
   * One seam of a composed split is shared by its two bands at every clock.
   *
   * Fixture and closed forms: see `ConstructionSplitCompose` (cylinders of radius
   * 9 mm crossing the end plane z = -30 mm, `f.0` and `f.2` leaning by b = 0.3
   * toward and away from +x about x = +-15 mm, `f.1` straight down, a host
   * ellipse through the four forks x* = 15 cos b / (1 + cos b), y* = +-sqrt(81 -
   * x*^2), 8 columns, 4 rows, composed rails 6 mm with rounding 1 mm).
   *
   * Scenarios:
   *
   * 1. At the eight mid-column shares of seam 0, `band.f.0`'s and `band.f.1`'s loop
   *    points agree within 1e-9 mm and their clock derivatives are opposite
   *    within 1e-9 of their length.
   * 2. An authored curved seam without `compose` (one knot 6 mm deep, 12 mm along
   *    the chord, on the roomier host) leaves the two bands' own interpolations
   *    apart by more than 1e-7 mm there.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names shared positions, reversed derivatives and comparison with independently interpolated authored seams.
   * @evidence contracts/development/testing.md#behavioral-verification Samples both neighbouring composed bands at mid-column clocks, then repeats for an ordinary authored curved seam.
   * @evidence contracts/development/testing.md#independent-expectations A single shared seam traces identical points from both bands and reverses the derivative under opposite traversal. The non-composed fixture supplies a distinct independent interpolation.
   */
  test("one seam of a composed split is shared by its two bands at every clock", (): void => {
    const n: number = C.COLUMNS;
    function apart(r: IAutoMovieConstructionRealization.IRealization): {
      point: number;
      tangent: number;
    } {
      const outer: IAutoMovieSolidSurface = ConstructionRead.surface(
        r,
        "band.f.0",
      );
      const inner: IAutoMovieSolidSurface = ConstructionRead.surface(
        r,
        "band.f.1",
      );
      const out = { point: 0, tangent: 0 };
      for (let i: number = 0; i < n / 4; ++i) {
        const share: number = (i + 0.5) / (n / 4);
        const p: IAutoMovieSolidSurface.IJet = requireGeometryValue(outer.jet(
          0,
          (C.TURN * (n - (n / 4) * share)) / n,
        ));
        const q: IAutoMovieSolidSurface.IJet = requireGeometryValue(inner.jet(
          0,
          (C.TURN * (n / 4 + (n / 4) * share)) / n,
        ));
        out.point = Math.max(
          out.point,
          Math.hypot(p.p[0] - q.p[0], p.p[1] - q.p[1], p.p[2] - q.p[2]),
        );
        out.tangent = Math.max(
          out.tangent,
          Math.hypot(p.v[0] + q.v[0], p.v[1] + q.v[1], p.v[2] + q.v[2]) /
            Math.hypot(q.v[0], q.v[1], q.v[2]),
        );
      }
      return out;
    }
    const shared = apart(C.realize(C.split({ lean: C.LEAN })));
    assert.ok(shared.point <= 1e-9, "shared seam points");
    assert.ok(shared.tangent <= 1e-9, "shared seam tangents");
    const authored: IAutoMovieConstructionRealization.IRealization = C.realize(
      C.split({
        lean: C.LEAN,
        compose: null,
        host: C.roomy(),
        profile: { knots: [{ alongM: 0.012, depthM: 0.006 }], corner: 0.3 },
      }),
    );
    assert.equal(authored.diagnostics.length, 0, "authored diagnostics");
    assert.ok(apart(authored).point > 1e-7, "authored seam bands disagree");
  });

  /**
   * The composed split's skin is watertight.
   *
   * Fixture: `ConstructionSplitCompose` with lean 0.3, three children and the
   * host, realized with its skin at chord 1e-4 m, at 32 columns: the skin is the
   * one reading the fixture's fewest columns (8) cannot carry, since its mesher
   * records a diagnostic there.
   *
   * Scenarios:
   *
   * 1. Every edge of the skin is used by exactly two triangles, except the edges on
   *    the four free ends (the host's bottom at z = 0.06 m and each child's far
   *    end 60 mm along its axis from the end plane), and by none in more.
   *
   * @evidence contracts/development/common.md#meaningful-documentation Names the 32-column skin, expected free ends and required edge incidence.
   * @evidence contracts/development/testing.md#behavioral-verification Builds the actual composed skin and counts triangle incidences for each edge in relation to its free ends.
   * @evidence contracts/development/testing.md#independent-expectations A watertight interior edge needs exactly two incident triangles. Only the four authored free ends permit an unmatched edge.
   */
  test("the composed split's skin is watertight", (): void => {
    const real = C.realize({ ...C.split({ lean: C.LEAN }), count: 32 }, true);
    assert.equal(real.diagnostics.length, 0, "diagnostics");
    const uses: Map<string, number> = new Map();
    const ix: number[] = real.mesh.indices;
    for (let i: number = 0; i + 2 < ix.length; i += 3)
      for (let e: number = 0; e < 3; ++e) {
        const p: number = ix[i + e]!;
        const q: number = ix[i + ((e + 1) % 3)]!;
        const key: string = p < q ? `${p},${q}` : `${q},${p}`;
        uses.set(key, (uses.get(key) ?? 0) + 1);
      }
    const leans: [number, number][] = [
      [15, C.LEAN],
      [0, 0],
      [-15, -C.LEAN],
    ];
    function free(v: number): boolean {
      const p: number[] = [0, 1, 2].map(
        (a: number): number => 1000 * real.mesh.positions[3 * v + a]!,
      );
      return (
        Math.abs(p[2]! - 60) < 1e-4 ||
        leans.some(
          ([x, lean]: [number, number]): boolean =>
            Math.abs(
              C.dot(
                [Math.sin(lean), 0, -Math.cos(lean)],
                [p[0]! - x, p[1]!, p[2]! + 30],
              ) - 60,
            ) < 1e-4,
        )
      );
    }
    let open: number = 0;
    let over: number = 0;
    for (const [key, count] of uses) {
      if (count > 2) ++over;
      if (
        count === 1 &&
        !key.split(",").every((v: string): boolean => free(Number(v)))
      )
        ++open;
    }
    assert.equal(open, 0, "open edges");
    assert.equal(over, 0, "over-used edges");
  });
});
