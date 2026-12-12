import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSupportCarry,
  IAutoMovieMotionHumanSurface,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { readSupportObservation } from "./readSupportObservation";
import { prepareHumanFootSole } from "../foot-support/prepareHumanFootSole";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { planWalkResult } from "../gait-admission/planWalkResult";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { UP as HUMAN_SUPPORT_STEP_DATA_UP } from "../reference-frames/UP";
import { prepareHipJoints } from "../rider-placement/equestrian/prepareHipJoints";
import { prepareHumanMountPushTip } from "../rider-placement/mount-transfers/prepareHumanMountPushTip";
import type { IBore } from "./HumanSupportStep-operations/IBore";
import type { IMaterial } from "./HumanSupportStep-operations/IMaterial";
import { translate } from "./HumanSupportStep-operations/translate";
import { posture as humanSupportCarryPosture } from "./human-support-carry/posture";
import { transformPosture } from "./human-support-carry/transformPosture";
import { contact as humanSupportFrameContact } from "./human-support-frame/contact";
import { prepareAt as humanSupportFramePrepareAt } from "./human-support-frame/prepareAt";
import { EASE as HUMAN_SUPPORT_STEP_DATA_EASE } from "./human-support-step-data/EASE";
import type { IAssigned as IHumanSupportStepPlantsAssigned } from "./human-support-step-plants/IAssigned";
import type { IPlant as IHumanSupportStepPlantsPlant } from "./human-support-step-plants/IPlant";
import type { ISurface as IHumanSupportStepPlantsSurface } from "./human-support-step-plants/ISurface";
import type { PrepareMoved as HumanSupportStepPlantsPrepareMoved } from "./human-support-step-plants/PrepareMoved";
import { holds as humanSupportStepPlantsHolds } from "./human-support-step-plants/holds";
import { prepareAssign as humanSupportStepPlantsPrepareAssign } from "./human-support-step-plants/prepareAssign";
import { prepareSurfaces } from "./human-support-step-plants/prepareSurfaces";
import type { ISurfacesContext } from "./human-support-step-plants/ISurfacesContext";
import { admitRise as humanSupportStepAdmitRise } from "./human-support-step/admitRise";

/**
 * Step from one support to another, either of which may move: from a fixed
 * landing onto an escalator tread or a walkway band, or off it onto the
 * landing. The walk (`walk`) is planned on the support left as it stood at the
 * step's start, at the height the entry's soles bear on and with the entry's
 * speed taken against that support's, and that support carries it. Each new
 * footprint bears on the support whose surface holds the foot where it lands,
 * and the entry's footprints on the support left; a new footprint is slid along
 * the surface, the least it takes, to lie wholly on the moving support that
 * bears it or wholly off the one beside it, so no foot straddles an edge, along
 * its own length where it crosses the edge head-on so it keeps its lane, and
 * one on a fixed landing bears at the height it stands at. A footprint on the
 * support arrived on is the point of it that the support brings to its aimed
 * place as the last foot lands: the foot meets it where it is at touchdown and
 * it carries the foot from then on, so the foot never slides on the moving
 * surface. A swinging foot moves on a minimum-jerk blend of the supports of the
 * plants it leaves and lands on, its toes turned down rather than its ankle
 * bent past a weightless ankle's reach (`HumanMountPush.tip`), and the pelvis
 * on the feet that bear it, easing between them; a support that turns about the
 * vertical turns the feet it bears and the body with them. The walk aims where
 * the arrival point will be when the last foot lands, so the rider compensates
 * for the supports' travel.
 * Parameter context: The standing entry, the arrival point and the two supports.
 * Returns: The walk with each foot and the pelvis carried by its support.
 * When the walk refuses its path, or on `to` when the
 * arrival lies a step above or below the floor the step leaves.
 */
