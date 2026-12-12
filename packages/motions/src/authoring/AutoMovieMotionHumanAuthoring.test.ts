import type { IAutoMovieMotionHumanPhases } from "@automovie/interface";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanForceSustainedInput,
  IAutoMovieMotionHumanLimits,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedWeapon,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanStrikingRecord,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanPhases,
  AutoMovieMotionHumanPose,
} from "../index";
import { toHumanMotionError } from "../internal/human-refusal-diagnostics/toHumanMotionError";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { preparedCurve } from "../internal/test/motions/preparedCurve";
import { preparedMotion } from "../internal/test/motions/preparedMotion";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";

/**
 * A prepared pose addition opens and closes smoothly over a held base.
 *
 * Scenarios:
 *
 * 1. The neck holds 20 degrees before and after the window and 30 on its
 *    plateau. Its two quarter-second ramps are monotonic and approach each
 *    corner at zero rate.
 * 2. A zero-weight addition preserves every sampled base angle. Reading the
 *    same motion at shuffled and repeated times preserves each result.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name monotonicity, exact ends, identity, continuity, stage order and determinism.
 * @evidence contracts/development/testing.md#behavioral-verification Composes acts from probe parts and samples their plans' postures over the action.
 * @evidence contracts/development/testing.md#independent-expectations The exact values are the probes' own numbers at weights 0 and 1; continuity follows from the minimum-jerk ramp's zero rate at both ends; orders are compared against one another.
 */
describe("act influence", () => {
  test("A prepared pose addition opens and closes smoothly over a held base", async () => {
    const body: Awaited<ReturnType<typeof humanFixtureBody>> = await humanFixtureBody("m-average");
    const context: ReturnType<typeof motionActionContext<Record<never, never>>> = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "wait" | "move" | "rest"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "wait", length: 0.5, fixed: true },
        { name: "move", length: 1, fixed: true },
        { name: "rest", length: 0.5, fixed: true },
      ],
    }));
    const base = preparedMotion.part({
      tracks: [
        {
          type: "joint",
          bone: "neck",
          start: 0,
          end: 2,
          blend: "replace",
          angles: preparedCurve.held(20, 0, 0),
        },
      ],
    });
    function neck(peak: number) {
      const added: IAutoMovieMotionHumanPreparedPart = requireMotionValue(AutoMovieMotionHumanPose.add(context, {
        phases,
        start: "move",
        end: "rest",
        rise: 0.25,
        fall: 0.25,
        peak,
        angles: { neck: [10, 0, 0] },
      }));
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts: [added],
      }));
      const read = AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      return (time: number) => read(time, []).joints.neck![0];
    }
    const moving = neck(1);
    const quiet = neck(0);
    let previous = moving(0);
    for (let i = 0; i < 960; ++i) {
      const time = i / 480;
      const value = moving(time);
      assert.ok(nclose(quiet(time), 20, 1e-9), "zero influence preserves the base");
      if (time <= 0.5 || time >= 1.5)
        assert.ok(nclose(value, 20, 1e-9), "outside the window the base holds");
      else if (time >= 0.75 && time <= 1.25)
        assert.ok(nclose(value, 30, 1e-9), "the full addition holds on the plateau");
      else
        assert.ok(time < 0.75 ? value >= previous - 1e-9 : value <= previous + 1e-9, "each ramp is monotonic");
      previous = value;
    }
    const h = 2.5e-6;
    for (const time of [0.5, 0.75, 1.25, 1.5])
      for (const side of [-1, 1])
        assert.ok(Math.abs(moving(time + side * h) - moving(time)) / h < 0.04, "the neck reaches each corner at zero rate");
    const times = [0.57, 0.83, 1.32, 0.5, 1.5];
    const forward = times.map(moving);
    for (const index of [2, 0, 4, 3, 1, 0, 2])
      assert.deepEqual(moving(times[index]!), forward[index], "sampling order preserves the angle");
  });
});

/**
 * Preparing an act assembles its public records and refuses contradictory parts.
 *
 * Scenarios:
 *
 * 1. A two-second act retains phase and authored events, the decisive event,
 *    physical window, claims, defaults, attachments, launch, forces, contacts,
 *    joint limits and end base. Cues are ordered by time, entity and name.
 * 2. Conflicting modifiers, claims, tools, joint limits, force windows,
 *    subjects, bases, flights, inputs and a missing decisive event identify
 *    the offending field.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name each reported field, the law wrapper and each refusal axis.
 * @evidence contracts/development/testing.md#behavioral-verification Composes acts of in-memory parts and reads the plans' records and the refusals' fields.
 * @evidence contracts/development/testing.md#independent-expectations The expected records are the parts' own inputs in list order with their tags removed; the refusal axes are the parts' positions.
 */
