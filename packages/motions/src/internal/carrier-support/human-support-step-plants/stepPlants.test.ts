import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { AutoMovieEngineQuaternion, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieAffordance, IAutoMovieMotionError, IAutoMovieMotionHumanPropReader, IAutoMovieResult, IAutoMovieRigidTransform, IAutoMovieVector3 } from "@automovie/interface";


import type { ISurface } from "./ISurface";
import type { ISurfacesContext } from "./ISurfacesContext";
import { correction } from "./correction";
import { fit } from "./fit";
import { holds } from "./holds";
import { local } from "./local";
import { outside } from "./outside";
import { prepareSurfaces } from "./prepareSurfaces";
import { requireMotionValue } from "../../test/motions/requireMotionValue";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/** Rounding of a quarter turn, metres. */
const ROUNDING: number = 1e-12;

/** A quarter turn about world up. */
const QUARTER = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 })(90);

/** Whether two vectors agree within a quarter turn's rounding. */
function near(actual: IAutoMovieVector3, expected: IAutoMovieVector3): boolean {
  return AutoMovieEngineVector3.length(AutoMovieEngineVector3.subtract(actual, expected)) <= ROUNDING;
}

/** An affordance 0.5 m ahead of its prop's origin. */
function affordance(
  id: string,
  kind: IAutoMovieAffordance["kind"],
  extent: Pick<IAutoMovieAffordance, "width" | "depth">,
  rotation: IAutoMovieAffordance["frame"]["rotation"] = { x: 0, y: 0, z: 0, w: 1 },
): IAutoMovieAffordance {
  return {
    id,
    kind,
    frame: { translation: { x: 0, y: 0, z: 0.5 }, rotation, scale: { x: 1, y: 1, z: 1 } },
    extent: null,
    ...extent,
  };
}

