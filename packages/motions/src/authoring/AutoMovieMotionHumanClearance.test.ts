import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanClearance,
  IAutoMovieMotionHumanObstacle,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanVariation,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanClearance,
  AutoMovieMotionHumanDefaults,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanGait,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanVariation,
} from "../index";
import {
  resolve as humanSkillResolve,
} from "../internal/striking-timing/human-skill/resolve";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/**
 * A prepared head clearance keeps its margin by turning free joints.
 *
 * The average man stands upright facing +Z; a wall rises from the floor 0.15 m
 * ahead of his head's joint. Fixed phases `a` (0.5 s), `b` (1 s) and `c`
 * (0.5 s) give the half-open window [0.5, 1.5) s.
 *
 * Scenarios:
 *
 * 1. The displayed head stays 30 mm farther from the wall within the
 *    shortfall, including at the first key. The joint tracks are confined to
 *    the trunk and head, and the root stays fixed.
 * 2. At the end of the window and outside it the composed posture is the base's.
 * 3. A margin smaller than the gap he stands at leaves the posture as it is.
 * 4. Refusals: an arm's bone on `parts` (`parameter`), the hips on `parts`
 *    (`parameter`), and a margin of 2 m, beyond any reach of the spine, on
 *    `parts` (`reach`) during preparation.
 * 5. The act reads the same posture at every sampled second, read forward
 *    and backward.
 * 6. A margin given as a skill range (8 cm for a novice, 2 cm for an elite)
 *    draws more for a novice than an elite, reports the reading under its
 *    key in the part's variations, and the same seed replays it.
 * 7. A draw below the nominal margin keeps the nominal distance. A reachable
 *    increase opens the gap further and an increase beyond the spine's reach
 *    leaves the nominal posture in place.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the kept margin, the handoff to the base, the untouched clear posture, each refusal and order-independent reads.
 * @evidence contracts/development/testing.md#behavioral-verification Composes the part into an act on a stored body with a scene obstacle and measures the evaluator's posture with the public clearance query.
 * @evidence contracts/development/testing.md#independent-expectations The margin is the measured gap plus 30 mm, the window's seconds are the fixed phase sums, and at the end the base posture is the oracle.
 */
