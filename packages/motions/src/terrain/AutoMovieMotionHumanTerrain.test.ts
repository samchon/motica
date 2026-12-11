import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { nclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineAir,
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineGravity,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionEvent,
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionFrameTargetWorld,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanStep,
  IAutoMovieMotionHumanSupport,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanHand,
  AutoMovieMotionHumanHandFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPose,
  AutoMovieMotionHumanPosture,
  AutoMovieMotionHumanStep,
  AutoMovieMotionHumanTerrain,
} from "../index";
import { readMotionFinding } from "../internal/test/motions/readMotionFinding";
import { requireArchetypeFixture } from "../internal/test/requireArchetypeFixture";
import { terrainTraverseFixture } from "../internal/test/motions/authoring/terrainTraverseFixture";
import { humanFixtureBody } from "../internal/test/motions/humanFixtureBody";
import { requireMotionValue } from "../internal/test/motions/requireMotionValue";
import {
  motionActionContext,
} from "../internal/test/motions/motionActionContext";
import { AutoMovieArchetypeTable } from "@automovie/archetypes";

/**
 * Keep the level terrain template's medium request, gait clock and outcome.
 *
 * Scenarios:
 *
 * 1. Calm, headwind, water, snow, sand, mud and level ice all reach the
 *    same mark. A waypoint and a water current are part of the wet request.
 * 2. Each row places the unscaled foot schedule and its arrival. Both final
 *    plants and the stand cut are available at arrival.
 * 3. Wind keeps the calm foot clock and adds the drag-to-weight lean at
 *    midwalk. The counter-current adds lean without retiming the wet walk.
 *    Reverse and repeated samples agree. Loose ground and water lengthen
 *    the calm schedule; level ice keeps it.
 * 4. Depth immediately outside the body bounds and a specified friction
 *    coefficient return the named refusals.
 *
 * @evidence contracts/development/common.md#meaningful-documentation Names every medium, the local cue and terminal contacts, displayed root and wind lean, deterministic reads and refusal boundaries.
 * @evidence contracts/development/testing.md#behavioral-verification Calls the public terrain template with a stored body on one level route, then inspects the two planted contacts and samples the prepared posture.
 * @evidence contracts/development/testing.md#independent-expectations The authored mark fixes the horizontal midpoint of the final ankle plants. A wind with no wading or ground resistance keeps the clock and adds atan(drag/weight) of forward tilt, where NASA Glenn's flat-plate coefficient is 1.28.
 */
