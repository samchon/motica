import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineHingedArmSwivel,
  AutoMovieEngineHumanoidRestFrame,
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionPlanting,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieHingedChainGeometry,
  IAutoMovieHingedArmSwivel,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieVector3,
} from "@automovie/interface";

import { RADIANS } from "../angle-units/RADIANS";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import type { ISeatedAnkleCrossFit } from "./ISeatedAnkleCrossFit";
import type { ISeatedAnkleCrossLegPose } from "./ISeatedAnkleCrossLegPose";
import type { ISeatedAnkleCrossShape } from "./ISeatedAnkleCrossShape";
import { SEATED_ANKLE_CROSS_ANGLES } from "./SEATED_ANKLE_CROSS_ANGLES";
import { SEATED_ANKLE_CROSS_SURFACE_PRECISION } from "./SEATED_ANKLE_CROSS_SURFACE_PRECISION";
import type { IReading } from "./fit-seated-ankle-cross/IReading";
import { angleTravel } from "./fit-seated-ankle-cross/angleTravel";
import { liftedAbove } from "./fit-seated-ankle-cross/liftedAbove";
import { upperSurface } from "./fit-seated-ankle-cross/upperSurface";
import { fitSeatedAnkleCrossSweep } from "./fitSeatedAnkleCrossSweep";
import { prepareSeatedAnkleCrossDistances } from "./prepareSeatedAnkleCrossDistances";
import { prepareSeatedAnkleCrossFrames } from "./prepareSeatedAnkleCrossFrames";
import { prepareSeatedAnkleCrossInterpolation } from "./prepareSeatedAnkleCrossInterpolation";
import { prepareSeatedAnkleCrossShapes } from "./prepareSeatedAnkleCrossShapes";
import { seatedAnkleCrossBoundsGap } from "./seatedAnkleCrossBoundsGap";

/**
 * Fit and certify a seated ankle path over the carrying leg.
 *
 * Keep the seat and supporting foot in their entry pose. Return undefined
 * if no approach is certified and report its furthest reached failure.
 */