describe("clearance keep", () => {
  /**
   * The shortfall `keep` leaves, metres: it restores until the worst pair lies
   * within the 0.1 mm shift its gradient is read over.
   */
  const SHORTFALL: number = 1e-4;

  test("A prepared head clearance keeps its margin by turning free joints", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const standing: IAutoMovieMotionHumanPosture = {
      root: { x: 0, y: body.measure.hipHeight, z: 0 },
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: {},
      limbs: {},
    };
    const head = body.poseResolution.prepareBones(["head"]).map(
      AutoMovieMotionHumanPosture.prepareDisplay(body)(standing),
    )[AutoMovieEngineBoneIndex.head]!.worldPosition.z;
    const near: number = head + 0.15;
    const wall: IAutoMovieMotionHumanObstacle = {
      subject: "wall",
      footprint: [
        { x: -1, y: 0, z: near },
        { x: 1, y: 0, z: near },
        { x: 1, y: 0, z: near + 0.2 },
        { x: -1, y: 0, z: near + 0.2 },
      ],
      bottom: 0,
      top: 3,
    };
    const context: IAutoMovieMotionHumanActionContext = {
      ...motionActionContext(body, {}, { posture: standing }),
      obstacles: (): readonly IAutoMovieMotionHumanObstacle[] => [wall],
    };
    const phases: IAutoMovieMotionHumanPhases<string> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(
      context,
      {
        phases: [
          { name: "a", length: 0.5, fixed: true, event: false },
          { name: "b", length: 1, fixed: true, event: false },
          { name: "c", length: 0.5, fixed: true, event: false },
        ],
      },
    ));
    const base = preparedMotion.part();
    const subjects: readonly IAutoMovieMotionHumanClearance.ISubject[] = [
      { type: "obstacles" },
    ];
    const query = AutoMovieMotionHumanClearance.prepareQuery(context, {
      parts: ["head"],
      subjects,
    });
    const gap = (posture: IAutoMovieMotionHumanPosture, time: number) =>
      requireMotionValue(query(posture, time))[0]!.distance;
    const standingGap: number = gap(standing, 1);
    const keep = (
      props: Partial<IAutoMovieMotionHumanClearance.IKeep<string>>,
    ): ReturnType<typeof AutoMovieMotionHumanClearance.keep> =>
      AutoMovieMotionHumanClearance.keep(context, {
        phases,
        parts: ["head"],
        subjects,
        start: "b",
        end: "c",
        ...props,
      });
    function act(part: IAutoMovieMotionHumanPreparedPart, owner = context) {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(owner, {
        phases,
        base,
        parts: [part],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (time: number) => read(time, [], undefined, standing);
    }
    const unchanged = act(base);

    // 1. The margin is kept inside the window.
    const margin: number = standingGap + 0.03;
    const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(keep({ margin }));
    const plan = act(part);
    const inside: number[] = [0.5, 1, 1.5 - 1 / 30];
    assert.ok(part.tracks.length > 0 &&
        part.tracks.every(
          (track): boolean =>
            track.type === "joint" &&
            ["spine", "chest", "upperChest", "neck", "head"].includes(track.bone),
        ), "the clearance writes only trunk and head joints");
    assert.ok(standingGap > 0, "the standing head starts clear of the wall");
    for (const s of inside) {
      const posture: IAutoMovieMotionHumanPosture = plan(s);
      assert.ok(gap(posture, s) >= margin - SHORTFALL &&
          vclose(posture.root, standing.root, 0) &&
          posture.yaw === standing.yaw &&
          posture.pitch === standing.pitch &&
          posture.roll === standing.roll, `the head keeps its margin with a fixed root at ${s} s`);
    }

    // 2. Hand back to the base at the end of the window.
    assert.ok([0, 0.25, 1.5, 1.75, 2].every(
        (s: number): boolean =>
          JSON.stringify(plan(s)) === JSON.stringify(unchanged(s)),
      ), "the end of the window and the seconds outside it show the base posture");

    // 3. Already clear.
    const clear: ReturnType<typeof act> = act(requireMotionValue(keep({ margin: standingGap / 2 })));
    assert.ok(JSON.stringify(clear(1)) === JSON.stringify(unchanged(1)), "a posture already clear is left as it is");

    // 4. Refusals.
    const arm: IAutoMovieMotionError = readMotionFinding(keep({ parts: ["leftLowerArm"] }));
    const hips: IAutoMovieMotionError = readMotionFinding(keep({ parts: ["hips"] }));
    const denied: ReturnType<typeof keep> = keep({ margin: 2 });
    const unreachable: IAutoMovieMotionError = readMotionFinding(denied);
    assert.equal(denied.value, null);
    assert.equal(unreachable.location?.filmTime, context.offset + phases.time("b"));
    assert.ok(arm?.kind === "parameter" &&
        arm.axis === "parts" &&
        hips?.kind === "parameter" &&
        hips.axis === "parts", "an arm and the hips are refused on parts");
    assert.ok(unreachable?.kind === "reach" && unreachable.axis === "parts", "a margin beyond the spine's reach is refused on parts during preparation");

    // 6. A skill range: a novice keeps more than an elite, the reading is
    // reported, and the same seed replays it.
    const range: IAutoMovieMotionHumanVariation.IRange = {
      key: "clearance.test",
      novice: 0.08,
      elite: 0.02,
      unit: "m",
      source: { type: "provisional", missing: "a test's own range" },
      scatter: [0.2, 0.05],
    };
    const at = (level: "novice" | "elite"): IAutoMovieMotionHumanPreparedPart =>
      requireMotionValue(AutoMovieMotionHumanClearance.keep(
        {
          ...context,
          skill: humanSkillResolve({ type: "level", level }, "unit"),
        },
        { phases, parts: ["head"], subjects, start: "b", end: "c", margin: range },
      ));
    const novice: number | undefined = at("novice").variations?.[0]?.value;
    const elite: number | undefined = at("elite").variations?.[0]?.value;
    assert.ok(novice !== undefined &&
        elite !== undefined &&
        novice > elite &&
        at("novice").variations?.[0]?.key === "clearance.test" &&
        at("novice").variations?.[0]?.value === novice, "a novice's drawn margin exceeds an elite's, reported and replayed");

    function sampled(
      minimum: number,
      spread: number,
      select: (value: number) => boolean,
    ): {
      context: IAutoMovieMotionHumanActionContext;
      range: IAutoMovieMotionHumanVariation.IRange;
      draw: number;
    } {
      const varied: IAutoMovieMotionHumanVariation.IRange = {
        ...range,
        novice: minimum,
        elite: minimum,
        scatter: [spread, spread],
        style: 0,
      };
      for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
        const trial: IAutoMovieMotionHumanActionContext = {
          ...motionActionContext(body, {}, { seed, posture: standing }),
          obstacles: context.obstacles,
        };
        const draw: number = AutoMovieMotionHumanVariation.quantity(trial, {
          range: varied,
        }).value;
        if (select(draw)) return { context: trial, range: varied, draw };
      }
      throw new Error("The fixture needs a seed with the requested margin draw");
    }
    function variedPosture(trial: ReturnType<typeof sampled>): IAutoMovieMotionHumanPosture {
      const part: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanClearance.keep(trial.context, {
        phases,
        parts: ["head"],
        subjects,
        start: "b",
        end: "c",
        margin: trial.range,
      }));
      return act(part, trial.context)(1);
    }
    const below = sampled(
      margin,
      0.35,
      (value: number): boolean => value < margin - 0.01,
    );
    assert.ok(gap(variedPosture(below), 1) >= margin - SHORTFALL, "downward scatter leaves the authored minimum in force");
    const above = sampled(margin, 0.15, (value: number): boolean =>
      value > margin + 0.002 && value < margin + 0.025,
    );
    assert.ok(gap(variedPosture(above), 1) >= above.draw - SHORTFALL, "reachable upward scatter opens the gap beyond its fixed minimum");
    const excessive = sampled(margin, 100, (value: number): boolean => value > 2);
    assert.deepEqual(JSON.stringify(variedPosture(excessive)), JSON.stringify(plan(1)), "an unreachable extra margin returns the minimum-clearance posture");

    // 5. Sample order.
    const forward: string[] = inside.map((s: number): string =>
      JSON.stringify(plan(s)),
    );
    const backward: string[] = [...inside]
      .reverse()
      .map((s: number): string => JSON.stringify(plan(s)))
      .reverse();
    assert.ok(forward.every((text: string, i: number): boolean => text === backward[i]), "the act reads the same postures in either order");
  });
});