describe("terrain medium walk plan", () => {
  /** One medium at a fixed pace and destination. */
  interface IMediumRow {
    name: string;
    clock: "same" | "longer";
    medium?: IAutoMovieMotionHumanStep.IMedium;
    via?: readonly IAutoMovieVector3[];
  }

  test("Keep the level terrain template's medium request, gait clock and outcome", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const destination: IAutoMovieVector3 = { x: 0, y: 0, z: 6 };
    const waypoint: IAutoMovieVector3 = { x: 0, y: 0, z: 2 };
    const context: IAutoMovieMotionHumanActionContext = motionActionContext(
      body,
      {},
      {
        seed: "terrain-medium-plan",
        offset: 3,
      },
    );
    const air: number = 6;
    const still: IAutoMovieMotionHumanStep.IMedium = {
      type: "water",
      depth: 1.2,
    };
    const rows: readonly IMediumRow[] = [
      { name: "calm", clock: "same" },
      {
        name: "headwind",
        clock: "same",
        medium: { type: "wind", velocity: { x: 0, y: 0, z: -air } },
      },
      { name: "still water", clock: "longer", medium: still, via: [waypoint] },
      {
        name: "counter-current",
        clock: "longer",
        medium: { ...still, current: { x: 0, y: 0, z: -0.2 } },
        via: [waypoint],
      },
      { name: "snow", clock: "longer", medium: { type: "snow", depth: 0.08 } },
      { name: "sand", clock: "longer", medium: { type: "sand", depth: 0.08 } },
      { name: "mud", clock: "longer", medium: { type: "mud", depth: 0.08 } },
      { name: "ice", clock: "same", medium: { type: "ice", depth: 0 } },
    ];
    const calm: IAutoMovieMotionHumanPrepared = requireMotionValue(plan({ to: destination }));
    const calmRead: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
      AutoMovieMotionHumanEvaluator.prepareRead(body, calm);
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const ankles = body.poseResolution.prepareBones(["leftFoot", "rightFoot"]);
    const middle: number = calm.end / 2;
    const calmMiddle: IAutoMovieMotionHumanPosture =
      calmRead(middle, [], undefined, context.entry.posture);
    let stillWater: { end: number; pitch: number } | undefined;
    for (const { name, medium, via, clock } of rows) {
      const media: readonly IAutoMovieMotionHumanStep.IMedium[] = medium === undefined
        ? []
        : [medium];
      const motion: IAutoMovieMotionHumanPrepared = name === "calm"
        ? calm
        : requireMotionValue(plan({
            to: destination,
            medium: media,
            ...(via === undefined ? {} : { via }),
          }));
      const measured: ReturnType<typeof AutoMovieMotionHumanStep.measureLocomote> =
        AutoMovieMotionHumanStep.measureLocomote(context, {
          mode: "walk",
          path: [...(via ?? []), destination],
          turn: "step",
          medium: media,
        });
      assert.ok(measured.success && measured.value !== null, name);
      assert.ok(nclose(motion.end, measured.value.duration) &&
          (clock === "same" ? nclose(motion.end, calm.end) : motion.end > calm.end), `${name} keeps the unscaled gait seconds`);
      const arrive: IAutoMovieMotionEvent | undefined = motion.events.find(
        ({ name }) => name === "arrived",
      );
      assert.ok(arrive !== undefined && nclose(arrive.time, measured.value.duration) && motion.decisive === "arrived", `${name} arrives on the local clock`);
      const strikes: readonly IAutoMovieMotionEvent[] = motion.events.filter(
        ({ name }) => /HeelStrike\d+$/.test(name),
      );
      assert.deepEqual(strikes.length, measured.value.footfalls.length, `${name} preserves the step count`);
      assert.ok(strikes.length > 0 && measured.value.footfalls.every(({ side, time }) =>
          strikes.some((event) => event.name.startsWith(side) && nclose(event.time, time)),
        ), `${name} places the measured left and right strikes`);
      assert.deepEqual(motion.ends?.kind, "standing", `${name} ends standing`);
      assert.deepEqual(motion.interrupts.stand?.[0]?.window, {
          start: "arrived",
          end: 1,
        }, `${name} preserves the final stance at the cut`);
      for (const part of ["leftFoot", "rightFoot"] as const)
        assert.ok(motion.contacts.some((contact) => contact.part === part && contact.kind === "plant" &&
            contact.support.kind === "ground" && contact.start < 1 && contact.end === 1), `${name} ${part} keeps its final plant`);

      const read: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const pose = (t: number): IAutoMovieMotionHumanPosture =>
        read(t, [], undefined, context.entry.posture);
      const t: number = motion.end / 2;
      const midway: IAutoMovieMotionHumanPosture = pose(t);
      const terminal: IAutoMovieMotionHumanPosture = pose(motion.end - 1e-6);
      const bones: IAutoMovieResolvedBones = ankles.map(display(terminal));
      const left: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.leftFoot]!.worldPosition;
      const right: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition;
      assert.ok(Math.hypot(
          (left.x + right.x) / 2 - destination.x,
          (left.z + right.z) / 2 - destination.z,
        ) <= AutoMovieEngineFilmTolerance.SITE, `${name} reaches the floor mark`);
      pose(0);
      const repeated: IAutoMovieMotionHumanPosture = pose(t);
      assert.ok(vclose(repeated.root, midway.root) && nclose(repeated.pitch, midway.pitch), `${name} replays the pose out of order`);
      if (name === "still water") stillWater = { end: motion.end, pitch: midway.pitch };
      if (name === "counter-current") {
        assert.ok(stillWater);
        assert.ok(nclose(motion.end, stillWater.end) && midway.pitch > stillWater.pitch, "the current adds lean without changing the still-water clock");
      }
      if (name === "headwind") {
        const weight: number = body.massModel.mass * AutoMovieEngineGravity.STANDARD;
        const speed: number = Math.sqrt(
          AutoMovieEngineGravity.STANDARD * body.measure.hipHeight / 4,
        );
        const area: number = 2 * body.measure.shoulderHalfWidth *
          (body.measure.shoulderHeight - body.measure.hipHeight);
        const force: number = 0.5 * AutoMovieEngineAir.DENSITY * (speed + air) ** 2 * 1.28 * area;
        const lean: number = Math.atan(force / weight) * 180 / Math.PI;
        assert.ok(nclose(midway.pitch - calmMiddle.pitch, lean, 1e-6), "headwind adds the force angle at midwalk");
      }
    }

    for (const medium of [
      { type: "water", depth: -0.001 },
      { type: "water", depth: body.measure.shoulderHeight + 0.001 },
      { type: "mud", depth: body.measure.shank + 0.001 },
      { type: "ice", depth: 0.001 },
    ] as const) {
      const failure = plan({ to: destination, medium: [medium] });
      assert.ok(!failure.success);
      const refusal = failure.errors[0];
      const maximum: number = medium.type === "water"
        ? body.measure.shoulderHeight
        : medium.type === "ice"
          ? 0
          : body.measure.shank;
      assert.ok(refusal?.kind === "parameter" && refusal.axis === "medium.depth" &&
          refusal.feasible?.kind === "range" && refusal.feasible.minimum === 0 &&
          nclose(refusal.feasible.maximum ?? -1, maximum), `${medium.type} refuses depth ${medium.depth} m and reports its range`);
    }
    const icy = plan({ to: destination, medium: [{ type: "ice", depth: 0, friction: 0.05 }] });
    assert.ok(!icy.success);
    const friction = icy.errors[0];
    assert.deepEqual([friction?.kind, friction?.axis], ["parameter", "medium.friction"], "ice friction refusal");

    function plan(params: AutoMovieMotionHumanTerrain.IMediumWalk): ReturnType<typeof AutoMovieMotionHumanTerrain.mediumWalk> {
      return AutoMovieMotionHumanTerrain.mediumWalk({ ...context, params });
    }
  });
});