describe("act report", () => {
  /*
   * The right elbow's flexion narrowed to a range over a window.
   */
  function elbow(
    minimum: number,
    maximum: number,
    start: number,
    end: number,
  ): IAutoMovieMotionHumanAuthoring.ILimit {
    const free: IAutoMovieMotionHumanLimits.IRange = {
      minimum: -180,
      maximum: 180,
    };
    return {
      joints: {
        rightLowerArm: {
          flexion: { minimum, maximum },
          abduction: free,
          twist: free,
        },
      },
      start,
      end,
    };
  }

  /*
   * The left foot planted on the ground over the middle of the act, shares of
   * its duration.
   */
  const PLANT: IAutoMovieMotionHumanPreparedContact = {
    part: "leftFoot",
    kind: "plant",
    start: 0.25,
    end: 0.75,
    support: { kind: "ground" },
  };

  /*
   * A 120 N forward pull on the partner's right wrist from 0.4 to 1.4 s of the
   * act.
   */
  const PULL: IAutoMovieMotionHumanForceSustainedInput = {
    kind: "sustained",
    subject: "uke",
    at: "wristRight",
    start: 0.4,
    end: 1.4,
    force: { x: 0, y: 0, z: 120 },
  };

  /*
   * The performer's right hand on an entity's site over a window.
   */
  function claim(
    entity: string,
    site: string,
    start: number,
    end: number,
  ): IAutoMovieMotionHumanPreparedPart["claims"][number] {
    return {
      entity,
      site,
      role: "grip",
      holder: { entity: "a", effector: "rightHand" },
      start,
      end,
    };
  }

  test("Preparing an act assembles its public records and refuses contradictory parts", async () => {
    const body: Awaited<ReturnType<typeof humanFixtureBody>> = await humanFixtureBody("m-average");
    const context: ReturnType<typeof motionActionContext<Record<never, never>>> = motionActionContext(body, {});
    const base = preparedMotion.part();
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "reach" | "taken"> =
      requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "reach", length: 1.2, fixed: true, event: false },
          { name: "taken", length: 0.8, fixed: true },
        ],
      }));
    const giver: IAutoMovieMotionHumanPreparedPart = preparedMotion.part({
      events: [{ name: "closed", time: 1.4 }],
      claims: [claim("cup", "handle", 0.5, 2)],
      defaults: [
        {
          key: "grip.closure",
          value: 0.2,
          unit: "s",
          source: {
            type: "provisional",
            missing: "closure time across grasp widths",
          },
          overridden: false,
        },
      ],
      holds: [{ side: "right", prop: "cup", start: 0.6 }],
      wields: { prop: "cup", side: "right", tip: "rim" },
      forces: [PULL],
    });
    const sitter: IAutoMovieMotionHumanPreparedPart = preparedMotion.part({
      claims: [claim("chair", "seat", 0, 2)],
      defaults: [
        {
          key: "contact.point",
          value: 0.01,
          unit: "m",
          source: { type: "cited", citation: "a study, table 1" },
          overridden: true,
        },
      ],
      wears: [{ prop: "hat", bone: "head", start: 0 }],
      launches: [
        {
          prop: "ball",
          time: 1.5,
          point: { x: 0, y: 1, z: 0 },
          velocity: { x: 0, y: 2, z: 1 },
        },
      ],
      cues: [
        { entity: "horse", name: "legAid", time: 1.2 },
        { entity: "dog", name: "halt", time: 1.2 },
        { entity: "horse", name: "halt", time: 0.4 },
      ],
      flights: 1,
      limits: [elbow(0, 140, 0.5, 1.5)],
      ends: { kind: "lying" },
      contacts: [PLANT],
    });
    const act: IAutoMovieMotionHumanAuthoring.IPrepare = {
      phases,
      base,
      parts: [giver, sitter],
      decisive: "taken",
      physicalWindow: { start: 1.2, end: 1.6 },
    };
    const plan: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, act));
    assert.deepEqual({
        events: plan.events,
        contact: plan.decisive,
        physicalWindow: plan.physicalWindow,
        claims: plan.claims,
        defaults: plan.defaults,
        holds: plan.holds,
        wears: plan.wears,
        wields: plan.wields,
        cues: plan.cues,
        launches: plan.launches,
        flights: plan.flights,
        limits: plan.limits,
        forces: plan.forces,
        base: plan.ends,
        contacts: plan.contacts,
      }, {
        events: [
          { name: "taken", time: 1.2 },
          { name: "closed", time: 1.4 },
        ],
        contact: "taken",
        physicalWindow: { start: 1.2, end: 1.6 },
        claims: [claim("cup", "handle", 0.5, 2), claim("chair", "seat", 0, 2)],
        defaults: [
          {
            key: "grip.closure",
            value: 0.2,
            unit: "s",
            source: {
              type: "provisional",
              missing: "closure time across grasp widths",
            },
            overridden: false,
          },
          {
            key: "contact.point",
            value: 0.01,
            unit: "m",
            source: { type: "cited", citation: "a study, table 1" },
            overridden: true,
          },
        ],
        holds: [{ side: "right", prop: "cup", start: 0.6 }],
        wears: [{ prop: "hat", bone: "head", start: 0 }],
        wields: { prop: "cup", side: "right", tip: "rim" },
        cues: [
          { entity: "horse", name: "halt", time: 0.4 },
          { entity: "dog", name: "halt", time: 1.2 },
          { entity: "horse", name: "legAid", time: 1.2 },
        ],
        launches: [
          {
            prop: "ball",
            time: 1.5,
            point: { x: 0, y: 1, z: 0 },
            velocity: { x: 0, y: 2, z: 1 },
          },
        ],
        flights: 1,
        limits: [elbow(0, 140, 0.5, 1.5)],
        forces: [PULL],
        base: { kind: "lying" },
        contacts: [PLANT],
      }, "the parts' records reach the plan in list order, untagged");

    const refused = (
      title: string,
      parts: IAutoMovieMotionHumanPreparedPart[],
      kind: IAutoMovieMotionError.Kind,
      axis: string,
      decisive?: string,
    ): void => {
      const result: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts,
        ...(decisive === undefined ? {} : { decisive }),
      });
      assert.equal(result.success, false, title);
      const found = result.errors[0];
      assert.ok(found !== undefined &&
          found.kind === kind &&
          found.axis === axis &&
          !found.fix.includes(". "), title);
    };
    refused(
      "a repeated modifier name",
      [
        preparedMotion.part({ modifiers: ["nod"] }),
        preparedMotion.part({ modifiers: ["nod"] }),
      ],
      "parameter",
      "parts[1].modifiers[0].name",
    );
    refused(
      "two parts on one slot at once",
      [
        preparedMotion.part({ claims: [claim("cup", "handle", 0, 1)] }),
        preparedMotion.part({ claims: [claim("cup", "handle", 0.5, 1.5)] }),
      ],
      "affordance",
      "parts[1].claims[0]",
    );
    refused(
      "two tools",
      [
        preparedMotion.part({
          wields: { prop: "spoon", side: "right", tip: "tip" },
        }),
        preparedMotion.part({
          wields: { prop: "fork", side: "left", tip: "tip" },
        }),
      ],
      "parameter",
      "parts[1].wields",
    );
    refused(
      "two windows narrowing one joint to no shared angle",
      [
        preparedMotion.part({ limits: [elbow(0, 40, 0, 1)] }),
        preparedMotion.part({ limits: [elbow(90, 140, 0.5, 2)] }),
      ],
      "parameter",
      "limits[1].joints.rightLowerArm.flexion",
    );
    refused(
      "a force past the action's end",
      [preparedMotion.part({ forces: [{ ...PULL, end: 2.5 }] })],
      "parameter",
      "parts[0].forces[0]",
    );
    refused(
      "a force on the performer exerting it",
      [preparedMotion.part({ forces: [{ ...PULL, subject: "a" }] })],
      "parameter",
      "parts[0].forces[0].subject",
    );
    refused(
      "two parts ending the act on different bases",
      [
        preparedMotion.part({ ends: { kind: "lying" } }),
        preparedMotion.part({ ends: { kind: "standing" } }),
      ],
      "parameter",
      "parts[1].ends",
    );
    refused(
      "two flights",
      [preparedMotion.part({ flights: 1 }), preparedMotion.part({ flights: 1 })],
      "affordance",
      "flight",
    );
    refused(
      "a decisive instant the act lacks",
      [preparedMotion.part({})],
      "parameter",
      "decisive",
      "release",
    );
    const input = {
      name: "cup",
      target: { type: "site" as const, entity: "cup", site: "handle" },
    };
    refused(
      "one input name reading different instants",
      [
        preparedMotion.part({ inputs: [input] }),
        preparedMotion.part({ inputs: [{ ...input, delay: 0.1 }] }),
      ],
      "parameter",
      "parts[1].inputs[0].name",
    );
  });
});