/**
 * Clearance queries read a part's own colliders against a subject's at a
 * second, signed and exact.
 *
 * On a trained m-average performer standing facing +Z with its arms hanging:
 *
 * 1. Two own parts read the same distance either way round (the right hand
 *    to the head and the head to the right hand), and it is positive.
 * 2. An obstacle prism beside the right hand, its near face a plane parallel
 *    to the body's side, moved 0.1 m farther away reads 0.1 m more.
 * 3. A prop sphere of 0.2 m radius centred on the right hand's joint reads a
 *    negative distance: the hand lies inside it.
 * 4. The distances are listed part by part, each part's subjects in order.
 * 5. A bone with no collider is refused with `parameter` on `parts`, and a
 *    prop with no shapes with `participant` on `subjects`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name the symmetry, the translation, the sign, the order and both refusals.
 * @evidence contracts/development/testing.md#behavioral-verification Queries the owner on the entry posture against own parts, a moved obstacle and a prop.
 * @evidence contracts/development/testing.md#independent-expectations A plane face moved along its normal moves the distance by the same amount, and a point inside a sphere is inside by construction.
 */
describe("clearance query", () => {
  test("Clearance queries read a part's own colliders against a subject's at a second, signed and exact", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const hand: IAutoMovieVector3 = body.poseResolution
      .prepareBones(["rightHand"])
      .map(motionActionContext(body, {}).entry.pose)[AutoMovieEngineBoneIndex.rightHand]!.worldPosition;
    const props: IAutoMovieMotionHumanProp[] = [
      {
        subject: "ball",
        frame: { position: hand, rotation: AutoMovieEngineQuaternion.identity() },
        points: {},
        shapes: [
          {
            id: "ball",
            material: "rubber",
            kind: "sphere",
            radius: 0.2,
            transform: {
              position: { x: 0, y: 0, z: 0 },
              rotation: AutoMovieEngineQuaternion.identity(),
            },
          },
        ],
      },
      {
        subject: "ghost",
        frame: { position: hand, rotation: AutoMovieEngineQuaternion.identity() },
        points: {},
      },
    ];
    const base: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      { props },
    );
    const posture: IAutoMovieMotionHumanPosture = base.entry.posture;
    function wall(near: number): IAutoMovieMotionHumanActionContext {
      // The performer's right is -X; the wall's near face is the plane x = near.
      const obstacle: IAutoMovieMotionHumanObstacle = {
        subject: "wall",
        footprint: [
          { x: near, y: 0, z: -0.5 },
          { x: near - 0.2, y: 0, z: -0.5 },
          { x: near - 0.2, y: 0, z: 0.5 },
          { x: near, y: 0, z: 0.5 },
        ],
        bottom: 0,
        top: 2.2,
      };
      return { ...base, obstacles: () => [obstacle] };
    }
    function one(
      context: IAutoMovieMotionHumanActionContext,
      part: AutoMovieHumanoidBone,
      subject: IAutoMovieMotionHumanClearance.ISubject,
    ): number {
      return requireMotionValue(AutoMovieMotionHumanClearance.prepareQuery(context, {
        parts: [part],
        subjects: [subject],
      })(posture, 0))[0]!.distance;
    }

    const there: number = one(base, "rightHand", {
      type: "own",
      bones: ["head"],
    });
    const back: number = one(base, "head", { type: "own", bones: ["rightHand"] });
    assert.ok(there > 0 && nclose(there, back), "two own parts read one positive distance either way round");
    const near: number = one(wall(hand.x - 0.15), "rightHand", {
      type: "obstacles",
    });
    const far: number = one(wall(hand.x - 0.25), "rightHand", {
      type: "obstacles",
    });
    assert.ok(near > 0 && nclose(far - near, 0.1), "a wall moved 0.1 m away reads 0.1 m more");
    assert.ok(one(base, "rightHand", { type: "entity", entity: "ball" }) < 0, "a sphere about the hand's joint holds the hand inside");
    const listed: readonly IAutoMovieMotionHumanClearance.IDistance[] =
      requireMotionValue(AutoMovieMotionHumanClearance.prepareQuery(base, {
        parts: ["rightHand", "leftHand"],
        subjects: [
          { type: "own", bones: ["head"] },
          { type: "entity", entity: "ball" },
        ],
      })(posture, 0));
    assert.ok(listed.length === 4 &&
        listed[0]!.part === "rightHand" &&
        listed[0]!.subject.type === "own" &&
        listed[1]!.subject.type === "entity" &&
        listed[2]!.part === "leftHand" &&
        listed[3]!.subject.type === "entity", "distances run part by part, subjects in order");

    const bare: AutoMovieHumanoidBone | undefined = body.skeleton.bones
      .map((bone: typeof body.skeleton.bones[number]): AutoMovieHumanoidBone => bone.bone)
      .find(
        (bone: AutoMovieHumanoidBone): boolean =>
          !body.colliders.bones.includes(bone),
      );
    assert.ok(bare !== undefined);
    let bindings: number = 0;
    const measure: ReturnType<typeof AutoMovieMotionHumanClearance.prepareQuery> =
      AutoMovieMotionHumanClearance.prepareQuery({
        ...base,
        offset: 2,
        prop: (id: string): ReturnType<typeof base.prop> => {
          ++bindings;
          return base.prop(id);
        },
      }, {
        parts: ["rightHand", bare, "leftHand"],
        subjects: [
          { type: "own", bones: ["head"] },
          { type: "entity", entity: "ghost" },
          { type: "entity", entity: "ball" },
        ],
      });
    assert.equal(bindings, 0);
    for (const t of [0.25, 0.5, 0.25]) {
      const partial: ReturnType<typeof measure> = measure(posture, t);
      assert.ok(!partial.success && partial.value !== null);
      assert.deepEqual(partial.errors.map(({ kind, axis, value }: IAutoMovieMotionError): unknown[] => [kind, axis, value]), [
        ["participant", "subjects", "ghost"],
        ["parameter", "parts", bare],
      ]);
      assert.ok(partial.errors.every((error: IAutoMovieMotionError): boolean => error.location?.filmTime === 2 + t));
      assert.deepEqual(partial.value.map(({ part, subject }: IAutoMovieMotionHumanClearance.IDistance): string[] => [part, subject.type]),
        listed.map(({ part, subject }: IAutoMovieMotionHumanClearance.IDistance): string[] => [part, subject.type]));
      assert.ok(partial.value.every(({ distance }: IAutoMovieMotionHumanClearance.IDistance, i: number): boolean => nclose(distance, listed[i]!.distance)));
    }
    assert.equal(bindings, 4, "only failed bindings are retried");
    const ball: IAutoMovieMotionHumanPropReader = base.prop("ball");
    const live: typeof measure = AutoMovieMotionHumanClearance.prepareQuery({
      ...base,
      offset: 2,
      prop: (): IAutoMovieMotionHumanPropReader => ({
        ...ball,
        snapshot: (film: number): IAutoMovieMotionHumanPropReader.ISnapshot => ({
          frame: ball.frame(film),
          posed: {
            affordances: [],
            ...(film === 2.5 ? {} : { shapes: ball.prop.shapes! }),
          },
        }),
      }),
    }, { parts: ["rightHand"], subjects: [{ type: "entity", entity: "ball" }] });
    const absent: ReturnType<typeof measure> = live(posture, 0.5);
    assert.ok(!absent.success && absent.value === null);
    assert.equal(absent.errors[0]?.location?.filmTime, 2.5);
    assert.equal(absent.errors[0]?.value, "ball");
    assert.ok(nclose(requireMotionValue(live(posture, 0.25))[0]!.distance, listed[1]!.distance));
    assert.deepEqual(live(posture, 0.5), absent);
    const missing: ReturnType<typeof measure> = AutoMovieMotionHumanClearance.prepareQuery(base, {
      parts: [bare],
      subjects: [{ type: "own", bones: ["head"] }],
    })(posture, 0);
    assert.ok(!missing.success && missing.value === null);
    assert.equal(missing.errors[0]?.axis, "parts");
  });
});