describe("terrain traverse and support rows", () => {
  const { RAMP, ROWS, TERRAIN, expectFoot, target } = terrainTraverseFixture;
  type IRow = terrainTraverseFixture.IRow;
  function expectPlan(row: IRow, motion: IAutoMovieMotionHumanPrepared): void {
    const landings: readonly IAutoMovieMotionEvent[] = motion.events.filter(
      (event: IAutoMovieMotionEvent): boolean => event.name.startsWith("footfall"),
    );
    assert.deepStrictEqual(landings.map(({ name }: IAutoMovieMotionEvent): string => name), ["footfall1", "footfall2"], `${row.label} footfall order`);
    const arrived: IAutoMovieMotionEvent | undefined = motion.events.find(
      (event: IAutoMovieMotionEvent): boolean => event.name === "arrived",
    );
    assert.ok(nclose(landings[0]!.time, 0.5, SECONDS) &&
        nclose(landings[1]!.time, 1.25, SECONDS) &&
        arrived !== undefined &&
        nclose(arrived.time, 1.25, SECONDS) &&
        motion.decisive === "arrived" &&
        nclose(motion.end, 1.75, SECONDS), `${row.label} authored clock`);
    assert.deepStrictEqual(motion.interrupts.traverseTerrain?.map(({ window, keep }) => ({
        window,
        keep,
      })), [{ window: { start: "arrived", end: 1 }, keep: ["stanceFoot"] }], `${row.label} terminal stance cut`);
    const contacts: readonly IAutoMovieMotionHumanPreparedContact[] = motion.contacts;
    assert.deepStrictEqual(contacts.length, row.slide ? 4 : 3, `${row.label} contact count`);
    expectContact(row, contacts, "leftFoot", "plant", 0, 0.5);
    expectContact(row, contacts, "rightFoot", "plant", 0.5, 1.75);
    expectContact(row, contacts, "leftFoot", "plant", 1.25, 1.75);
    if (row.slide) expectContact(row, contacts, "rightFoot", "bear", 0, 0.5);
  }

  function expectContact(
    row: IRow,
    contacts: readonly IAutoMovieMotionHumanPreparedContact[],
    part: "leftFoot" | "rightFoot",
    kind: "plant" | "bear",
    start: number,
    end: number,
  ): void {
    assert.ok(contacts.some((contact: IAutoMovieMotionHumanPreparedContact): boolean =>
        contact.part === part &&
        contact.kind === kind &&
        contact.support.kind === "prop" &&
        contact.support.subject === TERRAIN.subject &&
        nclose(contact.start * 1.75, start, SECONDS) &&
        nclose(contact.end * 1.75, end, SECONDS),
      ), `${row.label} ${part} ${kind} from ${start} to ${end} s`);
  }

  function expectRefusals(
    context: IAutoMovieMotionHumanActionContext,
    params: AutoMovieMotionHumanTerrain.ITraverse,
    first: IAutoMovieMotionFrameTargetWorld,
  ): void {
    const raised: IAutoMovieMotionFrameTargetWorld = {
      ...first,
      transform: {
        ...first.transform,
        position: {
          ...first.transform.position,
          y: first.transform.position.y + 0.04,
        },
      },
    };
    const slip = AutoMovieMotionHumanTerrain.traverse({
      ...context,
      params: {
        ...params,
        steps: [{ ...params.steps[0], target: raised }, params.steps[1]!],
      },
    });
    const hold = AutoMovieMotionHumanTerrain.traverse({
      ...context,
      params: { ...params, settle: 0 },
    });
    assert.ok(!slip.success);
    assert.ok(!hold.success);
    assert.deepStrictEqual([slip.errors[0]?.kind, slip.errors[0]?.axis], ["parameter", "steps[0].target"], "a bearing slide cannot step up");
    assert.deepStrictEqual([hold.errors[0]?.kind, hold.errors[0]?.axis], ["parameter", "settle"], "the final stance needs a hold");
    assert.equal(hold.value, null);
  }

  const SECONDS: number = 1e-9;

  test("a zero-length step identifies the authored duration before laying out phases", async (): Promise<void> => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const { context, params }: ReturnType<typeof terrainTraverseFixture.place> =
      terrainTraverseFixture.place(body, ROWS[0]!);
    const instant: ReturnType<typeof AutoMovieMotionHumanTerrain.traverse> = AutoMovieMotionHumanTerrain.traverse({
      ...context,
      params: {
        ...params,
        steps: [{ ...params.steps[0], seconds: 0 }, params.steps[1]!],
      },
    });
    assert.equal(readMotionFinding(instant).axis, "steps[0].seconds");
    assert.equal(instant.value, null);
  });

  /** Stage the original four-point opening over the standing footprint. */
  function scrambleOpening(
    context: IAutoMovieMotionHumanActionContext,
    edge: IAutoMovieVector3,
  ): IAutoMovieMotionHumanPosture {
    const { body, entry }: IAutoMovieMotionHumanActionContext = context;
    const standing: IAutoMovieMotionHumanPosture = entry.posture;
    const pitch: number = 50;
    const hips: IAutoMovieVector3 = body.rest[AutoMovieEngineBoneIndex.hips]!;
    const tilted: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      AutoMovieMotionHumanPose.heading({ ...standing, pitch }),
      hips,
    );
    const bones: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
      entry.pose,
    );
    return {
      ...standing,
      pitch,
      root: {
        x: standing.root.x + hips.x - tilted.x,
        y: standing.root.y + hips.y - tilted.y - 0.36,
        z: standing.root.z + hips.z - tilted.z - 0.13,
      },
      limbs: {
        ...standing.limbs,
        leftArm: arm("left", 1),
        rightArm: arm("right", -1),
      },
    };

    function arm(side: AutoMovieHumanSide, sign: number): IAutoMovieHumanLimbGoal {
      const wrist: IAutoMovieResolvedBone =
        bones[AutoMovieEngineBoneIndex[`${side}Hand`]]!;
      const palm: IAutoMovieMotionHumanHand.IFrame =
        AutoMovieMotionHumanHandFrame.prepareOf(body, side, "palm")(bones);
      const contact: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(wrist.worldRotation),
        AutoMovieEngineVector3.subtract(palm.point, wrist.worldPosition),
      );
      const point: IAutoMovieVector3 = {
        x: edge.x + sign * body.measure.shoulderHalfWidth,
        y: edge.y,
        z: edge.z + 0.5 * (body.measure.forearm + body.measure.hand),
      };
      const rotation: IAutoMovieQuaternion = AutoMovieMotionHumanHand.pressFacing(
        {
          side,
          point,
          normal: { x: 0, y: 1, z: 0 },
          from: { ...point, z: edge.z },
        },
      );
      return {
        point: AutoMovieEngineVector3.subtract(
          point,
          AutoMovieEngineQuaternion.rotateVector(rotation, contact),
        ),
        bend: { x: point.x + sign * 0.18, y: point.y + 0.26, z: point.z - 0.3 },
        rotation,
        contact,
        planted: true,
      };
    }
  }

  /**
   * Authored terrain contacts keep their cue, attitude and support in the plan.
   *
   * Scenarios:
   *
   * 1. Uphill slope, downhill ramp, rough ground, a curb and stepping stones
   *    bind distinct landing frames. Ice replaces the first swing with bearing.
   * 2. Footfalls land at 0.5 s and 1.25 s. The terminal cut opens at 1.25 s
   *    and the displayed plants hold their authored frames to 1.75 s.
   * 3. A slide with a raised endpoint and a zero hold refuse beside the
   *    admitted ice row. A steeper uphill row refuses at the second footfall
   *    when the planted stance would exceed unloaded ankle flexion.
   */
  test("Authored terrain contacts keep their cue, attitude and support in the plan", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const right: IAutoMovieHumanoidSurfaces.IFrame =
      body.surfaces.sockets.ballRight;
    const left: IAutoMovieHumanoidSurfaces.IFrame =
      body.surfaces.sockets.ballLeft;
    const display: ReturnType<typeof AutoMovieMotionHumanPosture.prepareDisplay> =
      AutoMovieMotionHumanPosture.prepareDisplay(body);
    const feet = body.poseResolution.prepareBones(["leftFoot", "rightFoot", left.bone, right.bone]);
    for (const row of ROWS) {
      const { context, first, last, at, params } = terrainTraverseFixture.place(body, row);
      const entered = motionActionContext(body, params, {
        at, subject: "walker", props: [TERRAIN], seed: "authored terrain",
      });
      const prepared = AutoMovieMotionHumanTerrain.traverse(entered);
      assert.ok(prepared.success, JSON.stringify(prepared));
      const motion: IAutoMovieMotionHumanPrepared = prepared.value;
      expectPlan(row, motion);
      const pose: ReturnType<typeof AutoMovieMotionHumanEvaluator.prepareRead> =
        AutoMovieMotionHumanEvaluator.prepareRead(body, motion);
      const still: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
      const inputs: IAutoMovieMotionFrameSample[] = motion.inputs.map(({ target }) => {
        assert.deepEqual(target, { type: "root", entity: TERRAIN.subject });
        return { transform: TERRAIN.frame, velocity: still, acceleration: still, angularVelocity: still };
      });
      const read = (time: number): IAutoMovieResolvedBones =>
        feet.map(display(pose(time, inputs, undefined, entered.entry.posture)));
      const held: IAutoMovieResolvedBones = read(1);
      expectFoot(row.label, "right", held, right, first);
      for (let frame: number = 15; frame < 42; frame++) {
        const shown: IAutoMovieResolvedBones = read(frame / 24);
        expectFoot(row.label, "right", shown, right, first);
        if (frame >= 31) expectFoot(row.label, "left", shown, left, last);
      }
      const replay: IAutoMovieResolvedBone =
        read(1)[AutoMovieEngineBoneIndex.rightFoot]!;
      assert.ok(vclose(
          replay.worldPosition,
          held[AutoMovieEngineBoneIndex.rightFoot]!.worldPosition,
          AutoMovieEngineFilmTolerance.REFINEMENT,
        ), `${row.label} replays a held foot after out-of-order reads`);
      if (row.slide) expectRefusals(context, params, first);
      if (row.label === "uphill slope") {
        const steep = AutoMovieMotionHumanTerrain.traverse({
            ...context,
            params: {
              ...params,
              steps: [
                {
                  ...params.steps[0],
                  target: target(context, right, {
                    advance: 0.1,
                    rise: 0.1 * RAMP,
                    pitch: -10,
                  }),
                },
                {
                  ...params.steps[1]!,
                  target: target(context, left, {
                    advance: 0.15,
                    rise: 0.15 * RAMP,
                    pitch: -10,
                  }),
                },
              ],
            },
        });
        assert.ok(!steep.success);
        const finding = steep.errors[0];
        assert.ok(finding?.kind === "reach" && finding.axis === "steps[1].target", "the original 10-degree stance exceeds unloaded ankle flexion");
        assert.ok(steep.value !== null && steep.value.end < motion.end);
        assert.ok(steep.value.events.every(({ time, name }) => time <= steep.value!.end && name !== "arrived"));
        const prefix: IAutoMovieMotionHumanPrepared = steep.value;
        assert.ok(prefix.contacts.some((contact: IAutoMovieMotionHumanPreparedContact): boolean =>
          contact.part === "leftFoot" && contact.kind === "plant" &&
          contact.start === 0 && nclose(contact.end * prefix.end, Math.min(0.5, prefix.end), SECONDS),
        ), "the entry plant keeps its original landing clock inside the admitted prefix");
        if (prefix.end > 0.5)
          assert.ok(prefix.contacts.some((contact: IAutoMovieMotionHumanPreparedContact): boolean =>
            contact.part === "rightFoot" && contact.kind === "plant" &&
            nclose(contact.start * prefix.end, 0.5, SECONDS) && contact.end === 1,
          ), "the first landing holds until the prefix ends");
      }
    }
  });

  /**
   * Verify the historical support action and its two surface rows.
   *
   * Scenarios:
   * 1. A floor stance keeps both feet bearing through its authored arrival.
   *    An otherwise identical sequence with no stances refuses.
   * 2. Scrambling onto a low table frees the hands before both feet finish
   *    on the table at `stance3`.
   * 3. Sliding off a table transfers bearing from the seat to the floor.
   *    Both rows require the surface their contacts name.
   */
  test("Verify the historical support action and its two surface rows", async () => {
    const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
    const duration: number = 0.75;
    const params: IAutoMovieMotionHumanSupport.IParams = {
      stances: [
        {
          duration,
          event: "settled",
          contacts: [
            { part: "leftFoot", kind: "bear" },
            { part: "rightFoot", kind: "bear" },
          ],
        },
      ],
    };
    const entry = motionActionContext(body, params);
    const held: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanTerrain.support(
      entry,
    ));
    assert.deepStrictEqual(held.family, "support", "support family");
    assert.ok(nclose(held.end, duration, SECONDS), "authored duration");
    assert.ok(nclose(
        held.events.find(({ name }) => name === "settled")?.time ?? -1,
        duration,
        SECONDS,
      ), "arrival is the terminal cue");
    assert.deepStrictEqual(held.yields, [
      "head",
      "leftArm",
      "leftHand",
      "rightArm",
      "rightHand",
    ], "head and hands remain free");
    assert.deepStrictEqual(held.interrupts.stand?.[0]?.window, {
      start: 0,
      end: 1,
    }, "stand cut");
    for (const foot of ["leftFoot", "rightFoot"] as const)
      assert.ok(held.contacts.some(({ part, support, end }) =>
          part === foot && support.kind === "ground" && nclose(end, 1),
        ), `${foot} holds until the end`);

    const absent = AutoMovieMotionHumanTerrain.support({ ...entry, params: { stances: [] } });
    assert.ok(!absent.success && absent.value === null);
    assert.deepStrictEqual([absent.errors[0]?.kind, absent.errors[0]?.axis], ["parameter", "stances"], "empty sequence refuses");

    const coffee = requireArchetypeFixture(AutoMovieArchetypeTable.create({ kind: "coffee" }));
    const table: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "table",
      coffee,
      { at: { x: 0, y: 0, z: 0.65 }, yaw: 180, fixed: true },
    );
    const on: NonNullable<IAutoMovieMotionHumanSupport.IRow["on"]> = {
      kind: "prop",
      subject: table.subject,
      point: "front",
    };
    const standing: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupport.IRow> =
      motionActionContext(
        body,
        { on },
        {
          at: { x: 0, y: 0, z: 0.04 },
          props: [table],
        },
      );
    const edge: IAutoMovieVector3 = requireMotionValue(standing.prepareAim(on)(0)).point;
    const ascent: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSupport.IRow> =
      motionActionContext(
        body,
        { on },
        {
          posture: scrambleOpening(standing, edge),
          props: [table],
          supports: [
            ...standing.entry.supports,
            { part: "leftHand", kind: "plant", support: on },
            { part: "rightHand", kind: "plant", support: on },
          ],
        },
      );
    const scramble: IAutoMovieMotionHumanPrepared =
      requireMotionValue(AutoMovieMotionHumanTerrain.scramble(ascent));
    assert.ok(nclose(scramble.events.find(({ name }) => name === "handsFree")?.time ?? -1, 3.25, SECONDS) &&
        nclose(scramble.events.find(({ name }) => name === "stance3")?.time ?? -1, 4, SECONDS) &&
        nclose(scramble.end, 4, SECONDS), "scramble releases its palms at 3.25 s before standing at 4 s");
    assert.deepStrictEqual(scramble.yields, [
      "head",
    ], "working arms stay with the ascent");
    for (const foot of ["leftFoot", "rightFoot"] as const)
      assert.ok(scramble.contacts.some(({ part, support, end }) =>
          part === foot && support.kind === "prop" && support.subject === table.subject && nclose(end, 1),
        ), `${foot} finishes on the table`);

    const behind: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
      "table",
      coffee,
      { at: { x: 0, y: 0, z: -0.4 }, yaw: 0, fixed: true },
    );
    const descentSurface: NonNullable<IAutoMovieMotionHumanSupport.IRow["on"]> = {
      kind: "prop",
      subject: behind.subject,
      point: "front",
    };
    const descentParams: IAutoMovieMotionHumanSupport.IRow = {
      on: descentSurface,
    };
    const tableView = motionActionContext(body, descentParams, {
      props: [behind],
    });
    const front: IAutoMovieVector3 = requireMotionValue(tableView.prepareAim(descentSurface)(
      0,
    )).point;
    // The historic opening places the seat and palms half a forearm and hand behind the edge.
    const seatPoint: IAutoMovieVector3 = {
      ...front,
      z: front.z - (body.measure.forearm + body.measure.hand) / 2,
    };
    const seatFrame: IAutoMovieHumanoidSurfaces.IFrame = body.surfaces.regions.seat;
    const palmPoints: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
      left: { ...seatPoint, x: front.x + body.measure.shoulderHalfWidth },
      right: { ...seatPoint, x: front.x - body.measure.shoulderHalfWidth },
    };
    const seated: IAutoMovieMotionHumanPosture = {
      root: AutoMovieEngineVector3.subtract(
        seatPoint,
        AutoMovieEngineVector3.add(
          body.rest[AutoMovieEngineBoneIndex.hips]!,
          seatFrame.point,
        ),
      ),
      yaw: 0,
      pitch: 0,
      roll: 0,
      joints: {
        ...body.relaxed,
        leftUpperLeg: [90, 0, 0],
        rightUpperLeg: [90, 0, 0],
        leftLowerLeg: [90, 0, 0],
        rightLowerLeg: [90, 0, 0],
      },
      limbs: { leftArm: plantedPalm("left"), rightArm: plantedPalm("right") },
    };
    const seatedContext = motionActionContext(body, descentParams, {
      posture: seated,
      base: { kind: "seated" },
      props: [behind],
      supports: [
        { part: "seat", kind: "seat", support: descentSurface },
        { part: "leftHand", kind: "plant", support: descentSurface },
        { part: "rightHand", kind: "plant", support: descentSurface },
      ],
    });
    const descent: IAutoMovieMotionHumanPrepared = requireMotionValue(AutoMovieMotionHumanTerrain.slideOff(
      {
        ...seatedContext,
        entry: {
          ...seatedContext.entry,
          feet: {
            left: { ...seatedContext.entry.feet.left, planted: false },
            right: { ...seatedContext.entry.feet.right, planted: false },
          },
        },
      },
    ));

    function plantedPalm(side: AutoMovieHumanSide): IAutoMovieHumanLimbGoal {
      const point: IAutoMovieVector3 = palmPoints[side];
      const contact: IAutoMovieVector3 =
        body.surfaces.sockets[side === "left" ? "palmLeft" : "palmRight"].point;
      const rotation: IAutoMovieQuaternion = AutoMovieMotionHumanHand.pressFacing(
        {
          side,
          point,
          normal: { x: 0, y: 1, z: 0 },
          from: { ...point, z: point.z - 1 },
        },
      );
      return {
        point: AutoMovieEngineVector3.subtract(
          point,
          AutoMovieEngineQuaternion.rotateVector(rotation, contact),
        ),
        bend: {
          ...point,
          y: point.y + body.measure.forearm,
          z: point.z - body.measure.hand,
        },
        rotation,
        contact,
        planted: true,
      };
    }
    assert.ok(nclose(descent.end, 3, SECONDS), "slide-off lasts three seconds");
    assert.deepStrictEqual(descent.events
      .filter(({ name }) => /^stance\d$/.test(name))
      .map(({ name }) => name), ["stance0", "stance1", "stance2"], "seat, feet down, then standing");
    const loadTransfer: number = 2 / 3;
    for (const part of ["seat", "leftHand", "rightHand"] as const)
      assert.ok(descent.contacts.some(({ part: name, support, start, end }) =>
          name === part && support.kind === "prop" && support.subject === behind.subject &&
            support.point === "front" && nclose(start, 0) && nclose(end, loadTransfer),
        ), `${part} bears on the table from entry through transfer ${JSON.stringify(descent.contacts.filter((contact) => contact.part === part))}`);
    const track = descent.tracks.find(({ type }) => type === "posture");
    if (track?.type !== "posture") throw new Error("slide-off needs a posture track");
    const display = motionActionContext.prepareDisplay(body);
    const readSeat = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
      seatFrame,
    );
    const readLeft = AutoMovieMotionHumanHandFrame.prepareOf(
      body,
      "left",
      "palm",
    );
    const readRight = AutoMovieMotionHumanHandFrame.prepareOf(
      body,
      "right",
      "palm",
    );
    for (const second of [0, 0.5, 1, 1.5, 2]) {
      const { bones } = display(track.read(second));
      for (const [part, shown, fixed] of [
        ["seat", readSeat(bones[AutoMovieEngineBoneIndex.hips]!), seatPoint],
        ["left palm", readLeft(bones).point, palmPoints.left],
        ["right palm", readRight(bones).point, palmPoints.right],
      ] as const)
        assert.ok(AutoMovieEngineVector3.distance(shown, fixed) <= AutoMovieEngineFilmTolerance.SLIP, `${part} stays on its fixed site at ${second} s`);
    }
    assert.deepStrictEqual(descent.ends?.kind, "standing", "the descent ends standing");
    for (const foot of ["leftFoot", "rightFoot"] as const)
      assert.ok(descent.contacts.some(({ part, support, start, end }) =>
          part === foot && support.kind === "ground" && start <= loadTransfer && nclose(end, 1),
        ), `${foot} finishes on the floor`);

    const noSurface = { ...ascent, params: {} };
    for (const prepare of [
      AutoMovieMotionHumanTerrain.scramble,
      AutoMovieMotionHumanTerrain.slideOff,
    ]) {
      const refusal: ReturnType<typeof readMotionFinding> = readMotionFinding(prepare(noSurface));
      assert.deepStrictEqual([refusal?.kind, refusal?.axis], ["parameter", "on"], "missing surface refuses");
    }
  });
});
