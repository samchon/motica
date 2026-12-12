import { requireArchetypeFixture } from "../../requireArchetypeFixture";
import { nclose, vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieArchetypeArticulation,
  AutoMovieArchetypeFrame,
} from "@automovie/archetypes";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieMotionHumanOperateDrive,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionPropDrive,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import type { IContext as IOperateDriveContext } from "./IContext";
import { requireMotionValue } from "../../../test/motions/requireMotionValue";
import { preparePart as operateDrivePreparePart } from "./preparePart";
import { drive as operateDriveDrive } from "./drive";

/** Sixty-four binary64 rounding units cover one quarter-turn at a 7 m scale. */
const ROUNDING: number = 64 * Number.EPSILON * 7;

/** Check the composed knob and hinge against an independent quarter-turn. */
function nested(): void {
  const origin: IAutoMovieAffordance["frame"] = AutoMovieArchetypeFrame.upright(
    { x: 0, y: 0, z: 0 },
  );
  const hinge: IAutoMovieAffordance = {
    id: "hinge",
    kind: "hinge",
    frame: origin,
    extent: null,
    travel: 90,
  };
  const latch: IAutoMovieAffordance = {
    id: "latch",
    kind: "knob",
    frame: AutoMovieArchetypeFrame.upright({ x: 1, y: 0, z: 0 }),
    extent: null,
    travel: 90,
    rides: hinge.id,
  };
  const grip: IAutoMovieAffordance = {
    id: "grip",
    kind: "handle",
    frame: AutoMovieArchetypeFrame.upright({ x: 2, y: 0, z: 0 }),
    extent: null,
    rides: latch.id,
  };
  const unrelated: IAutoMovieAffordance = { ...hinge, id: "unrelated" };
  const affordances: IAutoMovieAffordance[] = [hinge, latch, grip, unrelated];
  const project: ReturnType<typeof AutoMovieArchetypeArticulation.prepare> = AutoMovieArchetypeArticulation.prepare("nested", {
    parts: [],
    affordances,
  });
  function articulate(
    state: Readonly<Record<string, number>>,
  ): IAutoMovieMotionHumanProp.IPosed {
    const frames: ReturnType<typeof project>["value"] = requireArchetypeFixture(project(new Map(Object.entries(state))));
    return {
      affordances: affordances.map(
        (a: IAutoMovieAffordance): IAutoMovieAffordance => ({
          ...a,
          frame: frames.frame(a.id)!,
        }),
      ),
    };
  }
  const reader: IAutoMovieMotionHumanPropReader = {
    prop: {
      subject: "door",
      frame: { position: origin.translation, rotation: origin.rotation },
      points: {},
      affordances,
      articulate,
    },
    frame: (): IAutoMovieRigidTransform => reader.prop.frame,
    state: (seconds: number): Readonly<Record<string, number>> => ({
      hinge: seconds < 1 ? 0 : 90,
      latch: 0,
      unrelated: seconds < 2 ? 0 : 90,
    }),
  };
  const part: IAutoMovieMotionHumanOperateDrive.IPart | undefined =
    requireMotionValue(operateDrivePreparePart(
      { offset: 0, prop: (): IAutoMovieMotionHumanPropReader => reader },
      { kind: "prop", subject: "door", point: grip.id },
      90,
      "knob",
    ));
  if (part === undefined) throw new Error("Expected nested latch");
  const jam: IAutoMovieArchetypeError = {
    domain: "archetype", archetype: "door", kind: "articulation", severity: "error",
    axis: "hinge", path: "door.hinge", value: 90, feasible: null,
    expected: "an admitted hinge", reason: "the hinge cannot open farther",
    fix: "return the door to its working interval",
  };
  const warning: IAutoMovieArchetypeError = {
    ...jam, severity: "warning", reason: "the hinge approaches its stop",
  };
  const blocked: IAutoMovieMotionHumanPropReader = {
    ...reader,
    prop: {
      ...reader.prop,
      articulate: (state: Readonly<Record<string, number>>): IAutoMovieMotionHumanProp.ArticulationResult =>
        ({ success: false, value: articulate(state), errors: [jam], warnings: [warning] }),
    },
  };
  const rejected: ReturnType<typeof operateDrivePreparePart> = operateDrivePreparePart(
    { offset: 1, prop: (): IAutoMovieMotionHumanPropReader => blocked },
    { kind: "prop", subject: "door", point: grip.id },
    10,
    "hinge",
  );
  assert.ok(!rejected.success);
  assert.equal(rejected.value, null);
  assert.equal(rejected.errors[0]?.source, jam);
  assert.equal(rejected.warnings?.[0]?.source, warning);
  assert.equal(rejected.errors[0]?.location?.filmTime, 1);
  const stroke: ReturnType<typeof operateDrivePreparePart> = operateDrivePreparePart(
    { offset: 0, prop: (): IAutoMovieMotionHumanPropReader => blocked },
    { kind: "prop", subject: "door", point: grip.id },
    90,
    "knob",
  );
  assert.ok(stroke.success && stroke.value !== undefined);
  for (const film of [2.5, 0.25, 2.5]) {
    const sample: ReturnType<IAutoMovieMotionHumanOperateDrive.IPart["place"]> = stroke.value.place(1, film);
    assert.ok(!sample.success);
    assert.equal(sample.errors[0]?.source, jam);
    assert.equal(sample.errors[0]?.location?.filmTime, film);
    assert.equal(sample.warnings?.[0]?.source, warning);
    assert.equal(sample.warnings?.[0]?.location?.filmTime, film);
    assert.ok(sample.value !== null);
    assert.ok(vclose(sample.value.point, { x: film < 1 ? 1 : -1, y: 0, z: -1 }, ROUNDING));
  }
  for (const [seconds, expected] of [
    [2.5, { x: -1, y: 0, z: -1 }],
    [0.25, { x: 1, y: 0, z: -1 }],
    [1.5, { x: -1, y: 0, z: -1 }],
    [2.5, { x: -1, y: 0, z: -1 }],
  ] as const) {
    const displayed: IAutoMovieAffordance = articulate({
      ...reader.state!(seconds),
      latch: 90,
    }).affordances.find(
      (a: IAutoMovieAffordance): boolean => a.id === grip.id,
    )!;
    assert.ok(vclose(displayed.frame.translation, expected, ROUNDING) &&
        vclose(requireMotionValue(part.place(1, seconds)).point, expected, ROUNDING), `the same nested grip follows the displayed hinge at ${seconds} s`);
  }
}

