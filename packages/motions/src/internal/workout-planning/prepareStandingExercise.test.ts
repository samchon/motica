import type { IAutoMovieMotionError } from "@automovie/interface";
import { readMotionFinding } from "../test/motions/readMotionFinding";
import type {
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanExercise,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionTarget,
} from "@automovie/interface";
import assert from "node:assert/strict";
import { beforeAll, describe, test } from "vitest";

import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieMotionHumanWorkout } from "../../exercise/AutoMovieMotionHumanWorkout";
import { AutoMovieMotionHumanEvaluator } from "../../perform/AutoMovieMotionHumanEvaluator";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { humanFixtureBody } from "../test/motions/humanFixtureBody";
import { motionActionContext } from "../test/motions/motionActionContext";
import { prepareStandingExercise } from "./prepareStandingExercise";
import { requireMotionValue } from "../test/motions/requireMotionValue";

let body: IAutoMovieMotionHumanBody;
beforeAll(async (): Promise<void> => {
  body = await humanFixtureBody("m-average");
});

function squat(
  params: Omit<IAutoMovieMotionHumanExercise.IParams, "kind">,
  seed: string = "unit",
): IAutoMovieMotionHumanPrepared {
  return requireMotionValue(prepareStandingExercise(
    motionActionContext<IAutoMovieMotionHumanExercise.IParams>(
      body,
      { kind: "squat", ...params },
      { seed },
    ),
  ));
}

/** The top of the box prop, a step-up's raised surface. */
const BOX: IAutoMovieMotionTarget = { kind: "prop", subject: "box", point: "top" };

/** A box whose top is 0.3 m high, its near edge 0.3 m ahead of the performer, facing up. */
function box(): IAutoMovieMotionHumanProp {
  return {
    subject: "box",
    frame: { position: { x: 0, y: 0, z: 0.3 }, rotation: { x: 0, y: 0, z: 0, w: 1 } },
    points: { top: { point: { x: 0, y: 0.3, z: 0 }, normal: { x: 0, y: 1, z: 0 } } },
  };
}

function at(prepared: IAutoMovieMotionHumanPrepared, name: string): number {
  const event: IAutoMovieMotionEvent | undefined = prepared.events.find(
    (e: IAutoMovieMotionEvent): boolean => e.name === name,
  );
  assert.ok(event !== undefined, `event ${name}`);
  return event.time;
}

