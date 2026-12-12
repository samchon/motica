import {
  AutoMovieArchetypeDie,
  AutoMovieArchetypeTable,
} from "@automovie/archetypes";
import { nclose, qclose, vclose } from "@automovie/config";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  AutoMovieMotionHumanScheduledInstant,
  IAutoMovieComposition,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanSelectiveSetDown,
  IAutoMoviePhysicalShape,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanChain,
  AutoMovieMotionHumanEveryday,
  AutoMovieMotionHumanHandling,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPerformance,
  AutoMovieMotionHumanSelectiveSetDown,
} from "@automovie/motions";
import assert from "node:assert/strict";

import { humanFixtureBody } from "../../../internal/motions/humanFixtureBody";

/**
 * Benchmark workload: one hand carries two dice and sets only the named die on
 * a mark, followed by its refusals and a stacked placement.
 *
 * Its assertions accept the take, so a refused or changed take fails the arm.
 */
export async function selectiveSetDown(): Promise<void> {
  const body: IAutoMovieMotionHumanBody = await humanFixtureBody("m-average");
  const constructed = AutoMovieArchetypeTable.create({ kind: "workbench" });
  if (!constructed.success)
    assert.fail(constructed.errors.map((error) => error.reason).join("\n"));
  const bench = constructed.value;
  assert(bench !== null);
  const benchAt: IAutoMovieVector3 = { x: 0, y: 0, z: 0.72 };
  const top: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    benchAt,
    bench.affordances.find((site) => site.id === "top")!.frame.translation,
  );
  const tabletop: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
    "bench",
    bench,
    { at: benchAt, yaw: 0, fixed: true },
  );
  const selected: IAutoMovieMotionHumanProp = die("chosen", {
    x: -0.28,
    y: top.y,
    z: 0.48,
  });
  const retained: IAutoMovieMotionHumanProp = die("keeper", {
    x: -0.18,
    y: top.y,
    z: 0.49,
  });
  const other: IAutoMovieMotionHumanProp = die("other", {
    x: 0.26,
    y: top.y,
    z: 0.47,
  });
  const params: IAutoMovieMotionHumanSelectiveSetDown.IStage = {
    id: "two-dice",
    performer: "worker",
    hand: "right",
    selected: { prop: selected.subject, grip: "grip" },
    retained: { prop: retained.subject, grip: "grip" },
    table: {
      prop: tabletop.subject,
      face: "top",
      mark: { x: -0.29, y: 0, z: -0.12 },
    },
  };
  const retainedMark: IAutoMovieVector3 = { x: -0.06, y: top.y, z: 0.61 };
  const base: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
    params.performer,
  ).play({
    name: "stand",
    template: AutoMovieMotionHumanEveryday.stand,
    params: { hold: 0.3, sway: 0 },
  });
  const lead: AutoMovieMotionHumanChain = take(base, other, "left", 0.06);
  const follow: AutoMovieMotionHumanChain = AutoMovieMotionHumanChain.subject(
    params.performer,
  )
    .play({
      name: "stand",
      template: AutoMovieMotionHumanEveryday.stand,
      params: { hold: 0.2, sway: 0 },
    })
    .play({
      name: "putDown",
      template: AutoMovieMotionHumanHandling.putDown,
      params: {
        type: "world",
        prop: retained.subject,
        hand: "right",
        to: retainedMark,
      },
    });
  const episode: ReturnType<typeof AutoMovieMotionHumanSelectiveSetDown.stage> =
    AutoMovieMotionHumanSelectiveSetDown.stage(params);
  if (!episode.success)
    assert.fail(episode.errors.map(({ reason }) => reason).join("\n"));
  const staged: AutoMovieMotionHumanChain = episode.value.chain;
  const performance: AutoMovieMotionHumanPerformance = film(
    { type: "sequence", parts: [lead.node, staged.node, follow.node] },
    [tabletop, selected, retained, other],
  );
  const retainedGrip: number = time({
    of: params.id,
    event: "retainedGrip",
  });
  const selectedGrip: number = time({
    of: params.id,
    event: "selectedGrip",
  });
  const settled: number = time({ of: params.id, event: "settled" });
  const released: number = time({
    of: params.id,
    event: "release",
  });
  const action: IAutoMovieMotionHumanSegment = performance
    .segments(params.performer)
    .find((segment) => segment.id === params.id)!;
  assert.ok(action.entryTime < retainedGrip && retainedGrip < selectedGrip);
  assert.ok(
    selectedGrip < settled && settled < released && released < action.end,
  );
  assert.deepEqual(
    action.motion.holds.map(({ prop, side }) => ({ prop, side })),
    [
      { prop: retained.subject, side: "right" },
      { prop: other.subject, side: "left" },
    ],
  );
  assert.deepEqual(
    action.motion.mounts.map((mount) => mount.prop),
    [selected.subject],
  );

  const step: number = 1e-5;
  const millimetre: number = 0.001;
  const shownSelected: (t: number) => IAutoMovieRigidTransform = performance.prop(
    selected.subject,
  );
  const shownRetained: (t: number) => IAutoMovieRigidTransform = performance.prop(
    retained.subject,
  );
  const shownOther: (t: number) => IAutoMovieRigidTransform = performance.prop(
    other.subject,
  );
  const selectedReader: IAutoMovieMotionHumanPropReader = action.context.prop(
    selected.subject,
  );
  const retainedReader: IAutoMovieMotionHumanPropReader = action.context.prop(
    retained.subject,
  );
  const otherReader: IAutoMovieMotionHumanPropReader = action.context.prop(
    other.subject,
  );
  const hand = { subject: params.performer, side: "right" } as const;
  assert.equal(retainedReader.holderAt!(retainedGrip - step), undefined);
  assert.deepEqual(retainedReader.holderAt!(retainedGrip + step), hand);
  assert.equal(selectedReader.holderAt!(selectedGrip - step), undefined);
  assert.deepEqual(selectedReader.holderAt!(selectedGrip + step), hand);
  assert.deepEqual(retainedReader.holderAt!(selectedGrip + step), hand);
  assert.equal(selectedReader.holderAt!(settled + step), undefined);
  assert.deepEqual(selectedReader.mountAt!(settled + step), {
    prop: tabletop.subject,
    point: "top",
  });
  assert.deepEqual(retainedReader.holderAt!(released + step), hand);
  assert.deepEqual(retainedReader.holderAt!(action.end + step), hand);

  const performer: ReturnType<typeof performance.preparePerformer> =
    performance.preparePerformer(params.performer);
  const wrist: (t: number) => IAutoMovieResolvedBones =
    performer.prepareBones(["leftHand", "rightHand"]);
  const feet: (t: number) => IAutoMovieResolvedBones =
    performer.prepareBones(["leftFoot", "rightFoot"]);
  const entryFeet: IAutoMovieResolvedBones = feet(action.entryTime);
  for (const t of [retainedGrip, selectedGrip, settled, released]) {
    const shown: IAutoMovieResolvedBones = feet(t);
    for (const index of [
      AutoMovieEngineBoneIndex.leftFoot,
      AutoMovieEngineBoneIndex.rightFoot,
    ])
      sameFrame(
        AutoMovieEngineRigidTransform.bone(shown[index]!),
        AutoMovieEngineRigidTransform.bone(entryFeet[index]!),
        millimetre,
      );
  }
  function inHand(
    side: "leftHand" | "rightHand",
    prop: IAutoMovieRigidTransform,
    t: number,
  ): IAutoMovieRigidTransform {
    return AutoMovieEngineRigidTransform.prepareRelative(
      AutoMovieEngineRigidTransform.bone(wrist(t)[AutoMovieEngineBoneIndex[side]]!),
    )(prop);
  }
  sameFrame(shownRetained(retainedGrip - step), retained.frame, millimetre);
  sameFrame(shownSelected(selectedGrip - step), selected.frame, millimetre);
  const selectedLock: IAutoMovieRigidTransform = inHand(
    "rightHand",
    shownSelected(selectedGrip + step),
    selectedGrip + step,
  );
  const retainedLock: IAutoMovieRigidTransform = inHand(
    "rightHand",
    shownRetained(selectedGrip + step),
    selectedGrip + step,
  );
  const leftLock: IAutoMovieRigidTransform = inHand(
    "leftHand",
    shownOther(action.entryTime),
    action.entryTime,
  );
  const benchTop: IAutoMoviePhysicalShape = tabletop.shapes!.find(
    ({ id }) => id === "top",
  )!;
  const thumbBone: AutoMovieHumanoidBone = "leftThumbDistal";
  const thumb = body.colliders.segments.find(({ bone }) => bone === thumbBone);
  assert.ok(thumb);
  const thumbRead = performer.prepareBones([thumbBone]);
  const thumbGaps = thumb.shapes.map((shape) =>
    AutoMovieEnginePhysics.preparePhysicalShapePairDistance(shape, benchTop),
  );
  for (const t of [
    retainedGrip,
    selectedGrip,
    settled,
    released,
    action.end - step,
  ]) {
    const thumbFrame = AutoMovieEngineRigidTransform.prepareCompose(
      AutoMovieEngineRigidTransform.bone(thumbRead(t)[AutoMovieEngineBoneIndex[thumbBone]]!),
    )({ position: thumb.offset, rotation: thumb.rotation });
    assert.ok(
      thumbGaps.every((gap) => gap(thumbFrame, tabletop.frame) >= 0),
      `the opposite hand's thumb clears the bench at ${t.toFixed(3)} s`,
    );
    assert.deepEqual(otherReader.holderAt!(t), {
      subject: params.performer,
      side: "left",
    });
    sameFrame(inHand("leftHand", shownOther(t), t), leftLock, millimetre);
  }
  assert.ok(AutoMovieEngineVector3.distance(
    retainedLock.position,
    inHand("rightHand", shownRetained(retainedGrip + step), retainedGrip + step).position,
  ) > millimetre, "the keeper moves from the pinch into the palm");
  const separation = AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
    selected.shapes![0]!,
    retained.shapes![0]!,
  );
  for (const t of [
    settled - step,
    selectedGrip + step,
    (settled + selectedGrip) / 2,
  ]) {
    sameFrame(
      inHand("rightHand", shownSelected(t), t),
      selectedLock,
      millimetre,
    );
    sameFrame(
      inHand("rightHand", shownRetained(t), t),
      retainedLock,
      millimetre,
    );
    assert.ok(separation(shownSelected(t), shownRetained(t)) > millimetre);
  }
  const landed: IAutoMovieRigidTransform = shownSelected(settled + step);
  sameFrame(landed, shownSelected(settled - step), millimetre);
  for (const t of [released + step, settled + step, action.end + step]) {
    sameFrame(shownSelected(t), landed, millimetre);
    sameFrame(
      inHand("rightHand", shownRetained(t), t),
      retainedLock,
      millimetre,
    );
    sameFrame(inHand("leftHand", shownOther(t), t), leftLock, millimetre);
  }
  const selectedShape: IAutoMoviePhysicalShape = selected.shapes![0]!;
  const centre: IAutoMovieVector3 = AutoMovieEngineRigidTransform
    .prepareCompose(landed)(selectedShape.transform).position;
  const tableSite: ReturnType<ReturnType<typeof performance.site>> =
    performance.site(tabletop.subject, "top")(settled);
  assert.ok(tableSite.success, tableSite.success ? undefined : JSON.stringify(tableSite.errors));
  const mark: IAutoMovieVector3 = AutoMovieEngineRigidTransform
    .prepareCompose(tableSite.value)({
      position: params.table.mark,
      rotation: AutoMovieEngineQuaternion.identity(),
    }).position;
  const up: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
  assert.ok(
    Math.hypot(centre.x - mark.x, centre.z - mark.z) <=
      AutoMovieEngineFilmTolerance.SELF,
  );
  const selectedBottom: number =
    AutoMovieEnginePhysics.preparePhysicalShapeSpan(selectedShape)(
      landed,
      up,
    )[0];
  const retainedBottom: number = AutoMovieEnginePhysics.preparePhysicalShapeSpan(
    retained.shapes![0]!,
  )(shownRetained(settled), up)[0];
  assert.ok(nclose(selectedBottom, top.y, millimetre));
  assert.ok(retainedBottom > top.y + millimetre);

  const pose: (t: number) => IAutoMoviePose = performance.pose(
    params.performer,
  );
  const before: IAutoMoviePose = pose(settled);
  const after: IAutoMoviePose = pose(released);
  const pinch: AutoMovieHumanoidBone[] = [
    "rightThumbProximal",
    "rightIndexProximal",
    "rightIndexIntermediate",
  ];
  const pocket: AutoMovieHumanoidBone[] = [
    "rightRingProximal",
    "rightRingIntermediate",
    "rightLittleProximal",
    "rightLittleIntermediate",
  ];
  assert.ok(
    pinch.some(
      (bone) => !nclose(flexion(before, bone), flexion(after, bone), 1),
    ),
    "the pinch opens",
  );
  assert.ok(
    pocket.every((bone) =>
      nclose(flexion(before, bone), flexion(after, bone), 1e-6),
    ),
    "the palm grip remains closed",
  );
  assert.ok(
    vclose(shownRetained(performance.end).position, retainedMark, 0.01),
  );
  sameFrame(shownSelected(performance.end), landed, millimetre);

  const occupied = attempt(take(take(base, selected, "right"), retained, "right").node,
    [tabletop, selected, retained]);
  assert.ok(!occupied.success);
  assert.ok(occupied.errors.some((error) =>
    error.axis === "hand" &&
    error.reason.includes("right hand, which holds chosen") &&
    error.feasible?.kind === "alternatives" &&
    error.feasible.values.includes("left")));
  assert.deepEqual(occupied.value.segments(params.performer).map(({ name }) => name), ["stand", "pickUp"]);
  const retainedShape: IAutoMoviePhysicalShape = retained.shapes![0]!;
  assert.ok(retainedShape.kind === "box");
  const oversized: IAutoMovieMotionHumanProp = {
    ...retained,
    shapes: [
      {
        ...retainedShape,
        halfExtents: { x: 0.05, y: 0.05, z: 0.05 },
        transform: {
          ...retainedShape.transform,
          position: { x: 0, y: 0.05, z: 0 },
        },
      },
    ],
  };
  assert.throws(() => attempt(staged.node, [tabletop, selected]), (error: unknown) =>
    error instanceof Error && error.message.includes(retained.subject),
  );
  const oversizedTake = attempt(staged.node, [tabletop, selected, oversized]);
  assert.ok(!oversizedTake.success && oversizedTake.errors.length !== 0);
  oversizedTake.value.pose(params.performer)(oversizedTake.value.end);

  const stackTop: IAutoMovieMotionHumanProp = {
    ...retained,
    mounted: {
      prop: selected.subject,
      point: "top",
      offset: {
        position: { x: 0, y: 0, z: 0 },
        rotation: AutoMovieEngineQuaternion.identity(),
      },
    },
  };
  const peelMark: IAutoMovieVector3 = { x: 0.12, y: top.y, z: 0.53 };
  const peeled: AutoMovieMotionHumanPerformance = film(
    take(take(base, selected, "right", 0.05), stackTop, "left", 0.04)
      .play(AutoMovieMotionHumanHandling.putDownPlaying({
        type: "world", prop: stackTop.subject, hand: "left", to: peelMark,
      })).node,
    [tabletop, selected, stackTop],
  );
  const firstLift: IAutoMovieMotionHumanSegment = peeled.segments(params.performer)
    .find((segment) => segment.name === "pickUp")!;
  const bottom: (t: number) => IAutoMovieRigidTransform = peeled.prop(
    selected.subject,
  );
  const topDie: (t: number) => IAutoMovieRigidTransform = peeled.prop(
    stackTop.subject,
  );
  assert.ok(
    nclose(
      AutoMovieEngineVector3.distance(
        bottom(firstLift.end).position,
        topDie(firstLift.end).position,
      ),
      0.016,
      millimetre,
    ),
  );
  assert.ok(vclose(topDie(peeled.end).position, peelMark, 0.01));
  const bottomReader: IAutoMovieMotionHumanPropReader = firstLift.context.prop(
    selected.subject,
  );
  assert.deepEqual(bottomReader.holderAt!(peeled.end), hand);

  function time(at: AutoMovieMotionHumanScheduledInstant): number {
    const cue = performance.time(at);
    assert.ok(cue.success);
    return cue.value;
  }

  function film(
    composition: IAutoMovieComposition,
    props: readonly IAutoMovieMotionHumanProp[],
  ): AutoMovieMotionHumanPerformance {
    const prepared = attempt(composition, props);
    assert.ok(prepared.success, prepared.success ? undefined : prepared.errors.map((error) => error.reason).join("\n"));
    return prepared.value;
  }

  function attempt(
    composition: IAutoMovieComposition,
    props: readonly IAutoMovieMotionHumanProp[],
  ) {
    return AutoMovieMotionHumanPerformance.prepare({
      seed: "two-loose-dice",
      performers: [
        {
          subject: params.performer,
          body,
          at: { x: 0, y: 0, z: 0 },
          yaw: 0,
          proficiency: { type: "level", level: "trained" },
        },
      ],
      props: [...props],
      composition,
    });
  }
}

function die(subject: string, at: IAutoMovieVector3): IAutoMovieMotionHumanProp {
  return AutoMovieMotionHumanObject.prop(
    subject,
    AutoMovieArchetypeDie.create({ id: subject }),
    { at, yaw: 0 },
  );
}

function take(
  chain: AutoMovieMotionHumanChain,
  prop: IAutoMovieMotionHumanProp,
  side: "left" | "right",
  lift?: number,
): AutoMovieMotionHumanChain {
  return chain.play({
    name: "pickUp",
    template: AutoMovieMotionHumanHandling.pickUp,
    params: { prop: prop.subject, handle: "grip", hand: side, lift },
  });
}

function sameFrame(
  actual: IAutoMovieRigidTransform,
  expected: IAutoMovieRigidTransform,
  tolerance: number,
): void {
  assert.ok(vclose(actual.position, expected.position, tolerance));
  assert.ok(qclose(actual.rotation, expected.rotation, tolerance));
}

function flexion(pose: IAutoMoviePose, bone: AutoMovieHumanoidBone): number {
  return pose.joints.find((joint) => joint.bone === bone)?.flexion ?? 0;
}