test("Authored part outcomes retain diagnostics and the supported display", async () => {
  const body: Awaited<ReturnType<typeof humanFixtureBody>> = await humanFixtureBody("m-average");
  const context: ReturnType<typeof motionActionContext<Record<never, never>>> = motionActionContext(body, {});
  const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "support" | "unplayedPhase"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "support", length: 1, fixed: true },
      { name: "unplayedPhase", length: 1, fixed: true },
    ],
  }));
  const base: ReturnType<typeof preparedMotion.part> = preparedMotion.part({ events: [{ name: "supported", time: 0 }] });
  const prefix: ReturnType<typeof preparedMotion.part> = preparedMotion.part({ events: [{ name: "placed", time: 0.5 }] });
  const later: ReturnType<typeof preparedMotion.part> = preparedMotion.part({ events: [{ name: "unplayedPart", time: 1 }] });
  function missing(
    axis: string,
    filmTime: number,
    severity?: IAutoMovieMotionError["severity"],
  ): IAutoMovieMotionError {
    return toHumanMotionError({
      kind: "parameter",
      axis,
      value: "fixture",
      reason: "the authored parameter is absent",
      fix: "name the parameter",
    }, filmTime, undefined, severity);
  }
  const warning: ReturnType<typeof missing> = missing("posture", 0.5, "warning");
  const first: ReturnType<typeof missing> = missing("first.reach", 0.75);
  const second: ReturnType<typeof missing> = missing("second.reach", 1.25);

  const admitted: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases, base: { success: true, value: base, warnings: [warning] }, parts: [prefix],
  });
  assert.equal(admitted.success, true);
  assert.equal(admitted.warnings?.[0], warning);

  const failed: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base,
    parts: [
      { success: false, value: prefix, errors: [first], warnings: [warning] },
      later,
      { success: false, value: null, errors: [second] },
    ],
  });
  assert.equal(failed.success, false);
  assert.deepEqual(failed.errors, [first, second]);
  assert.equal(failed.warnings?.[0], warning);
  assert.deepEqual(failed.value?.events.map(({ name }) => name), ["supported", "placed"]);

  const unavailable: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases, base: { success: false, value: null, errors: [first] }, parts: [later],
  });
  assert.equal(unavailable.success, false);
  assert.equal(unavailable.value, null);
  assert.equal(unavailable.errors[0], first);

  const conflicting: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: preparedMotion.part({ modifiers: ["nod"] }),
    parts: [
      prefix,
      preparedMotion.part({ modifiers: ["nod"] }),
      preparedMotion.part({ forces: [{
        kind: "sustained",
        subject: "partner",
        at: "wristRight",
        start: 2,
        end: 3,
        force: { x: 0, y: 0, z: 1 },
      }] }),
    ],
  });
  assert.equal(conflicting.success, false);
  assert.deepEqual(conflicting.errors.map(({ axis }) => axis), [
    "parts[1].modifiers[0].name", "parts[2].forces[0]",
  ]);
  assert.deepEqual(conflicting.value?.events.map(({ name }) => name), ["placed"]);
});