describe("prepareStandingExercise", () => {
  test("counts each squat's lowering, bottom, rise and top in order", () => {
    const prepared: IAutoMovieMotionHumanPrepared = squat({ count: 3 });
    assert.equal(prepared.family, "exercise");
    let previous: number = -Infinity;
    for (const n of [1, 2, 3])
      for (const cue of ["eccentricStart", "bottom", "concentricStart", "top"]) {
        const time: number = at(prepared, `${cue}${n}`);
        assert.ok(time >= previous, `${cue}${n} at ${time} after ${previous}`);
        previous = time;
      }
    assert.ok(!prepared.events.some((e) => e.name === "bottom4"));
  });

  test("lowers the thighs to the declared depth and keeps the feet where they stand", () => {
    const context = motionActionContext<IAutoMovieMotionHumanExercise.IParams>(
      body,
      { kind: "squat", depth: "parallel", count: 2 },
      { seed: "unit" },
    );
    const prepared: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareStandingExercise(context));
    const read = AutoMovieMotionHumanEvaluator.prepareRead(body, prepared);
    const resolve = prepareResolveHumanPosture(body);
    const bones = preparePoseBones(body);
    const boneAt = (t: number) =>
      bones(resolve(read(t, [], undefined, context.entry.posture)).pose);
    const start = boneAt(0);
    for (let t: number = 0; t <= prepared.end; t += 1 / 30)
      for (const side of ["left", "right"] as const) {
        const foot: number = AutoMovieEngineBoneIndex[`${side}Foot`];
        const slip: number = AutoMovieEngineVector3.distance(
          boneAt(t)[foot]!.worldPosition,
          start[foot]!.worldPosition,
        );
        assert.ok(slip <= 0.001, `${side} foot slips ${(slip * 1000).toFixed(1)} mm at ${t.toFixed(2)} s`);
      }
    // The parallel depth sets the thighs level at each bottom.
    for (const n of [1, 2]) {
      const placed = boneAt(at(prepared, `bottom${n}`));
      for (const side of ["left", "right"] as const) {
        const hip = placed[AutoMovieEngineBoneIndex[`${side}UpperLeg`]]!.worldPosition;
        const knee = placed[AutoMovieEngineBoneIndex[`${side}LowerLeg`]]!.worldPosition;
        const angle: number =
          (Math.atan2(knee.y - hip.y, Math.hypot(knee.x - hip.x, knee.z - hip.z)) * 180) / Math.PI;
        assert.ok(Math.abs(angle) <= 1, `bottom${n} ${side} thigh ${angle.toFixed(1)} degrees off level`);
      }
    }
  });

  test("keeps both feet planted from start to end", () => {
    const prepared: IAutoMovieMotionHumanPrepared = squat({});
    const feet = prepared.contacts.filter((c) => c.part.endsWith("Foot"));
    assert.deepEqual(feet.map((c) => c.part).sort(), ["leftFoot", "rightFoot"]);
    for (const contact of feet) {
      assert.equal(contact.start, 0);
      assert.equal(contact.end, 1);
    }
  });

  test("times the 2-0-1 tempo around each repetition's own trial", () => {
    // The default eccentric 2 s and concentric 1 s, within two 10 % spreads.
    const prepared: IAutoMovieMotionHumanPrepared = squat({ count: 2 });
    for (const n of [1, 2]) {
      const down: number = at(prepared, `bottom${n}`) - at(prepared, `eccentricStart${n}`);
      const up: number = at(prepared, `top${n}`) - at(prepared, `concentricStart${n}`);
      assert.ok(down > 1.6 && down < 2.4, `lowering ${down} s`);
      assert.ok(up > 0.8 && up < 1.2, `rising ${up} s`);
    }
    assert.notEqual(
      at(squat({}, "s1"), "bottom1"),
      at(squat({}, "s2"), "bottom1"),
    );
    assert.equal(at(squat({}, "s1"), "bottom1"), at(squat({}, "s1"), "bottom1"));
  });

  test("refuses a count that is not a positive whole number, a negative tempo span, and a surface or bottom pause its kind does not take", () => {
    for (const [params, axis] of [
      [{ kind: "lunge", count: 1.5 }, "count"],
      [{ kind: "highKnees", count: 0 }, "count"],
      [
        {
          kind: "squat",
          tempo: { eccentricDuration: -1, bottomPauseDuration: 0, concentricDuration: 1 },
        },
        "tempo.eccentricDuration",
      ],
      [{ kind: "stepUp" }, "on"],
      [{ kind: "squat", on: BOX }, "on"],
      [
        {
          kind: "stepUp",
          on: BOX,
          tempo: { eccentricDuration: 2, bottomPauseDuration: 0.5, concentricDuration: 2 },
        },
        "tempo.bottomPauseDuration",
      ],
    ] as const satisfies readonly (readonly [IAutoMovieMotionHumanExercise.IParams, string])[])
      {
        const finding: IAutoMovieMotionError = readMotionFinding(prepareStandingExercise(
            motionActionContext<IAutoMovieMotionHumanExercise.IParams>(body, params, { props: [box()] }),
          ));
        assert.ok(finding.kind === "parameter" &&
          finding.axis === axis);
      }
  });
});

/**
 * Pin the lunge's, the lunge twist's, the split squat's, high knees', butt
 * kicks' and the jumping jack's plans through the public exercise template.
 *
 * Scenarios:
 *
 * 1. Each stepping kind publishes its repetition's cues in order, the lunge
 *    and the lunge twist with their `plant`, `lower`, `push` and `recover`;
 *    the split squat steps in from `enter` before its first repetition and
 *    out from `release` to `relax` after its last.
 * 2. The lunge's lead foot leaves and lands twice a repetition while the
 *    trailing foot bears throughout; the lunge twist's lead alternates from
 *    `side`, each foot leaving and landing twice in a repetition it leads;
 *    the split squat's lead foot bears on its footprint over every
 *    repetition and on its entry place only after stepping back; high knees
 *    and butt kicks lift alternate feet, the first on `side`. A foot that
 *    leaves its place as the act opens has no support there.
 * 3. The step-up moves one foot per stance onto a box and off it, in order
 *    `stepOn`, `top`, `stepOff` and `down` each repetition, both feet
 *    bearing on the box at some point. A brisker manner (`pace` 1.2) takes
 *    each move sooner, so the same draw reaches every cue earlier.
 * 4. Each stepping kind keeps its own pace when no tempo is given.
 * 5. The jumping jack publishes its bounces' `dipApart` and `dipTogether`
 *    between its flights' take-offs and landings, each cue strictly after
 *    the one before; both feet leave twice a repetition and bear through the
 *    opening dip and the closing rise; each flight keeps its own 0.18 s pace.
 *    The plan prepares only if every bounce sinks deep enough to meet its
 *    flights' rates, which the support's declared flights refuse otherwise.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names each kind's cues, the feet's support windows and the default paces.
 * @evidence contracts/development/testing.md#behavioral-verification Calls AutoMovieMotionHumanWorkout.exercise from a standing entry and reads only the published cues and contact windows.
 * @evidence contracts/development/testing.md#independent-expectations The window counts follow from the feet each kind lifts per repetition, the step-up's cue order from its documented stances, and the paces from the kinds' documented spans within two 10 % spreads of the performer's timing.
 */