/**
 * Walk carriage and kept clearances are prepared before display.
 *
 * Scenarios:
 *
 * 1. A straight walk with a 24 degree carriage limit keeps both hands clear
 *    of the thighs at each sampled second. A negative cap refuses on the key.
 * 2. A stationary head clearance reads the wall during preparation. Repeated
 *    and reversed reads within the window, including at 1 s, preserve the
 *    fitted head aim within 0.5 degrees and make zero further wall reads.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the angle cap, clearance, refusal and sampling order.
 * @evidence contracts/development/testing.md#behavioral-verification Reads a walk and a kept joint track through the public evaluator and clearance query on a stored body.
 * @evidence contracts/development/testing.md#independent-expectations The hand gap is a signed distance, the wall reader counts accesses, and the stationary fit gives the same aim at each second.
 */
describe("walk arm swing clearance", () => {
  test("Walk carriage and kept clearances are prepared before display", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const walk = motionActionContext(body, { to: { x: 0, y: 0, z: 1.5 } });
    function overrideCap(value: number): ReturnType<typeof AutoMovieMotionHumanDefaults.override> {
      return AutoMovieMotionHumanDefaults.override(walk, {
        overrides: [
          { key: "clearance.armSwing", value, citation: "walk fixture" },
        ],
      });
    }
    function prepareWalk(value: number): ReturnType<typeof AutoMovieMotionHumanGait.walk> {
      const override: IAutoMovieMotionHumanPreparedPart = requireMotionValue(overrideCap(value));
      return AutoMovieMotionHumanGait.walk({
        ...AutoMovieMotionHumanAuthoring.over(walk, [override]),
        params: walk.params,
      });
    }
    const cap: number = 24;
    const walked: IAutoMovieMotionHumanPrepared = requireMotionValue(prepareWalk(cap));
    assert.ok(walked.defaults.some(
        ({ key, value, overridden }): boolean =>
          key === "clearance.armSwing" && value === cap && overridden,
      ), "the walk reports the authored cap it used");
    const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, walked);
    const gaps: ReturnType<typeof AutoMovieMotionHumanClearance.prepareQuery> =
      AutoMovieMotionHumanClearance.prepareQuery(walk, {
        parts: ["leftHand", "rightHand"],
        subjects: [{ type: "own", bones: ["leftUpperLeg", "rightUpperLeg"] }],
      });
    const frames: number = Math.ceil(30 * walked.end);
    const seconds: number[] = Array.from(
      { length: frames + 1 },
      (_, index): number => Math.min(index / 30, walked.end),
    );
    for (const t of seconds) {
      const hands: readonly IAutoMovieMotionHumanClearance.IDistance[] = requireMotionValue(gaps(read(t, [], undefined, walk.entry.posture), t));
      assert.ok(hands.length === 2 &&
          hands.every(
            ({ distance }): boolean =>
              distance >= -AutoMovieEngineFilmTolerance.REFINEMENT,
          ), `both hands clear the thighs at ${t} s`);
    }
    const failure: IAutoMovieMotionError = readMotionFinding(overrideCap(-1));
    assert.ok(failure.kind === "parameter" && failure.path === "clearance.armSwing", "a negative cap is refused when authoring the override");

    const standing: IAutoMovieMotionHumanPosture = walk.entry.posture;
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const bones = body.poseResolution.prepareBones(["head"]);
    const head = (posture: IAutoMovieMotionHumanPosture) =>
      bones.map(display(posture))[AutoMovieEngineBoneIndex.head]!;
    const near: number = head(standing).worldPosition.z + 0.15;
    let wallReads: number = 0;
    const wall: IAutoMovieMotionHumanObstacle = {
      subject: "wall",
      footprint: [
        { x: -1, y: 0, z: near },
        { x: 1, y: 0, z: near },
        { x: 1, y: 0, z: near + 0.2 },
        { x: -1, y: 0, z: near + 0.2 },
      ],
      bottom: 0,
      top: 3,
      motion: (): IAutoMovieMotionHumanObstacle.IMotionResult => {
        ++wallReads;
        return { position: { x: 0, y: 0, z: 0 }, yaw: 0 };
      },
    };
    const context: IAutoMovieMotionHumanActionContext = {
      ...walk,
      obstacles: () => [wall],
    };
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "hold"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "hold", length: 1.25, fixed: true }],
    }));
    const query: Pick<IAutoMovieMotionHumanClearance.IQuery, "parts" | "subjects"> = {
      parts: ["head"],
      subjects: [{ type: "obstacles" }],
    };
    const gap = AutoMovieMotionHumanClearance.prepareQuery(context, query);
    const margin: number = requireMotionValue(gap(standing, 0))[0]!.distance + 0.03;
    const before: number = wallReads;
    const keep: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanClearance.keep(context, {
      ...query,
      phases,
      start: "start",
      end: "end",
      margin,
    }));
    assert.ok(keep.tracks.length > 0 && keep.tracks.every(({ type }) => type === "joint"), "keep writes only prepared joint tracks");
    const held: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [keep],
      }));
    const readHeld: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, held);
    const prepared: number = wallReads;
    const sample = (t: number): IAutoMovieMotionHumanPosture =>
      readHeld(t, [], undefined, standing);
    const fitted: IAutoMovieQuaternion = head(sample(0)).worldRotation;
    for (const t of [0, 0.25, 0.5, 0.75, 1, 0.75, 0.5, 0.25, 0])
      assert.ok((AutoMovieEngineQuaternion.angle(head(sample(t)).worldRotation, fitted) *
          180) / Math.PI <=
          AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE, `the same stationary head aim at ${t} s`);
    assert.ok(prepared > before && wallReads === prepared, "wall reads occur only in preparation");
    assert.ok(requireMotionValue(gap(sample(1), 1))[0]!.distance >=
        margin - AutoMovieEngineFilmTolerance.REFINEMENT, "the sampled head keeps the fitted gap");
  });
});