/**
 * Prepared parts compose in order within each evaluation stage.
 *
 * Scenarios:
 *
 * 1. A half-weight replacement blends the base neck angle from 20 to 25
 *    degrees. A later addition of ten yields 35. Reversing replacement
 *    and addition changes the result. Distinct joint tracks commute.
 * 2. A partial-duration driven leg splits its plant. A grip moving with its
 *    arm and a seat contact remain whole. The input contacts remain intact.
 * 3. Phase events and distinct base events retain their order and seconds.
 *    A base event may be decisive, and an explicit arm yield is preserved.
 *
 * @evidence contracts/development/common.md#meaningful-documentation The scenarios name stage order, weighting, list order, commutation, channel masking, preparation and the channel claims.
 * @evidence contracts/development/testing.md#behavioral-verification Composes acts from probe primitives and modifiers and reads their plans' postures, preparation calls and channels.
 * @evidence contracts/development/testing.md#independent-expectations Each expected angle is the probes' arithmetic combined by the influence weights by hand: 1 on a plateau, the peak where it is lower, 0 outside the window.
 */
describe("act stack", () => {
  test("Prepared parts compose in order within each evaluation stage", async () => {
    const body: Awaited<ReturnType<typeof humanFixtureBody>> = await humanFixtureBody("m-average");
    const context: ReturnType<typeof motionActionContext<Record<never, never>>> = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "act"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "act", length: 2, fixed: true }],
    }));
    function joint(bone: AutoMovieHumanoidBone, angle: number, blend: "replace" | "add", weight = 1) {
      return preparedMotion.part({
        tracks: [
          {
            type: "joint",
            bone,
            blend,
            start: 0,
            end: 2,
            angles: preparedCurve.held(angle, 0, 0),
            weight: preparedCurve.held(weight),
          },
        ],
      });
    }
    const base = joint("neck", 20, "replace");
    const replace = joint("neck", 30, "replace", 0.5);
    const add = joint("neck", 10, "add");
    const elbow = joint("leftLowerArm", 15, "replace");
    function sample(parts: IAutoMovieMotionHumanPreparedPart[]) {
      const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base,
        parts,
      }));
      return AutoMovieMotionHumanEvaluator.prepareRead(body, motion)(1, []);
    }
    const neck = (parts: IAutoMovieMotionHumanPreparedPart[]) => sample(
      parts,
    ).joints.neck![0];
    assert.ok(nclose(neck([replace, add]), 35, 1e-9) && nclose(neck([add, replace]), 30, 1e-9), "same-joint tracks retain their list order");
    const left = sample([replace, elbow]);
    const right = sample([elbow, replace]);
    assert.ok(nclose(left.joints.neck![0], 25) && nclose(right.joints.neck![0], 25) &&
        nclose(left.joints.leftLowerArm![0], 15) && nclose(right.joints.leftLowerArm![0], 15), "disjoint joint layers commute");
    const plant: IAutoMovieMotionHumanPreparedContact = {
      part: "leftFoot",
      kind: "plant",
      start: 0,
      end: 1,
      support: { kind: "ground" },
    };
    const seat: IAutoMovieMotionHumanPreparedContact = {
      part: "seat",
      kind: "seat",
      start: 0,
      end: 1,
      support: { kind: "ground" },
    };
    const grip: IAutoMovieMotionHumanPreparedContact = {
      part: "leftHand",
      kind: "grip",
      start: 0,
      end: 1,
      support: { kind: "prop", subject: "cup" },
    };
    const contacts = [plant, seat, grip];
    const travelling = preparedMotion.part({
      contacts,
      events: [
        { name: "act", time: 0 },
        { name: "leftHeelStrike1", time: 1 },
      ],
    });
    const snapshot = JSON.stringify(travelling);
    const driven = preparedMotion.part({
      tracks: [
        {
          type: "posture",
          name: "lift",
          slot: 0,
          over: true,
          start: 0.5,
          end: 1,
          channels: ["leftLeg", "leftArm"],
          driven: ["leftLeg", "leftArm"],
          read: () => context.entry.posture,
        },
      ],
    });
    const composed: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: travelling,
      parts: [driven],
      yields: ["leftArm"],
      decisive: "leftHeelStrike1",
    }));
    assert.deepEqual(composed.contacts, [{ ...plant, end: 0.25 }, { ...plant, start: 0.5 }, seat, grip], "the planted foot is released only while driven");
    assert.deepEqual(JSON.stringify(travelling), snapshot, "preparation preserves the base");
    assert.deepEqual(composed.events, [
        { name: "act", time: 0 },
        { name: "leftHeelStrike1", time: 1 },
      ], "the phase event and base heel strike occur once each");
    assert.deepEqual(composed.decisive, "leftHeelStrike1", "the base event is decisive");
    assert.deepEqual(composed.yields, [
      "leftArm",
    ], "the explicit yield is retained");
    assert.ok(requireMotionValue(AutoMovieMotionHumanAuthoring.prepareResult(context, { phases, base, parts: [] })).yields === undefined, "a motion without a yield leaves it absent");
  });
});