/** A step starting at 3 s on a prop at (1, 0.2, 0) turned a quarter, counting its reads. */
function support(
  affordances: IAutoMovieAffordance[],
  site?: (id: string) => (t: number) => IAutoMovieRigidTransform,
): { context: ISurfacesContext; reads: { prop: number; frame: number[]; site: number } } {
  const reads = { prop: 0, frame: [] as number[], site: 0 };
  return {
    reads,
    context: {
      offset: 3,
      prop: () => {
        ++reads.prop;
        return {
          prop: { affordances },
          frame: (seconds: number) => {
            reads.frame.push(seconds);
            return { position: { x: 1, y: 0.2, z: 0 }, rotation: QUARTER };
          },
          ...(site === undefined
            ? {}
            : {
                prepareSite: (id: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> => {
                  ++reads.site;
                  const read: ReturnType<typeof site> = site(id);
                  return (t: number): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError> =>
                    ({ success: true, value: read(t) });
                },
              }),
        };
      },
    },
  };
}

/** A 0.4 m by 1 m tread centred at (1.5, 0.2, 0), its width along world -z. */
const TREAD: ISurface = {
  id: "tread",
  origin: { x: 1.5, y: 0.2, z: 0 },
  rotation: QUARTER,
  width: 0.4,
  depth: 1,
};

describe("prepareSurfaces", () => {
  test("keeps a displayed tread and its warning alongside a lost neighboring face", (): void => {
    const warning: IAutoMovieMotionError = toHumanMotionError({
      kind: "affordance", axis: "front", value: "front",
      reason: "the tread is at its travel limit", fix: "leave room for the tread",
    }, 3, undefined, "warning");
    const failure: IAutoMovieMotionError = toHumanMotionError({
      kind: "affordance", axis: "rear", value: "rear",
      reason: "the rear tread has no pose", fix: "attach the rear tread",
    }, 3);
    const context: ISurfacesContext = support([
      affordance("front", "surface", {}), affordance("rear", "surface", {}),
    ]).context;
    const read: ReturnType<typeof prepareSurfaces> = prepareSurfaces({
      ...context,
      prop: (subject: string): ReturnType<ISurfacesContext["prop"]> => ({
        ...context.prop(subject),
        prepareSite: (id: string): ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> =>
          (): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> =>
            id === "rear"
              ? { success: false, value: null, errors: [failure] }
              : { success: true, value: { position: TREAD.origin, rotation: QUARTER }, warnings: [warning] },
      }),
    }, "stairs");
    const result: ReturnType<typeof read> = read(0);
    assert.equal(result.success, false);
    assert.deepEqual(result.errors, [failure]);
    assert.deepEqual(result.warnings, [warning]);
    assert.deepEqual(result.value.map((face: ISurface): string | undefined => face.id), ["front"]);
  });

  test("places each upward surface by the prop's frame at the step's second", () => {
    const { context, reads } = support([
      affordance("tread", "surface", { width: 0.4, depth: 1 }),
      affordance("rail", "handle", {}),
      affordance("wall", "surface", { width: 0.4, depth: 1 }, AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 })(90)),
    ]);
    const surfaces: ISurface[] = requireMotionValue(prepareSurfaces(context, "escalator")(0.5));
    assert.deepEqual(reads.frame, [3.5]);
    assert.equal(surfaces.length, 1);
    assert.equal(surfaces[0]!.id, "tread");
    assert.ok(near(surfaces[0]!.origin, TREAD.origin));
    assert.equal(surfaces[0]!.width, 0.4);
    assert.equal(surfaces[0]!.depth, 1);
  });

  test("gives a surface without an extent an unbounded face", () => {
    const [deck]: ISurface[] = requireMotionValue(
      prepareSurfaces(support([affordance("deck", "surface", {})]).context, "deck")(0),
    );
    assert.equal(deck!.width, Infinity);
    assert.equal(deck!.depth, Infinity);
  });

  test("reads a moving surface at its displayed site and never the prop's frame", () => {
    const { context, reads } = support(
      [affordance("stepFace", "surface", { width: 0.2, depth: 0.5 })],
      () => (seconds: number) => ({ position: { x: seconds, y: 0.2, z: 0 }, rotation: QUARTER }),
    );
    const surfaces: ReturnType<typeof prepareSurfaces> = prepareSurfaces(context, "deck");
    for (const t of [1.7, 0.3, 1.7]) assert.equal(requireMotionValue(surfaces(t))[0]!.origin.x, t + 3);
    assert.deepEqual(reads.frame, []);
  });

  test("prepares the prop once and reads its frame once per second for all its faces", () => {
    const { context, reads } = support([
      affordance("a", "surface", { width: 0.4, depth: 1 }),
      affordance("b", "surface", { width: 0.4, depth: 1 }),
    ]);
    const surfaces: ReturnType<typeof prepareSurfaces> = prepareSurfaces(context, "deck");
    assert.deepEqual({ prop: reads.prop, frame: reads.frame.length }, { prop: 1, frame: 0 });
    // Repeated, reversed and interleaved seconds: both faces share one
    // frame read per second.
    const seconds: number[] = [0.5, 0, 0.5, 0.25];
    for (const t of seconds) assert.equal(requireMotionValue(surfaces(t)).length, 2);
    assert.deepEqual(reads.frame, seconds.map((t) => t + 3));
    assert.equal(reads.prop, 1);
  });

  test("prepares each moving face's site once", () => {
    const { context, reads } = support(
      [affordance("a", "surface", { width: 0.4, depth: 1 }), affordance("b", "surface", { width: 0.4, depth: 1 })],
      () => (seconds: number) => ({ position: { x: seconds, y: 0.2, z: 0 }, rotation: QUARTER }),
    );
    const surfaces: ReturnType<typeof prepareSurfaces> = prepareSurfaces(context, "deck");
    for (const t of [1, 0, 1]) requireMotionValue(surfaces(t));
    assert.deepEqual({ prop: reads.prop, site: reads.site, frame: reads.frame.length }, { prop: 1, site: 2, frame: 0 });
  });
});