export function HumanSupportStep(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSurface.ISupportStepParams>,
): ReturnType<typeof planWalkResult> {
  const { to, from, onto }: IAutoMovieMotionHumanSurface.ISupportStepParams =
    context.params;

  /** Move the support as a whole, before assigning a material surface. */
  function prepareFrame(prop: string): (t: number) => IAutoMovieRigidTransform {
    const reader: IAutoMovieMotionHumanPropReader = carriers.get(prop)!;
    return (t: number): IAutoMovieRigidTransform => reader.frame(context.offset + t);
  }

  // A material frame is read only when its plant is observed. At planning time
  // later parts of the support's motion may still be unplaced.
  function prepareMaterial(
    prop: string | undefined,
    surface: IHumanSupportStepPlantsSurface | undefined,
    start: number,
  ): IMaterial | undefined {
    if (prop === undefined || surface?.id === undefined) return undefined;
    const reader: IAutoMovieMotionHumanPropReader = carriers.get(prop)!;
    const siteAt: ReturnType<NonNullable<typeof reader.prepareSite>> | undefined =
      reader.prepareSite?.(surface.id);
    const frame: (t: number) => IAutoMovieRigidTransform | null =
      siteAt === undefined
        ? prepareFrame(prop)
        : (t: number): IAutoMovieRigidTransform | null =>
            readSupportObservation(context, siteAt(context.offset + t));
    // A rigid carrier without a site reader uses its own frame at both ends.
    // Never mix a displayed touchdown with a later unmeasured prop origin.
    const fixed: IAutoMovieRigidTransform | undefined =
      context.settled !== true
        ? undefined
        : siteAt === undefined
          ? reader.frame(context.offset + start)
          : { position: surface.origin, rotation: surface.rotation };
    const unturn: IAutoMovieQuaternion | undefined =
      fixed === undefined
        ? undefined
        : AutoMovieEngineQuaternion.inverse(fixed.rotation);
    return {
      point: (t: number, point: IAutoMovieVector3): IAutoMovieVector3 => {
        if (start === t) return point;
        const from: IAutoMovieRigidTransform | null = fixed ?? frame(start);
        if (from === null) return point;
        const to: IAutoMovieRigidTransform | null = frame(t);
        if (to === null) return point;
        return AutoMovieEngineVector3.add(
          to.position,
          AutoMovieEngineQuaternion.rotateVector(
            to.rotation,
            AutoMovieEngineQuaternion.rotateVector(
              unturn ?? AutoMovieEngineQuaternion.inverse(from.rotation),
              AutoMovieEngineVector3.subtract(point, from.position),
            ),
          ),
        );
      },
      turn: (t: number): number => {
        if (start === t) return 0;
        const from: IAutoMovieRigidTransform | null = fixed ?? frame(start);
        if (from === null) return 0;
        const to: IAutoMovieRigidTransform | null = frame(t);
        if (to === null) return 0;
        const inverse: IAutoMovieQuaternion =
          unturn ?? AutoMovieEngineQuaternion.inverse(from.rotation);
        const delta: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
          to.rotation,
          inverse,
        );
        return (2 * Math.atan2(delta.y, delta.w)) / AutoMovieEngineQuaternion.DEG2RAD;
      },
    };
  }

  // A point moved by a support's motion from a second of the step to another;
  // the ground keeps it.
  const prepareMoved: HumanSupportStepPlantsPrepareMoved = (
    prop: string | undefined,
    start: number,
  ): ((end: number, point: IAutoMovieVector3) => IAutoMovieVector3) => {
    if (prop === undefined)
      return (_end: number, point: IAutoMovieVector3): IAutoMovieVector3 =>
        point;
    const frameAt: (t: number) => IAutoMovieRigidTransform = prepareFrame(prop);
    const a: IAutoMovieRigidTransform = frameAt(start);
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      a.rotation,
    );
    return (end: number, point: IAutoMovieVector3): IAutoMovieVector3 => {
      if (start === end) return point;
      const b: IAutoMovieRigidTransform = frameAt(end);
      return AutoMovieEngineVector3.add(
        b.position,
        AutoMovieEngineQuaternion.rotateVector(
          b.rotation,
          AutoMovieEngineQuaternion.rotateVector(
            inverse,
            AutoMovieEngineVector3.subtract(point, a.position),
          ),
        ),
      );
    };
  };

  // How far a support turns about the vertical from a second of the step to
  // another, degrees; the ground does not turn.
  function prepareTurnOf(
    prop: string | undefined,
    start: number,
  ): (end: number) => number {
    if (prop === undefined) return (): number => 0;
    const frameAt: (t: number) => IAutoMovieRigidTransform = prepareFrame(prop);
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      frameAt(start).rotation,
    );
    return (end: number): number => {
      if (start === end) return 0;
      const delta: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        frameAt(end).rotation,
        inverse,
      );
      return (
        (2 * Math.atan2(delta.y, delta.w)) / AutoMovieEngineQuaternion.DEG2RAD
      );
    };
  }

  // The floor gait is planned at the height the entry stands at, lowered
  // to the floor and raised back. Off the ground that is an ankle's height
  // under the entry's standing ankles, where the walk's own stance puts
  // its floor; on the ground it is the ground's declared height, its 0 when
  // none is declared.
  const standing: number =
    (context.entry.feet.left.ankle.y + context.entry.feet.right.ankle.y) / 2 -
    context.body.measure.ankleHeight;
  const ground: IAutoMovieMotionHumanContactWindow.ISupport =
    humanSupportFrameContact(context, "leftFoot");
  const level: number =
    ground.kind === "ground" &&
    Math.abs(standing - (ground.height ?? 0)) < context.body.measure.ankleHeight
      ? (ground.height ?? 0)
      : standing;
  // A support step is level: an arrival above or below the floor the walk
  // leaves by more than a tread's thickness is a step up or down, the
  // swing clearing the edge and landing at the surface's height, which a
  // one-tread climb plans (`climbStairs`).
  const rise: ReturnType<typeof humanSupportStepAdmitRise> = humanSupportStepAdmitRise(to.y - level, onto);
  if (!rise.success) return humanValidationFailure(context, rise.errors);
  // The gait, support motion and displayed surfaces all use the same two bindings.
  const carriers: Map<string, IAutoMovieMotionHumanPropReader> = new Map();
  for (const subject of new Set([from, onto])) {
    if (subject === undefined) continue;
    const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
    if (!binding.success) return binding;
    carriers.set(subject, binding.value);
  }
  const surfaces: ISurfacesContext = {
    offset: context.offset,
    prop: (subject: string): IAutoMovieMotionHumanPropReader => carriers.get(subject)!,
    ...(context.notice === undefined ? {} : { notice: context.notice }),
  };
  const lower: IAutoMovieMotionHumanSupportCarry.ICarry = translate(-level);
  const raise: IAutoMovieMotionHumanSupportCarry.ICarry = translate(level);
  const entry: IAutoMovieMotionHumanEntryState = context.entry;
  // The walk is planned on the support left, so the entry's speed is read
  // against it: a rider standing on a moving tread is at rest on it, and a
  // walk handed the tread's own speed would start as if already walking,
  // its first swing sweeping the toe along the tread.
  const departureFrame: ReturnType<ReturnType<typeof humanSupportFramePrepareAt>> | undefined =
    from === undefined ? undefined : humanSupportFramePrepareAt(
      context,
      { kind: "prop", subject: from },
      (t: number): IAutoMovieResult.ISuccess<IAutoMovieRigidTransform, IAutoMovieMotionError> =>
        ({ success: true, value: carriers.get(from)!.frame(t) }),
    )(context.offset);
  if (departureFrame?.success === false) return { ...departureFrame, value: null };
  const carried: IAutoMovieVector3 = departureFrame?.value.velocity ?? { x: 0, y: 0, z: 0 };
  const lowered: IAutoMovieMotionHumanEntryState = {
    ...entry,
    velocity: {
      ...entry.velocity,
      linear: AutoMovieEngineVector3.subtract(entry.velocity.linear, carried),
    },
    posture: humanSupportCarryPosture(lower, entry.posture),
    pose:
      entry.pose.root === undefined || entry.pose.root === null
        ? entry.pose
        : {
            ...entry.pose,
            root: {
              ...entry.pose.root,
              translation: lower.point(entry.pose.root.translation),
            },
          },
    feet: {
      left: { ...entry.feet.left, ankle: lower.point(entry.feet.left.ankle) },
      right: {
        ...entry.feet.right,
        ankle: lower.point(entry.feet.right.ankle),
      },
    },
  };
  function planned(target: IAutoMovieVector3): ReturnType<typeof planWalkResult> {
    const gait: ReturnType<typeof planWalkResult> = planWalkResult({
      ...context,
      params: { to: lower.point(target) },
      entry: lowered,
    });
    const floor: IAutoMovieMotionHumanActionPlan | null = gait.value;
    if (floor === null) return noHumanMotionValue(gait);
    return {
      ...gait,
      value: {
        ...floor,
        ...transformPosture(floor, (posture: IAutoMovieMotionHumanPosture): IAutoMovieMotionHumanPosture =>
          humanSupportCarryPosture(raise, posture),
        ),
      },
    };
  }
  function touchdowns(plan: IAutoMovieMotionHumanActionPlan): number {
    return Math.max(
      0,
      ...plan.contacts
        .filter(
          (window: IAutoMovieMotionHumanContactWindow): boolean =>
            window.kind === "plant",
        )
        .map(
          (window: IAutoMovieMotionHumanContactWindow): number =>
            window.start * plan.end,
        ),
    );
  }

  // How far the entry's soles sit from the declared surface they stand on,
  // which the feet keep when they arrive on a fixed landing.
  const feet: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
    context.entry.feet.left.ankle,
    context.entry.feet.right.ankle,
  )(0.5);
  const fromSurfaces: ReturnType<typeof prepareSurfaces> | undefined =
    from === undefined ? undefined : prepareSurfaces(surfaces, from);
  const ontoSurfaces: ReturnType<typeof prepareSurfaces> | undefined =
    onto === undefined ? undefined : prepareSurfaces(surfaces, onto);
  const opening: ReturnType<NonNullable<typeof fromSurfaces>> | undefined = fromSurfaces?.(0);
  if (opening?.success === false) return { ...opening, value: null };
  const warnings: IAutoMovieMotionError[] = [...(opening?.warnings ?? [])];
  const settled: number =
    opening === undefined
      ? 0
      : level -
        (opening.value.find((s: IHumanSupportStepPlantsSurface): boolean =>
          humanSupportStepPlantsHolds(s, { ...feet, y: level }),
        )?.origin.y ?? level);
  // Each foot's plants and the support each bears on
  // (`HumanSupportStepPlants.prepareAssign`).
  const assign: ReturnType<typeof humanSupportStepPlantsPrepareAssign> =
    humanSupportStepPlantsPrepareAssign({
      context,
      prepareMoved,
      fromSurfaces,
      opening: opening?.value ?? [],
      ontoSurfaces,
      soles: {
        left: prepareHumanFootSole(context.body, "left"),
        right: prepareHumanFootSole(context.body, "right"),
      },
      level,
      settled,
    });
  // The first touchdown on the support arrived on: from then the feet that
  // follow are placed in the world as the support left stood at that
  // second, so the strides off it keep their planned lengths.
  function arriving(
    plants: IHumanSupportStepPlantsAssigned,
    land: number,
  ): number {
    const down = (plant: IHumanSupportStepPlantsPlant): number => plant.down;
    const arrived = (plant: IHumanSupportStepPlantsPlant): boolean =>
      plant.arrived;
    return Math.min(
      land,
      ...plants.left.filter(arrived).map(down),
      ...plants.right.filter(arrived).map(down),
    );
  }

  // Aim where the arrival point will be when the last foot lands, in the
  // frame of the support left as it stood when the first foot left it.
  let gait: ReturnType<typeof planned> = planned(to);
  if (gait.value === null) return withContactWarnings(noHumanMotionValue(gait), { warnings });
  let walked: IAutoMovieMotionHumanActionPlan = gait.value;
  let land: number = touchdowns(walked);
  let leave: number = land;
  let plants: IHumanSupportStepPlantsAssigned;
  for (let pass: number = 0; ; ++pass) {
    warnings.push(...(gait.warnings ?? []));
    const assigned: ReturnType<typeof assign> = assign(walked, land, leave);
    warnings.push(...(assigned.warnings ?? []));
    if (!assigned.success) {
      const errors: readonly IAutoMovieMotionError[] = [
        ...(gait.success ? [] : gait.errors),
        ...assigned.errors,
      ];
      return { ...assigned, errors, warnings };
    }
    plants = assigned.value;
    // A prefix already ends at the last admitted stride. Do not aim it at
    // the destination that the refused stride would have reached.
    if (!gait.success || pass === 2) break;
    leave = arriving(plants, land);
    gait = planned(prepareMoved(from, leave)(0, prepareMoved(onto, 0)(land, to)));
    if (gait.value === null) return withContactWarnings(noHumanMotionValue(gait), { warnings });
    walked = gait.value;
    land = touchdowns(walked);
  }
  const duration: number = walked.end;
  const fromStart: ReturnType<HumanSupportStepPlantsPrepareMoved> =
    prepareMoved(from, 0);
  const fromStartTurn: (end: number) => number = prepareTurnOf(from, 0);
  const landing: ReturnType<HumanSupportStepPlantsPrepareMoved> =
    prepareMoved(onto, land);
  const landingTurn: (end: number) => number = prepareTurnOf(onto, land);
  const leaveTurn: number = fromStartTurn(leave);

  // Where a planned point is at a second while a plant bears it: on the
  // support left, carried by it from the start; on the support arrived on,
  // its place as the support left stood when the first foot left it, the
  // point the support arrived on brings there as the last foot lands:
  // where it is at touchdown until then, carried by it after.
  function prepareBore(
    plant: IHumanSupportStepPlantsPlant,
    previous: IHumanSupportStepPlantsPlant | undefined,
  ): IBore {
    const down: number = plant.down;
    const site: string | undefined = plant.surface?.id;
    const start: number = plant.window.start * duration;
    const end: number = plant.window.end * duration;
    const gap: number =
      previous === undefined ? 0 : plant.window.start - previous.window.end;
    const material: IMaterial | undefined = prepareMaterial(
      plant.arrived ? onto : from,
      plant.surface,
      down,
    );
    if (!plant.arrived) {
      const turnAtDown: number = site === undefined ? 0 : fromStartTurn(down);
      return {
        plant,
        start,
        end,
        gap,
        borne: (t: number, point: IAutoMovieVector3): IAutoMovieVector3 => {
          const shifted: IAutoMovieVector3 = AutoMovieEngineVector3.add(
            point,
            plant.shift,
          );
          // Meet the deck at touchdown, then travel in that material frame.
          return site === undefined
            ? fromStart(t, shifted)
            : (material?.point(t, fromStart(down, shifted)) ??
                fromStart(down, shifted));
        },
        turned: (t: number): number =>
          site === undefined
            ? fromStartTurn(t)
            : turnAtDown + (material?.turn(t) ?? 0),
      };
    }
    const turnAtDown: number = site === undefined ? 0 : landingTurn(down);
    return {
      plant,
      start,
      end,
      gap,
      borne: (t: number, point: IAutoMovieVector3): IAutoMovieVector3 => {
        const shifted: IAutoMovieVector3 = AutoMovieEngineVector3.add(
          point,
          plant.shift,
        );
        return site === undefined
          ? landing(Math.max(t, down), fromStart(leave, shifted))
          : (material?.point(
                Math.max(t, down),
                landing(down, fromStart(leave, shifted)),
              ) ?? landing(down, fromStart(leave, shifted)));
      },
      turned: (t: number): number =>
        site === undefined
          ? landingTurn(Math.max(t, down)) + leaveTurn
          : turnAtDown +
            leaveTurn +
            (material?.turn(Math.max(t, down)) ?? 0),
    };
  }
  const leftBores: IBore[] = plants.left.map(
    (plant: IHumanSupportStepPlantsPlant, k: number): IBore =>
      prepareBore(plant, plants.left[k - 1]),
  );
  const rightBores: IBore[] = plants.right.map(
    (plant: IHumanSupportStepPlantsPlant, k: number): IBore =>
      prepareBore(plant, plants.right[k - 1]),
  );

  const { share }: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  // One foot's carry at a second: its plant's, or between two plants a
  // minimum-jerk blend from the one it leaves to the one it lands on.
  function carry(
    list: readonly IBore[],
    t: number,
    point: IAutoMovieVector3,
  ): IAutoMovieVector3 {
    if (list.length === 0) return fromStart(t, point);
    const ratio: number = t / duration;
    for (let k: number = 0; k < list.length; ++k) {
      const bore: IBore = list[k]!;
      if (ratio < bore.plant.window.start) {
        if (k === 0) return bore.borne(t, point);
        const before: IBore = list[k - 1]!;
        const weight: number = share(
          (ratio - before.plant.window.end) / bore.gap,
        );
        return AutoMovieEngineVector3.prepareLerp(
          before.borne(t, point),
          bore.borne(t, point),
        )(weight);
      }
      if (ratio < bore.plant.window.end) return bore.borne(t, point);
    }
    return list[list.length - 1]!.borne(t, point);
  }
  // How much a foot bears at a second: fully in a plant, easing to nothing
  // over `EASE` seconds from its plant's edges as it swings.
  function bearing(list: readonly IBore[], t: number): number {
    let nearest: number = Infinity;
    for (const bore of list) {
      if (bore.start <= t && t < bore.end) return 1;
      nearest = Math.min(
        nearest,
        Math.abs(t - bore.start),
        Math.abs(t - bore.end),
      );
    }
    return Math.max(0, 1 - nearest / HUMAN_SUPPORT_STEP_DATA_EASE);
  }
  // The body goes with the feet that bear it: the stance foot's support in
  // single support, both shares in double support, so a stance leg is never
  // stretched by the other foot's support moving.
  function body(t: number, point: IAutoMovieVector3): IAutoMovieVector3 {
    const left: number = bearing(leftBores, t);
    const right: number = bearing(rightBores, t);
    return AutoMovieEngineVector3.prepareLerp(
      carry(leftBores, t, point),
      carry(rightBores, t, point),
    )(left + right === 0 ? 0.5 : right / (left + right));
  }

  // How far a plant's support has turned the foot by a second, and one
  // foot's turn blended between its plants as its carry is.
  function spin(list: readonly IBore[], t: number): number {
    if (list.length === 0) return fromStartTurn(t);
    const ratio: number = t / duration;
    for (let k: number = 0; k < list.length; ++k) {
      const bore: IBore = list[k]!;
      if (ratio < bore.plant.window.start) {
        if (k === 0) return bore.turned(t);
        const before: IBore = list[k - 1]!;
        const weight: number = share(
          (ratio - before.plant.window.end) / bore.gap,
        );
        return (
          before.turned(t) + (bore.turned(t) - before.turned(t)) * weight
        );
      }
      if (ratio < bore.plant.window.end) return bore.turned(t);
    }
    return list[list.length - 1]!.turned(t);
  }

  const turnUp: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(HUMAN_SUPPORT_STEP_DATA_UP);
  const hipsOf: ReturnType<typeof prepareHipJoints> = prepareHipJoints(
    context.body,
  );
  const tips: Record<
    AutoMovieHumanSide,
    ReturnType<typeof prepareHumanMountPushTip>
  > = {
    left: prepareHumanMountPushTip(context.body, "left"),
    right: prepareHumanMountPushTip(context.body, "right"),
  };
  const value: IAutoMovieMotionHumanActionPlan = {
    ...walked,
    contacts: plants.contacts,
    ...transformPosture(walked, (posture, t) => {
      // An arm moves with the body, a leg with its own foot's plants.
      const arm = (
        goal: IAutoMovieHumanLimbGoal | undefined,
      ): IAutoMovieHumanLimbGoal | undefined =>
        goal === undefined
          ? undefined
          : {
              ...goal,
              point: body(t, goal.point),
              bend: body(t, goal.bend),
            };
      const leg = (
        goal: IAutoMovieHumanLimbGoal | undefined,
        list: readonly IBore[],
      ): IAutoMovieHumanLimbGoal | undefined =>
        goal === undefined
          ? undefined
          : {
              ...goal,
              point: carry(list, t, goal.point),
              bend: carry(list, t, goal.bend),
              ...(goal.rotation === undefined
                ? {}
                : {
                    rotation: AutoMovieEngineQuaternion.multiply(
                      turnUp(spin(list, t)),
                      goal.rotation,
                    ),
                  }),
            };
      const leftArm: IAutoMovieHumanLimbGoal | undefined = arm(
        posture.limbs.leftArm,
      );
      const rightArm: IAutoMovieHumanLimbGoal | undefined = arm(
        posture.limbs.rightArm,
      );
      const leftLeg: IAutoMovieHumanLimbGoal | undefined = leg(
        posture.limbs.leftLeg,
        leftBores,
      );
      const rightLeg: IAutoMovieHumanLimbGoal | undefined = leg(
        posture.limbs.rightLeg,
        rightBores,
      );
      const limbs: IAutoMovieMotionHumanPosture["limbs"] = {
        ...(leftArm === undefined ? {} : { leftArm }),
        ...(rightArm === undefined ? {} : { rightArm }),
        ...(leftLeg === undefined ? {} : { leftLeg }),
        ...(rightLeg === undefined ? {} : { rightLeg }),
      };
      // A turning support turns the feet it bears and the body with them.
      const out: IAutoMovieMotionHumanPosture = {
        ...posture,
        root: body(t, posture.root),
        yaw: posture.yaw + (spin(leftBores, t) + spin(rightBores, t)) / 2,
        limbs,
      };
      // A swinging foot, carried onto a support at another height or slid
      // along it, turns its toes down rather than bend its ankle past what
      // a weightless ankle reaches, easing in and out with its plants.
      const leftFree: number = 1 - bearing(leftBores, t);
      const rightFree: number = 1 - bearing(rightBores, t);
      if ((leftLeg !== undefined && leftFree > 0) ||
          (rightLeg !== undefined && rightFree > 0)) {
        const hips: Record<AutoMovieHumanSide, IAutoMovieVector3> = hipsOf(
          out.root,
          humanPostureHeading(out),
          out.joints.hips,
        );
        if (leftLeg !== undefined && leftFree > 0)
          limbs.leftLeg = tips.left(hips.left, leftLeg, leftFree);
        if (rightLeg !== undefined && rightFree > 0)
          limbs.rightLeg = tips.right(hips.right, rightLeg, rightFree);
      }
      return out;
    }),
  };
  return { ...gait, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