export function fitSeatedAnkleCross(
  body: IAutoMovieMotionHumanBody,
  entry: IAutoMovieMotionHumanEntryState,
  side: AutoMovieHumanSide,
  outward: IAutoMovieVector3,
  { station, floor, chair, report }: ISeatedAnkleCrossFit,
): readonly ISeatedAnkleCrossLegPose[] | undefined {
  const fitGap: number = AutoMovieEngineFilmTolerance.SITE;
  let furthest = 0;
  let failure = "no bearing pose has a certified approach from the entry";
  function refuse(detail: string = failure): undefined {
    report?.(detail);
    return undefined;
  }
  function record(stage: number, detail: string): void {
    furthest = stage;
    failure = detail;
  }

  const carried = side === "left" ? "right" : "left";
  const upper = `${side}UpperLeg` as const;
  const lower = `${side}LowerLeg` as const;
  const foot = `${side}Foot` as const;
  const otherUpper = `${carried}UpperLeg` as const;
  const otherLower = `${carried}LowerLeg` as const;
  const upperAxes = body.poseResolution.jointAxes[upper];
  const lowerAxes = body.poseResolution.jointAxes[lower];
  if (upperAxes?.rotationOrder !== "flexion-abduction-twist")
    return refuse(
      "the raised hip needs a calibrated flexion-abduction-twist chart",
    );
  if (lowerAxes === undefined) return refuse("the raised knee has no joint axes");

  const before = preparePoseBones(body)(entry.pose);
  const bearing = before[AutoMovieEngineBoneIndex[otherLower]]!.worldPosition;
  const chain = AutoMovieEngineMotionPlanting.prepareChainPlant(
    {
      skeleton: body.skeleton,
      chain: { upper, lower, effector: foot },
      topology: body.topology,
      jointAxes: body.poseResolution.jointAxes,
      restFrames: AutoMovieEngineHumanoidRestFrame,
    },
    body.poseResolution,
  )(entry.pose);
  const range = chain?.upperDomain.constraint;
  const hinge = chain?.lowerDomain.constraint?.flexion;
  if (
    !chain ||
    !range?.flexion ||
    !range.abduction ||
    !range.twist ||
    !hinge ||
    range.swingTwist ||
    chain.lowerDomain.constraint?.abductionFlexed ||
    chain.lowerDomain.constraint?.twistFlexed ||
    chain.lowerDomain.constraint?.swingTwist ||
    chain.lowerDomain.constraint?.swingDeg !== undefined ||
    [range.flexion, range.abduction].some(
      ({ min, max }) => min <= -180 || max >= 180,
    )
  )
    return refuse("the hip and knee ranges do not define a supported hinged leg");
  const flexedAbduction = AutoMovieEngineKinematics.prepareFlexedRange(range, "abduction");
  const startHip = entry.pose.joints.find((joint) => joint.bone === upper);
  const startKnee = entry.pose.joints.find((joint) => joint.bone === lower);
  if (!startHip || !startKnee)
    return refuse("the seated entry does not supply both hip and knee poses");
  const start: ISeatedAnkleCrossLegPose = {
    hip: startHip,
    knee: startKnee,
  };
  const carryReader = prepareSeatedAnkleCrossShapes(body, [
    otherUpper,
    otherLower,
    `${carried}Foot`,
    `${carried}Toes`,
  ]);
  const carry = carryReader.read(before);
  // The carrying leg's thigh and shin, the shapes the ankle crosses over.
  const bearingShapes = carry.filter(({ bone }) => bone === otherUpper);
  const surface = upperSurface(bearingShapes, station);
  const moving: readonly AutoMovieHumanoidBone[] = [
    upper,
    lower,
    foot,
    `${side}Toes`,
  ];
  const movingReader = prepareSeatedAnkleCrossShapes(body, moving);
  const readMoving = movingReader.read;
  // The distance of each carrying collider to each moving one, by slot.
  const distances = prepareSeatedAnkleCrossDistances(
    carryReader.shapes,
    movingReader.shapes,
  );
  const chairBanks = chair?.shapes.map((shape) => ({
    bounds: AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(chair.frame),
    distance: movingReader.shapes.map((moving) =>
      AutoMovieEnginePhysics.preparePhysicalShapePairDistance(shape, moving)),
  }));
  const floorRelative = floor.frame === undefined
    ? undefined : AutoMovieEngineRigidTransform.prepareRelative(floor.frame);
  const lowest = floorRelative === undefined
    ? undefined : movingReader.shapes.map(AutoMovieEnginePhysics.preparePhysicalShapeBoundsLowest);
  const neutral = readMoving(before);
  const standingFoot = neutral.filter(({ bone }) => bone === foot);
  if (!surface)
    return refuse(
      `no upward bearing surface at ${JSON.stringify(station)} on ${otherUpper} (${
        bearingShapes.map(({ bone, bounds }) => JSON.stringify({ bone, bounds })).join(", ")
      })`,
    );
  if (standingFoot.length === 0)
    return refuse(`the seated entry has no posed ${foot} collider`);
  const outlineHeight =
    before[AutoMovieEngineBoneIndex[foot]]!.worldPosition.y -
    Math.min(
      ...standingFoot.map(({ bounds }) => bounds.min.y),
    );
  if (outlineHeight <= 0)
    return refuse(`the ${foot} collider has no positive depth below the ankle (${outlineHeight} m)`);

  const check = AutoMovieEngineKinematics.prepareClampPose(
    body.skeleton,
  ).joints;
  function admits(leg: ISeatedAnkleCrossLegPose): boolean {
    return [leg.hip, leg.knee].every((joint) => {
      const accepted = check(joint);
      return SEATED_ANKLE_CROSS_ANGLES.every(
        (angle) =>
          Math.abs((joint[angle] ?? 0) - (accepted[angle] ?? 0)) < 1e-8,
      );
    });
  }
  if (!admits(start)) return refuse("the entered hip or knee exceeds its range");
  // A reading places the moving leg alone: its shapes, its knee and its
  // ankle are all it reads, and a requested bone's frame is the full pose's.
  const framesOf: ReturnType<typeof prepareSeatedAnkleCrossFrames> =
    prepareSeatedAnkleCrossFrames(
      body.poseResolution,
      entry.pose,
      moving,
      upper,
      lower,
    );
  const footIndex = AutoMovieEngineBoneIndex[foot];
  function read(leg: ISeatedAnkleCrossLegPose): IReading {
    const frames = framesOf(leg);
    return {
      moving: readMoving(frames),
      ankle: frames[footIndex]!.worldPosition,
      order: AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(
          frames[AutoMovieEngineBoneIndex[lower]]!.worldPosition,
          bearing,
        ),
        outward,
      ),
    };
  }
  // The adjoining thigh hulls overlap in an ordinary seated entry. All
  // independent leg pairs remain subject to the sweep clearance test.
  const pairClearance = fitSeatedAnkleCrossSweep(
    carry,
    movingReader.shapes,
    surface.normal,
    distances,
  );
  let clearanceMoving: AutoMovieHumanoidBone | undefined;
  let clearanceFixed: AutoMovieHumanoidBone | "the chair" | undefined;
  function clearance(reading: IReading, sweep: number): number {
    let nearest = reading.order;
    clearanceMoving = undefined;
    clearanceFixed = undefined;
    for (const moving of reading.moving) {
      // Use the ordinary rigid contact allowance at the pre-existing floor
      // bearing so subdivision can certify a motion that lifts from contact.
      const offFloor = floorRelative === undefined
        ? moving.bounds.min.y - (floor.height ?? 0)
        : lowest![moving.slot]!(floorRelative(moving.pose));
      const floorGap = offFloor + AutoMovieEngineFilmTolerance.RIGID;
      if (report !== undefined && floorGap < nearest) {
        clearanceMoving = moving.bone;
        clearanceFixed = undefined;
      }
      nearest = Math.min(nearest, floorGap);
      if (chairBanks !== undefined) for (const fixed of chairBanks) {
        const separated = seatedAnkleCrossBoundsGap(fixed.bounds, moving.bounds);
        const gap = (separated > 0 ? separated : fixed.distance[moving.slot]!(chair!.frame, moving.pose)) +
          AutoMovieEngineFilmTolerance.RIGID;
        if (report !== undefined && gap < nearest) {
          clearanceMoving = moving.bone;
          clearanceFixed = "the chair";
        }
        nearest = Math.min(nearest, gap);
      }
      for (const [index, fixed] of carry.entries()) {
        if (moving.bone === upper && fixed.bone === otherUpper) continue;
        const separated = seatedAnkleCrossBoundsGap(
          fixed.bounds,
          moving.bounds,
        );
        const gap = separated > 0
          ? separated
          : pairClearance(index, moving, sweep);
        if (report !== undefined && gap < nearest) {
          clearanceMoving = moving.bone;
          clearanceFixed = fixed.bone;
        }
        nearest = Math.min(nearest, gap);
      }
    }
    return nearest;
  }
  const geometry: IAutoMovieHingedChainGeometry = {
    upper: chain.upper,
    midOffset: chain.lowerOffset,
    midRest: chain.lowerRotation,
    endOffset: chain.effectorOffset,
    hinge: AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.inverse(chain.lower.worldRotation),
      chain.hinge,
    ),
    target: { ...station, y: surface.y + outlineHeight / 2 },
    range: {
      min: hinge.min * RADIANS,
      max: hinge.max * RADIANS,
    },
  };
  const swivelOf: ReturnType<
    ReturnType<typeof AutoMovieEngineHingedArmSwivel.prepare>
  > = AutoMovieEngineHingedArmSwivel.prepare({
    midOffset: geometry.midOffset,
    midRest: geometry.midRest,
    endOffset: geometry.endOffset,
    hinge: geometry.hinge,
  })(geometry.upper);
  const hipOf: ReturnType<
    typeof AutoMovieEngineKinematics.prepareDecomposeJointRotation
  > = AutoMovieEngineKinematics.prepareDecomposeJointRotation(
    upperAxes,
    AutoMovieEngineHumanoidRestFrame[upper],
    chain.upperDomain,
  );
  const kneeOf: ReturnType<
    typeof AutoMovieEngineKinematics.prepareDecomposeJointRotation
  > = AutoMovieEngineKinematics.prepareDecomposeJointRotation(
    lowerAxes,
    AutoMovieEngineHumanoidRestFrame[lower],
    chain.lowerDomain,
  );
  function prepareAt(target: IAutoMovieVector3): IAutoMovieHingedArmSwivel.IPoseResult | undefined {
    const aimed: IAutoMovieHingedArmSwivel.IPreparedTarget = swivelOf.target(target, geometry.range);
    const branches: readonly IAutoMovieHingedArmSwivel.IStop[] | null = aimed.branches();
    const branch: IAutoMovieHingedArmSwivel.IStop | undefined = branches?.find(({ shortfall }: IAutoMovieHingedArmSwivel.IStop): boolean => shortfall <= fitGap);
    if (branch === undefined && report !== undefined && furthest < 1)
      record(1, `the knee hinge cannot reach ${JSON.stringify(target)} (shortfall ${
        branches?.length ? Math.min(...branches.map(({ shortfall }: IAutoMovieHingedArmSwivel.IStop): number => shortfall)) : "unavailable"
      } m, limit ${fitGap} m)`);
    return branch === undefined ? undefined : aimed.pose(branch.theta);
  }
  function at(
    close: NonNullable<ReturnType<typeof prepareAt>>,
    swivel: number,
  ): ISeatedAnkleCrossLegPose {
    const fit: ReturnType<typeof close> = close(swivel);
    return {
      hip: {
        bone: upper,
        ...hipOf(fit.upper),
      },
      knee: {
        bone: lower,
        ...kneeOf(fit.lower),
      },
    };
  }
  // Read the exact displacement bound from the pose's shape extents. The
  // radii remain valid in all the subsequent rigid rotations about the bone.
  function radius(
    frame: IAutoMovieVector3,
    row: ISeatedAnkleCrossShape,
  ): number {
    const { min, max } = row.bounds;
    return Math.hypot(
      Math.max(Math.abs(min.x - frame.x), Math.abs(max.x - frame.x)),
      Math.max(Math.abs(min.y - frame.y), Math.abs(max.y - frame.y)),
      Math.max(Math.abs(min.z - frame.z), Math.abs(max.z - frame.z)),
    );
  }
  const ankleAtEntry = before[AutoMovieEngineBoneIndex[foot]]!.worldPosition;
  const footRadius = Math.max(
    ...neutral
      .filter(({ bone }) => bone === foot || bone === `${side}Toes`)
      .map((row) => radius(ankleAtEntry, row)),
  );
  const kneeRadius = Math.max(
    AutoMovieEngineVector3.length(chain.effectorOffset) + footRadius,
    ...neutral
      .filter(({ bone }) => bone === lower)
      .map((row) =>
        radius(before[AutoMovieEngineBoneIndex[lower]]!.worldPosition, row),
      ),
  );
  const hipRadius = Math.max(
    AutoMovieEngineVector3.length(chain.lowerOffset) + kneeRadius,
    ...neutral
      .filter(({ bone }) => bone === upper)
      .map((row) =>
        radius(before[AutoMovieEngineBoneIndex[upper]]!.worldPosition, row),
      ),
  );
  const flexedBreaks: readonly number[] = [
    ...new Set(
      [range.abductionFlexed, range.twistFlexed].flatMap((flexed) =>
        flexed === undefined || flexed === null ? [] : [0, flexed.flexion],
      ),
    ),
  ];
  // The clinical swing cap is convex since the sum of log cosines of the
  // half-angles is concave. The flexion-dependent abduction and
  // external-rotation ceilings are linear between their breakpoints, which
  // also need admission.
  // Like OMPL's DiscreteMotionValidator, visit interval midpoints using the
  // same state admission. Lower bounds on swept geometry certify intervals
  // between those samples as well.
  // https://ompl.kavrakilab.org/DiscreteMotionValidator_8cpp_source.html#l00093
  function certify(a: ISeatedAnkleCrossLegPose, b: ISeatedAnkleCrossLegPose, stage: number, motion: string): boolean {
    const bound =
      RADIANS *
      (hipRadius * angleTravel(a.hip, b.hip) +
        kneeRadius * angleTravel(a.knee, b.knee));
    const between = prepareSeatedAnkleCrossInterpolation(a, b);
    const from: number = a.hip.flexion ?? 0;
    const change: number = (b.hip.flexion ?? 0) - from;
    if (change !== 0) for (const boundary of flexedBreaks) {
      const share: number = (boundary - from) / change;
      if (0 < share && share < 1 && !admits(between(share))) {
        if (report !== undefined && furthest < stage)
          record(stage, `${motion} exceeds the allowed hip range at progress ${share}`);
        return false;
      }
    }
    function visit(from: number, to: number): boolean {
      const middle = (from + to) / 2;
      const placed = between(middle);
      if (!admits(placed)) {
        if (report !== undefined && furthest < stage)
          record(stage, `${motion} exceeds the allowed hip or knee range at progress ${middle}`);
        return false;
      }
      const allowance = (bound * (to - from)) / 2;
      const gap = clearance(read(placed), allowance);
      if (gap > allowance) return true;
      if (gap <= 0 || 2 * allowance < SEATED_ANKLE_CROSS_SURFACE_PRECISION / 8) {
        if (report !== undefined && furthest < stage) {
          const part = clearanceMoving === undefined
            ? "raised knee side"
            : `${clearanceMoving} against ${clearanceFixed ?? "the floor"}`;
          record(
            stage,
            `${motion} at progress ${middle} gives ${gap} m for ${part} with a ${allowance} m swept bound`,
          );
        }
        return false;
      }
      return visit(from, middle) && visit(middle, to);
    }
    return visit(0, 1);
  }

  // The ankle can rise by bending the knee as well as the hip. Solve its
  // elevated points with the same inverted chain that places the bearing.
  function* elevated(
    ankle: IAutoMovieVector3,
    swivel: number,
  ): Generator<ISeatedAnkleCrossLegPose> {
    // A short departure along the bearing normal is also useful near the
    // flexion ceiling. The swept check decides if it clears the thigh.
    for (const rise of [outlineHeight / 2, outlineHeight, AutoMovieEngineFilmTolerance.SITE]) {
      const target: IAutoMovieVector3 = AutoMovieEngineVector3.addScaled(ankle, surface!.normal, rise);
      const close: ReturnType<typeof prepareAt> = prepareAt(target);
      if (close === undefined) continue;
      const sample: number = AutoMovieEngineHingedArmSwivel.STEP;
      for (let step = 0; step < 360 / sample; ++step) {
        const turn: number = swivel + Math.ceil(step / 2) * (step % 2 === 0 ? -sample : sample);
        const over: ISeatedAnkleCrossLegPose = at(close, turn);
        if (!admits(over)) continue;
        const placed: IReading = read(over);
        if (placed.order > 0 && AutoMovieEngineVector3.distance(placed.ankle, target) <= fitGap)
          yield over;
      }
    }
  }

  // Choose the bearing position itself from the convex body witnesses. Try
  // both sides of the chart seam, in the engine's normal swivel increments.
  const initial = prepareAt(geometry.target);
  if (initial === undefined) return refuse();
  for (let step = 0; step < 360 / AutoMovieEngineHingedArmSwivel.STEP; ++step) {
    const swivel =
      Math.ceil(step / 2) *
      (step % 2 === 0 ? -1 : 1) *
      AutoMovieEngineHingedArmSwivel.STEP;
    let target = geometry.target;
    let close: ReturnType<typeof prepareAt> = initial;
    for (let correction = 0; correction < 12 && close !== undefined; ++correction) {
      // The first height only estimates the turned foot’s bearing from its
      // standing outline. Correct the actual material gap before admitting
      // a joint pose. No intermediate estimate is part of the sweep.
      const end: ISeatedAnkleCrossLegPose = at(close, swivel);
      const positioned: IReading = read(end);
      const gap = AutoMovieEngineVector3.distance(target, positioned.ankle);
      if (gap > fitGap || positioned.order <= 0) {
        if (report !== undefined && furthest < 3)
          record(3, `the placed ankle misses by ${gap} m or the raised knee is on the wrong side (${positioned.order} m outward) at swivel ${swivel} degrees`);
        break;
      }
      const contact = Math.min(
        ...bearingShapes
          .flatMap((fixed) =>
            positioned.moving
              .filter((row) => row.bone === lower || row.bone === foot)
              .map((moving) =>
                distances[fixed.slot]![moving.slot]!(fixed.pose, moving.pose),
              ),
          ),
      );
      if (
        contact >= SEATED_ANKLE_CROSS_SURFACE_PRECISION / 2 &&
        contact <= SEATED_ANKLE_CROSS_SURFACE_PRECISION
      ) {
        if (!admits(end)) {
          if (report !== undefined && furthest < 5)
            record(5, "the settled hip or knee exceeds its range at swivel " + swivel + " degrees (" + JSON.stringify(end) + ")");
          break;
        }
        let lifted: boolean = false;
        const hipLifts: Iterable<ISeatedAnkleCrossLegPose> = liftedAbove(
          end,
          positioned.ankle.y,
          outlineHeight,
          admits,
          (leg) => framesOf(leg)[footIndex]!.worldPosition.y,
        );
        const lifts = function* (): Generator<ISeatedAnkleCrossLegPose> {
          yield* hipLifts;
          yield* elevated(positioned.ankle, swivel);
        };
        for (const over of lifts()) {
          lifted = true;
          if (!certify(over, end, 6, "settling onto the bearing thigh"))
            continue;
          if (certify(start, over, 8, "lifting above the carrying leg"))
            return [start, over, end];
          if (report !== undefined && furthest < 7)
            record(7, `the ankle settles at ${contact} m clearance but no opening pose admits both hip and knee`);
          const openings: ISeatedAnkleCrossLegPose[] = [];
          for (
            let flexion = Math.min(start.hip.flexion ?? 0, over.hip.flexion ?? 0);
            flexion <= range.flexion.max;
            flexion += AutoMovieEngineHingedArmSwivel.STEP
          ) {
            const allowed = flexedAbduction(flexion)!;
            for (const abduction of [allowed.max, allowed.min]) {
              const opened: ISeatedAnkleCrossLegPose = {
                hip: { ...over.hip, flexion, abduction, twist: 0 },
                knee: over.knee,
              };
              if (
                !admits(opened) ||
                !certify(start, opened, 8, "lifting off the entry plant")
              )
                continue;
              if (certify(opened, over, 9, "crossing above the carrying leg"))
                return [start, opened, over, end];
              openings.push(opened);
            }
          }
          // Turn the shin while the knee is still outward. A single blend
          // from the open knee can bring the ankle into the thigh before it
          // has rotated into its landing orientation.
          const twist = over.hip.twist ?? 0;
          if (twist === 0) continue;
          for (const opened of openings) {
            const turned: ISeatedAnkleCrossLegPose = {
              ...opened,
              hip: { ...opened.hip, twist },
            };
            if (
              admits(turned) &&
              certify(opened, turned, 9, "turning outside the carrying leg") &&
              certify(turned, over, 9, "crossing above the carrying leg")
            )
              return [start, opened, turned, over, end];
          }
        }
        if (!lifted && report !== undefined && furthest < 5)
          record(5, `the ankle bears at ${contact} m clearance but its fitted leg cannot lift it by ${outlineHeight / 2} m`);
        break;
      }
      if (report !== undefined && furthest < 4)
        record(4, `the vertical contact fit measured ${contact} m at swivel ${swivel} degrees`);
      target = {
        ...target,
        y:
          target.y +
          (SEATED_ANKLE_CROSS_SURFACE_PRECISION * 0.75 - contact) /
            surface.normal.y,
      };
      close = correction < 11 ? prepareAt(target) : undefined;
    }
  }
  return refuse();
}