describe("local", () => {
  test("expresses a world point in a surface's frame", () => {
    assert.ok(near(local(TREAD, { x: 1.5, y: 0.25, z: 0.3 }), { x: -0.3, y: 0.05, z: 0 }));
  });
});

describe("holds", () => {
  test("bears a point within the face's extent and bearing height", () => {
    assert.equal(holds(TREAD, { x: 1.5, y: 0.25, z: 0.1 }), true);
    // 0.15 m above the face, then 0.3 m across a 0.4 m wide face.
    assert.equal(holds(TREAD, { x: 1.5, y: 0.35, z: 0.1 }), false);
    assert.equal(holds(TREAD, { x: 1.5, y: 0.25, z: 0.3 }), false);
  });

  test("bears any point at its height on an unbounded face", () => {
    assert.equal(holds({ ...TREAD, width: Infinity, depth: Infinity }, { x: 50, y: 0.2, z: -40 }), true);
  });
});

describe("fit", () => {
  /** A 0.2 m wide deck at the tread's place. */
  const deck: ISurface = { ...TREAD, width: 0.2, depth: 0.5 };
  /** A 0.1 m wide, 0.2 m long sole centred 0.07 m off the deck's centre across it. */
  const sole: IAutoMovieVector3[] = [0.02, 0.12].flatMap((x) =>
    [-0.1, 0.1].map((z) =>
      AutoMovieEngineVector3.add(deck.origin, AutoMovieEngineQuaternion.rotateVector(deck.rotation, { x, y: 0, z })),
    ),
  );

  test("moves an overhanging sole inward by its overhang in the face's frame", () => {
    // The sole's outer edge at 0.12 m passes the 0.1 m half width by 0.02 m.
    assert.ok(near(fit(deck, sole)!, AutoMovieEngineQuaternion.rotateVector(QUARTER, { x: -0.02, y: 0, z: 0 })));
  });

  test("leaves a contained sole in place", () => {
    assert.ok(near(fit({ ...deck, width: 0.3 }, sole)!, { x: 0, y: 0, z: 0 }));
  });

  test("refuses a sole wider than its face", () => {
    assert.equal(fit({ ...deck, width: 0.09 }, sole), null);
  });
});

describe("outside", () => {
  /** A 0.2 m long sole straddling the deck's front edge at 0.25 m. */
  const sole: IAutoMovieVector3[] = [0.2, 0.4].map((z) =>
    AutoMovieEngineVector3.add(TREAD.origin, AutoMovieEngineQuaternion.rotateVector(TREAD.rotation, { x: 0, y: 0, z })),
  );
  const deck: ISurface = { ...TREAD, depth: 0.5 };

  test("clears an overlapping sole past the edge the step heads for", () => {
    assert.ok(Math.abs(outside(deck, sole, true) - (0.25 - 0.2)) <= ROUNDING);
    assert.ok(Math.abs(outside(deck, sole, false) - (-0.25 - 0.4)) <= ROUNDING);
  });

  test("leaves a clear sole and an unbounded deck alone", () => {
    assert.equal(outside({ ...deck, depth: 0.3 }, sole, true), 0);
    assert.equal(outside({ ...deck, depth: Infinity }, sole, true), 0);
  });
});

describe("correction", () => {
  test("moves an interval inside its extent by the least distance", () => {
    assert.ok(Math.abs(correction(-0.1, 0.1, 0.4)! - 0) <= ROUNDING);
    assert.ok(Math.abs(correction(-0.3, -0.1, 0.4)! - 0.1) <= ROUNDING);
    assert.ok(Math.abs(correction(0.1, 0.3, 0.4)! - -0.1) <= ROUNDING);
    assert.ok(Math.abs(correction(0, 0.4, 0.4)! - -0.2) <= ROUNDING);
  });

  test("refuses an interval longer than its extent", () => {
    assert.equal(correction(0, 0.5, 0.4), null);
  });
});