/**
 * Preparing an act assembles its bone-local weapon capsules and strike record.
 *
 * Scenarios:
 *
 * 1. An unrecorded capsule and a recorded fist preserve their relative order,
 *    carrier, authored capsule, time window, speed bound and declared ride.
 *    The one recorded fist publishes the authored strike.
 * 2. An unknown modifier is refused on `parts[1].weapons[0].rides`. Two
 *    distinct recorded weapons are refused as `affordance` on `weapons`.
 *    Repeated weapon identifiers are refused on the later weapon's `id`.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names the capsule's bone-local geometry, the strike record and each refusal.
 * @evidence contracts/development/testing.md#behavioral-verification Composes prepared parts through the public authoring entry and reads its weapon records and refusals.
 * @evidence contracts/development/testing.md#independent-expectations Takes the expected capsule and record values from the authored probes and the refusal axes from the probes' list positions.
 */
describe("act weapon", () => {
  function refusal(result: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult>): IAutoMovieMotionError {
    assert.ok(result.value !== null);
    assert.deepEqual(result.value.weapons, []);
    return readMotionFinding(result);
  }

  test("Preparing an act assembles its bone-local weapon capsules and strike record", async () => {
    const body: Awaited<ReturnType<typeof humanFixtureBody>> = await humanFixtureBody("m-average");
    const context: ReturnType<typeof motionActionContext<Record<never, never>>> = motionActionContext(body, {});
    const phases: IAutoMovieMotionHumanPhases<"start" | "end" | "act"> = requireMotionValue(AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "act", length: 2, fixed: true, event: false }],
    }));
    const origin: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    const record: IAutoMovieMotionHumanStrikingRecord.IRecord = {
      limb: "rightHand",
      offset: origin,
      planned: { x: 0.4, y: 1.5, z: 0.8 },
      reached: { x: 0.4, y: 1.5, z: 0.8 },
      status: "reached",
      stop: (): number | undefined => undefined,
    };
    const fist: IAutoMovieMotionHumanPreparedWeapon = {
      id: "fist",
      bone: "rightHand",
      tip: { x: 0, y: 0.08, z: 0 },
      tail: origin,
      radius: 0.05,
      start: 0.5,
      end: 1.5,
      speed: 2,
      rides: ["ride"],
      record: (): IAutoMovieMotionHumanStrikingRecord.IRecord => record,
    };
    const kick: IAutoMovieMotionHumanPreparedWeapon = {
      id: "kick",
      bone: "leftFoot",
      tip: { x: 0, y: 0, z: 0.12 },
      tail: origin,
      radius: 0.06,
      start: 0.75,
      end: 1.25,
      speed: 3,
    };
    function act(
      ...weapons: IAutoMovieMotionHumanPreparedWeapon[]
    ): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: AutoMovieMotionHumanBase.entered(context, { phases }),
        parts: [
          preparedMotion.part({ modifiers: ["ride"] }),
          preparedMotion.part({ weapons }),
        ],
      });
    }

    const motion: IAutoMovieMotionHumanPrepared = requireMotionValue(act(kick, fist));
    assert.deepEqual(motion.weapons.map(({ id }): string => id), ["kick", "fist"], "the weapons are published in authored order");
    const carried: IAutoMovieMotionHumanPreparedWeapon = motion.weapons[1]!;
    assert.ok(carried.bone === "rightHand" &&
        vclose(carried.tip, { x: 0, y: 0.08, z: 0 }, 1e-12) &&
        vclose(carried.tail, origin, 1e-12) &&
        nclose(carried.radius, 0.05, 1e-12) &&
        nclose(carried.start, 0.5, 1e-12) &&
        nclose(carried.end, 1.5, 1e-12) &&
        nclose(carried.speed, 2, 1e-12) &&
        carried.rides?.length === 1 &&
        carried.rides[0] === "ride", "the prepared fist retains its local capsule and sweep window");
    const strike = carried.record?.();
    assert.ok(motion.weapons[0]?.record === undefined &&
        strike?.limb === "rightHand" &&
        strike.status === "reached" &&
        vclose(strike.planned, { x: 0.4, y: 1.5, z: 0.8 }, 1e-12) &&
        strike.stop(2) === undefined, "only the fist publishes the authored strike record");

    const stray: IAutoMovieMotionError = refusal(act({ ...fist, rides: ["sway"] }));
    const doubled: IAutoMovieMotionError = refusal(act(fist, { ...fist, id: "other" }));
    const repeated: IAutoMovieMotionError = refusal(act(fist, { ...kick, id: "fist" }));
    assert.ok(stray?.kind === "parameter" &&
        stray.axis === "parts[1].weapons[0].rides" &&
        doubled?.kind === "affordance" &&
        doubled.axis === "weapons" &&
        repeated?.kind === "parameter" &&
        repeated.axis === "parts[1].weapons[1].id", "unknown rides, two records and repeated ids are refused");
  });
});