describe("AutoMovieMotionHumanWorkout.exercise kinds", () => {
  function plan(
    params: IAutoMovieMotionHumanExercise.IParams,
  ): IAutoMovieMotionHumanPrepared {
    return requireMotionValue(AutoMovieMotionHumanWorkout.exercise(
      motionActionContext<IAutoMovieMotionHumanExercise.IParams>(body, params, { seed: "unit" }),
    ));
  }
  function windows(prepared: IAutoMovieMotionHumanPrepared, part: string): number {
    return prepared.contacts.filter((contact) => contact.part === part).length;
  }

  test("publishes each kind's repetition cues in order", () => {
    const stepped: readonly string[] = ["eccentricStart", "plant", "lower", "bottom", "concentricStart", "push", "recover", "top"];
    const plain: readonly string[] = ["eccentricStart", "bottom", "concentricStart", "top"];
    const orders: readonly [IAutoMovieMotionHumanExercise.Kind, readonly string[]][] = [
      ["lunge", stepped],
      ["lungeTwist", stepped],
      ["splitSquat", plain],
      ["highKnees", plain],
      ["buttKicks", plain],
    ];
    for (const [kind, cues] of orders) {
      const prepared: IAutoMovieMotionHumanPrepared = plan({ kind, count: 2 });
      let previous: number = -Infinity;
      for (const n of [1, 2])
        for (const cue of cues) {
          const time: number = at(prepared, `${cue}${n}`);
          assert.ok(time >= previous, `${kind} ${cue}${n} at ${time} after ${previous}`);
          previous = time;
        }
    }
    const split: IAutoMovieMotionHumanPrepared = plan({ kind: "splitSquat", count: 2 });
    assert.ok(at(split, "enter") < at(split, "eccentricStart1"), "the split squat steps in first");
    assert.ok(at(split, "top2") < at(split, "release"), "it steps out after the last repetition");
    assert.ok(at(split, "release") < at(split, "relax") && at(split, "relax") < split.end, "and stands on both feet after landing");
  });

  test("lifts each kind's feet in its own pattern", () => {
    // The lunge's lead foot leaves as the act opens, bears on its footprint
    // during each outing and on its entry place over each top pause; the
    // trailing foot bears throughout.
    const lunge: IAutoMovieMotionHumanPrepared = plan({ kind: "lunge", count: 2, side: "left" });
    assert.equal(windows(lunge, "rightFoot"), 1);
    assert.equal(windows(lunge, "leftFoot"), 4);
    // High knees lift the right knee as the act opens and on repetition 3,
    // the left on 2 and 4: the right foot bears between its lifts and after
    // them, the left before, between and after its lifts, through the settle
    // on both feet that ends the act.
    const knees: IAutoMovieMotionHumanPrepared = plan({ kind: "highKnees", count: 4 });
    assert.equal(windows(knees, "rightFoot"), 2);
    assert.equal(windows(knees, "leftFoot"), 3);
    for (const foot of ["leftFoot", "rightFoot"])
      assert.ok(knees.contacts.some((c) => c.part === foot && Math.abs(c.end - 1) < 1e-9), `${foot} bears at the end`);
    assert.ok(
      knees.contacts.some((c) => c.part === "leftFoot" && c.start === 0) &&
        !knees.contacts.some((c) => c.part === "rightFoot" && c.start === 0),
      "the right knee rises first while the left foot bears",
    );
    // The lunge twist leads with the right on repetition 1 and the left on 2:
    // each foot bears on its entry place around its own outing and on its
    // footprint during it, and the right's outing opens the act.
    const twist: IAutoMovieMotionHumanPrepared = plan({ kind: "lungeTwist", count: 2 });
    assert.equal(windows(twist, "rightFoot"), 2);
    assert.equal(windows(twist, "leftFoot"), 3);
    // The split squat's lead foot steps out as the act opens, bears on its
    // footprint across both repetitions and on its entry place after
    // stepping back; the trailing foot bears throughout.
    const split: IAutoMovieMotionHumanPrepared = plan({ kind: "splitSquat", count: 2, side: "left" });
    assert.equal(windows(split, "rightFoot"), 1);
    assert.equal(windows(split, "leftFoot"), 2);
    const share = (name: string): number => at(split, name) / split.end;
    assert.ok(
      split.contacts.some((c) => c.part === "leftFoot" && Math.abs(c.start - share("eccentricStart1")) < 1e-9 && Math.abs(c.end - share("release")) < 1e-9),
      "the lead foot bears on its footprint from the first repetition to the step back",
    );
    // Butt kicks lift alternate feet as high knees do.
    const kicks: IAutoMovieMotionHumanPrepared = plan({ kind: "buttKicks", count: 4 });
    assert.equal(windows(kicks, "rightFoot"), 2);
    assert.equal(windows(kicks, "leftFoot"), 3);
  });

  test("jumps a jack's feet apart and together on its flights", () => {
    const jacks: IAutoMovieMotionHumanPrepared = plan({ kind: "jumpingJack", count: 2 });
    let previous: number = -Infinity;
    for (const n of [1, 2])
      for (const cue of ["eccentricStart", "bottom", "dipApart", "concentricStart", "top", "dipTogether"]) {
        const time: number = at(jacks, `${cue}${n}`);
        assert.ok(time > previous, `jumpingJack ${cue}${n} at ${time} after ${previous}`);
        previous = time;
      }
    // The feet bear together through the opening dip, then apart and
    // together in turn, and together through the closing rise.
    for (const foot of ["leftFoot", "rightFoot"])
      assert.equal(windows(jacks, foot), 5, foot);
    const single: IAutoMovieMotionHumanPrepared = plan({ kind: "jumpingJack", count: 1 });
    const span: number = at(single, "bottom1") - at(single, "eccentricStart1");
    assert.ok(Math.abs(span - 0.18) <= 0.2 * 0.18 + 1e-9, `jumpingJack rises in ${span} s`);
  });

  test("steps one foot at a time onto the box and off it", () => {
    // The right foot steps onto the box, the left follows it, steps back
    // down and the right follows, once a repetition.
    const stepUp = (manner?: IAutoMovieMotionHumanExercise.IParams["manner"]): IAutoMovieMotionHumanPrepared =>
      requireMotionValue(AutoMovieMotionHumanWorkout.exercise(
        motionActionContext<IAutoMovieMotionHumanExercise.IParams>(
          body,
          { kind: "stepUp", count: 2, on: BOX, ...(manner === undefined ? {} : { manner }) },
          { seed: "unit", props: [box()] },
        ),
      ));
    const prepared: IAutoMovieMotionHumanPrepared = stepUp();
    let previous: number = -Infinity;
    for (const n of [1, 2])
      for (const cue of ["stepOn", "top", "stepOff", "down"]) {
        const time: number = at(prepared, `${cue}${n}`);
        assert.ok(time > previous, `${cue}${n} at ${time} after ${previous}`);
        previous = time;
      }
    for (const foot of ["leftFoot", "rightFoot"])
      assert.ok(
        prepared.contacts.some((c) => c.part === foot && c.support.kind === "prop" && c.support.subject === "box"),
        `${foot} bears on the box`,
      );
    // The manner's pace divides the moves' seconds.
    const brisk: IAutoMovieMotionHumanPrepared = stepUp({ pace: 1.2 });
    for (const n of [1, 2])
      for (const cue of ["stepOn", "top", "stepOff", "down"])
        assert.ok(at(brisk, `${cue}${n}`) < at(prepared, `${cue}${n}`), `a brisk ${cue}${n} at ${at(brisk, `${cue}${n}`)} s comes before ${at(prepared, `${cue}${n}`)} s`);
  });

  test("keeps each kind's own pace when no tempo is given", () => {
    const paces: readonly [IAutoMovieMotionHumanExercise.Kind, number][] = [
      ["highKnees", 0.35],
      ["buttKicks", 0.3],
      ["splitSquat", 2],
      ["lungeTwist", 2],
    ];
    for (const [kind, seconds] of paces) {
      const prepared: IAutoMovieMotionHumanPrepared = plan({ kind, count: 1 });
      const span: number = at(prepared, "bottom1") - at(prepared, "eccentricStart1");
      assert.ok(Math.abs(span - seconds) <= 0.2 * seconds + 1e-9, `${kind} rises in ${span} s`);
    }
    // The lunge twist holds its turn half a second at the bottom.
    const twist: IAutoMovieMotionHumanPrepared = plan({ kind: "lungeTwist", count: 1 });
    assert.ok(Math.abs(at(twist, "concentricStart1") - at(twist, "bottom1") - 0.5) < 1e-9);
  });
});