/**
 * Check that the operated joint coordinate drives both displayed contact and
 * authored motion.
 *
 * Scenarios:
 *
 * 1. Find the slider under the handle. At three quarter progress add 0.375 m to
 *    the 0.25 m starting slide, keeping other joints fixed and reading the
 *    handle at each requesting film second.
 * 2. Publish the slider's start, end and midpoint drive. Reject driving another
 *    kind of joint through the same chain.
 * 3. Read a latch grip below a hinged ancestor at the current second, even after
 *    the latch reaches its own final travel.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The cases specify the joint, stroke values and film-time ownership of carried contact.
 * @evidence contracts/development/testing.md#behavioral-verification The real operated-part and drive readers consume typed articulated hierarchies with exact joint and frame callbacks.
 * @evidence contracts/development/testing.md#independent-expectations The slide uses the specified fraction of 0.5 m. The nested expected point follows the authored ancestor transform independently.
 */
describe("drive", (): void => {
  test("drives both displayed contact and authored motion from the operated joint coordinate", (): void => {
    const frame: IAutoMovieAffordance["frame"] = {
      translation: { x: 0, y: 0, z: 1 },
      rotation: { x: 0, y: 0, z: 0, w: 1 },
      scale: { x: 1, y: 1, z: 1 },
    };
    const slider: IAutoMovieAffordance = {
      id: "drawer",
      kind: "slider",
      frame,
      extent: null,
      travel: 1,
    };
    const handle: IAutoMovieAffordance = {
      id: "pull",
      kind: "handle",
      frame,
      extent: null,
      rides: "front",
    };
    const front: IAutoMovieAffordance = {
      ...handle,
      id: "front",
      rides: "drawer",
    };
    const unrelated: IAutoMovieAffordance = { ...slider, id: "other" };
    function frameAt(seconds: number): IAutoMovieRigidTransform {
      return {
        position: { x: seconds, y: 2, z: 4 },
        rotation: { x: 0, y: Math.SQRT1_2, z: 0, w: Math.SQRT1_2 },
      };
    }
    const reader: IAutoMovieMotionHumanPropReader = {
      frame: frameAt,
      state: (seconds: number): Readonly<Record<string, number>> => {
        if (seconds !== 4) throw new Error("Expected the prop's opening state");
        return { drawer: 0.25, other: 0.5 };
      },
      prop: {
        subject: "cabinet",
        frame: frameAt(4),
        points: {},
        affordances: [handle, front, unrelated, slider],
        articulate: (
          state: Readonly<Record<string, number>>,
        ): IAutoMovieMotionHumanProp.IPosed => {
          const travel: number | undefined = state.drawer;
          if (travel === undefined || state.other !== 0.5)
            throw new Error(
              "Expected the edited drawer and the original other degree",
            );
          return {
            affordances: [
              {
                ...handle,
                frame: { ...frame, translation: { x: travel, y: 0, z: 1 } },
              },
            ],
          };
        },
      },
    };
    const context: IOperateDriveContext = {
      offset: 4,
      prop: (): IAutoMovieMotionHumanPropReader => reader,
    };
    const part: IAutoMovieMotionHumanOperateDrive.IPart | undefined =
      requireMotionValue(operateDrivePreparePart(
        context,
        { kind: "prop", subject: "cabinet", point: "pull" },
        0.5,
        "slider",
      ));
    if (part === undefined) throw new Error("Expected a posed slider contact");
    const late: IAutoMovieMotionHumanOperateDrive.IPlace = requireMotionValue(part.place(0.75, 6));
    const early: IAutoMovieMotionHumanOperateDrive.IPlace = requireMotionValue(part.place(0.75, 4));
    assert.ok(part.contact === "pull" &&
        part.articulation === "drawer" &&
        nclose(part.base, 0.25, ROUNDING) &&
        vclose(late.point, { x: 7, y: 2, z: 3.375 }, ROUNDING) &&
        vclose(early.point, { x: 5, y: 2, z: 3.375 }, ROUNDING) &&
        vclose(late.normal, { x: 0, y: 1, z: 0 }, ROUNDING), "one degree owns the contact on all its requested world frames");
    const drive: IAutoMovieMotionPropDrive = operateDriveDrive(part, {
      end: 4,
      time: (name: string): number => (name === "strokeStart" ? 1 : 3),
      ratio: (from: string, to: string): ((sample: number) => number) => {
        if (from !== "strokeStart" || to !== "strokeEnd")
          throw new Error("Expected the authored stroke clock");
        return (sample: number): number => {
          if (sample !== 2) throw new Error("Expected the stroke midpoint");
          return 0.5;
        };
      },
    });
    assert.ok(drive.prop === "cabinet" &&
        drive.articulation === "drawer" &&
        nclose(drive.start, 0.25, ROUNDING) &&
        nclose(drive.end, 0.75, ROUNDING) &&
        nclose(drive.travel(2), 0.5, ROUNDING) &&
        requireMotionValue(operateDrivePreparePart(
          context,
          { kind: "prop", subject: "cabinet", point: "pull" },
          0.5,
          "hinge",
        )) === undefined, "publish the same slider's stroke between the declared clock instants");
    nested();
  });
});
