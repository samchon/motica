import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanPlan } from "../../action-preparation/IHumanPlan";
import { prepareFrozen as gymnasticsFlightPrepareFrozen } from "../../airborne-motion/gymnastics-flight/prepareFrozen";
import { humanPostureHeading } from "../../body-kinematics/humanPostureHeading";
import { prepareHumanFloorRest } from "../../body-kinematics/prepareHumanFloorRest";
import { prepareLowerHumanPosture } from "../../body-kinematics/prepareLowerHumanPosture";
import { prepareHumanFootSockets } from "../../foot-support/prepareHumanFootSockets";
import { prepareHumanMaterialContactFloor } from "../../material-contact/posture/prepareHumanMaterialContactFloor";
import type { IMotionIntervalPrepared } from "../../phase-clock/IMotionIntervalPrepared";
import type { IPrepareHumanPostureTrajectoryKnot } from "../../posture-curves/IPrepareHumanPostureTrajectoryKnot";
import { prepareHumanPostureTrajectory } from "../../posture-curves/prepareHumanPostureTrajectory";
import { prepareSocket as prepareSeatSocket } from "../../seated-placement/seated/prepareSocket";
import { prepareStrikingTrunkBones } from "../../striking-body/prepareStrikingTrunkBones";
import type { FloorSeatKind } from "../FloorSeatKind";
import type { IFloorEntryStart } from "../IFloorEntryStart";
import type { IPrepareHumanFloorRestRest } from "../IPrepareHumanFloorRestRest";
import { prepareMotionClock } from "../kneeling/prepareMotionClock";
import { prepareFloorArmClearance } from "../prepareFloorArmClearance";
import { prepareFloorArmSampleCount } from "../prepareFloorArmSampleCount";
import { prepareFloorEntryReference } from "../prepareFloorEntryReference";
import { prepareFloorSeat } from "../prepareFloorSeat";
import { LIE_DOWN_POSES } from "./LIE_DOWN_POSES";
import { isBearingMaterial } from "./isBearingMaterial";
import type { LieDownReleaseRelease } from "./LieDownReleaseRelease";
import { lieDownBlend } from "./lieDownBlend";
import { lieDownFeetBones } from "./lieDownFeetBones";
import { lieDownKeys } from "./lieDownKeys";
import { lieDownRollSide } from "./lieDownRollSide";
import type { IStage } from "./motion-human-lie-down/IStage";
import type { IStanding } from "./motion-human-lie-down/IStanding";
import { prepareLieDownBearing } from "./prepareLieDownBearing";
import { prepareLieDownContacts } from "./prepareLieDownContacts";
import { prepareLieDownHips } from "./prepareLieDownHips";
import { prepareLieDownPelvis } from "./prepareLieDownPelvis";
import { prepareLieDownPins } from "./prepareLieDownPins";
import { prepareLieDownPosedAt } from "./prepareLieDownPosedAt";
import { prepareLieDownRelease } from "./prepareLieDownRelease";
import { prepareLieDownShift } from "./prepareLieDownShift";
import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";

/**
 * The base plan of a lie down onto the floor (`AutoMovieMotionHumanBase.lieDown`):
 * from the entry through the route's floor postures at their instants, the
 * last held to the act's end.
 *
 * Each posture is a set of joint angles and a whole-body tilt
 * (`lieDownPoses.POSES`), passed through in joint space on minimum-jerk
 * progress between the instants. At every second the body rests on the floor:
 * the root's height puts the lowest collider on it (`prepareHumanFloorRest`).
 * Entered standing, the feet keep their place while the body goes down to the
 * route's first posture: the mean of their bearing soles gives the root path
 * and each foot is fitted to its own stationary socket; the pelvis then stays
 * over the first landing, or its entry place when already on the floor
 * (`floorEntry`). Rolling from supine onto a side turns about the long axis
 * with the dependent heel fixed horizontally. A folded sitting folds its legs
 * over the last stage (`floorSeat`). The plan ends lying, or seated for a
 * sitting position.
 * Parameter context: The occurrence's context.
 * Parameter props: The phases, the start and the route.
 * Returns: The base plan.
 * `parameter` on `route` for an empty route or one ending in a posture on the
 * way, `base` as `floorEntry.start` refuses the entry.
 */
export function motionHumanLieDown<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.ILieDown<Instant>,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const last: IAutoMovieMotionHumanBase.FloorPosture | undefined =
    props.route.at(-1)?.posture;
  if (
    last === undefined ||
    last === "sit" ||
    last === "kneel" ||
    last === "quadruped"
  )
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "route",
      value: last ?? "empty",
      feasible: null,
      reason:
        last === undefined
          ? "a lie down passes through at least one floor posture"
          : `a lie down ends lying or sitting, not in the ${last} posture on the way`,
      fix: "end the route in a lying or sitting position",
    }]);
  const position: IAutoMovieMotionHumanLieDown.Position =
    last as IAutoMovieMotionHumanLieDown.Position;
  const clock: IAutoMovieMotionClock = props.phases.clock;
  const end: number = props.phases.end;

  // Entered standing, the body goes down the route; entered on the knees or
  // crouched over the hands, from the posture the entry displays
  // (`floorEntry`).
  const opening: ReturnType<typeof prepareFloorEntryReference> = prepareFloorEntryReference(context, "lieDown", "hips");
  if (!opening.success) return opening;
  const { standing, entered }: IFloorEntryStart = opening.value;
  const folds: FloorSeatKind | undefined =
    position === "sitCrossed"
      ? "crossed"
      : position === "sitSide"
        ? "side"
        : undefined;
  const stoodPose: IAutoMovieMotionHumanPosture =
    entered ?? gymnasticsFlightPrepareFrozen(body)(standing);
  const keys: IAutoMovieMotionHumanLieDown.IPose[] = lieDownKeys({
    entered,
    stoodPose,
    // Each stage's name resolved once, where the route enters.
    route: props.route.map(
      (
        s: IAutoMovieMotionHumanBase.IFloorStage<Instant>,
      ): IAutoMovieMotionHumanLieDown.IPose => LIE_DOWN_POSES[s.posture],
    ),
  });
  const blend: ((weight: number) => IAutoMovieMotionHumanPosture["joints"])[] =
    lieDownBlend({ keys });
  const lastStage: number = blend.length - 1;

  // The pelvis's place over the floor, kept as the body goes down.
  const hips: IAutoMovieVector3 = prepareLieDownHips({ body })(
    entered ?? standing,
  );
  const hipsRest: IAutoMovieVector3 =
    body.rest[AutoMovieEngineBoneIndex.hips]!;
  const lower: (
    posture: IAutoMovieMotionHumanPosture,
  ) => IAutoMovieMotionHumanPosture = prepareLowerHumanPosture(body)();
  const rest: (
    posture: IAutoMovieMotionHumanPosture,
    projection?: IAutoMovieMotionHumanPosture.Projection,
  ) => IPrepareHumanFloorRestRest = prepareHumanFloorRest(body);
  function floor(posture: IAutoMovieMotionHumanPosture): number {
    return rest({ ...posture, limbs: {} }).floor;
  }
  const folded: ReturnType<typeof prepareFloorSeat> | undefined =
    folds === undefined ? undefined : prepareFloorSeat(body, folds);
  const firstSeat: boolean = props.route[0]?.posture === "sit";
  const seatMaterial: ReturnType<typeof prepareHumanMaterialContactFloor> | undefined = firstSeat
    ? prepareHumanMaterialContactFloor(body, ["hips"])
    : undefined;

  // Entered standing, the feet stay where they stood while the body goes
  // down to the route's first posture: the root moves so the bearing sockets
  // keep their place, and the pelvis then stays where that first stage set it
  // down.
  const feetBones: readonly AutoMovieHumanoidBone[] = lieDownFeetBones({
    body,
  });
  const readFeet: (
    posture: IAutoMovieMotionHumanPosture,
    projection?: IAutoMovieMotionHumanPosture.Projection,
  ) => IAutoMovieResolvedBones = prepareStrikingTrunkBones(body, feetBones);
  const rollSide: AutoMovieHumanSide | undefined = lieDownRollSide({
    position,
  });
  const posed: ((ratio: number) => IAutoMovieMotionHumanPosture)[] = blend.map(
    (
      blended: (weight: number) => IAutoMovieMotionHumanPosture["joints"],
      i: number,
    ): ((ratio: number) => IAutoMovieMotionHumanPosture) =>
      prepareLieDownPosedAt({
        standing,
        from: keys[i]!,
        to: keys[i + 1]!,
        rollSide: i === lastStage ? rollSide : undefined,
        blend: blended,
      }),
  );

  // What a standing entry's feet keep: each foot bears on the socket lowest at
  // the first stage's end, chosen once so the held point never switches.
  function prepareStanding(): IStanding {
    const first: (ratio: number) => IAutoMovieMotionHumanPosture = posed[0]!;
    const start: IAutoMovieMotionHumanPosture = first(0);
    const landing: IAutoMovieMotionHumanPosture = first(1);
    const landingFeet: IAutoMovieResolvedBones = readFeet(landing);
    const pelvis: ReturnType<typeof prepareLieDownPelvis> =
      prepareLieDownPelvis({
        bearing: prepareLieDownBearing({ body })(landingFeet),
        body,
      });
    return {
      pelvis,
      shift: prepareLieDownShift({ stood: pelvis(start, readFeet(start)) }),
      landed: pelvis(landing, landingFeet),
      // Entered standing, the entry's root height decays to the rest over the
      // first stage (an inertialized offset, Bollo 2018).
      offset: stoodPose.root.y - floor(start),
      plants: prepareLieDownPins({
        body,
        standing: readFeet(stoodPose),
        landing: landingFeet,
      }),
    };
  }
  const feet: IStanding | undefined =
    entered === null ? prepareStanding() : undefined;
  const settledShift: IAutoMovieVector3 =
    feet === undefined ? { x: 0, y: 0, z: 0 } : feet.shift(feet.landed);

  // A posed key over the pelvis's place, resting on the floor.
  function rooted(
    posture: IAutoMovieMotionHumanPosture,
    moved: IAutoMovieVector3,
    raised: number,
  ): IAutoMovieMotionHumanPosture {
    const offset: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      humanPostureHeading(posture),
      hipsRest,
    );
    return {
      ...posture,
      root: {
        x: hips.x - offset.x + moved.x,
        y: floor(posture) + raised,
        z: hips.z - offset.z + moved.z,
      },
    };
  }
  // A side's heel of a posture (`rollSide`'s first sole socket).
  function prepareRollHeel(
    side: AutoMovieHumanSide,
  ): (posture: IAutoMovieMotionHumanPosture) => IAutoMovieVector3 {
    const sockets: ReturnType<typeof prepareHumanFootSockets> =
      prepareHumanFootSockets(body, side);
    return (posture: IAutoMovieMotionHumanPosture): IAutoMovieVector3 =>
      sockets(readFeet(posture))[0]!.point;
  }
  // During the roll the lower heel bears along with the trunk; turning
  // about the pelvis alone would drag that heel across the ground.
  function prepareRolled(
    heelOf: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieVector3,
    read: (ratio: number) => IAutoMovieMotionHumanPosture,
    rollHeel: IAutoMovieVector3,
  ): (ratio: number) => IAutoMovieMotionHumanPosture {
    return (ratio: number): IAutoMovieMotionHumanPosture => {
      const rested: IAutoMovieMotionHumanPosture = rooted(
        read(ratio),
        settledShift,
        0,
      );
      const heel: IAutoMovieVector3 = heelOf(rested);
      return {
        ...rested,
        root: {
          x: rested.root.x + rollHeel.x - heel.x,
          y: rested.root.y,
          z: rested.root.z + rollHeel.z - heel.z,
        },
      };
    };
  }
  // The first stage of a standing entry, each foot pinned.
  function prepareDescending(
    read: (ratio: number) => IAutoMovieMotionHumanPosture,
    { pelvis, shift, offset, plants }: IStanding,
  ): (ratio: number) => IAutoMovieMotionHumanPosture {
    let seatedAdjustment: number = 0;
    if (seatMaterial !== undefined) {
      const arrival: IAutoMovieMotionHumanPosture = read(1);
      const grounded: IAutoMovieMotionHumanPosture = rooted(arrival, shift(pelvis(arrival, readFeet(arrival))), 0);
      seatedAdjustment = -(seatMaterial(grounded, 0)?.clearance ?? prepareSeatSocket(body)(grounded).y);
    }
    return (ratio: number): IAutoMovieMotionHumanPosture => {
      if (ratio <= 0) return stoodPose;
      const posture: IAutoMovieMotionHumanPosture = read(ratio);
      const current: IAutoMovieResolvedBones = readFeet(posture);
      return lower(
        plants(
          rooted(
            posture,
            shift(pelvis(posture, current)),
            (1 - minimumJerk.share(ratio)) * offset + ratio * seatedAdjustment,
          ),
          current,
        ),
      );
    };
  }
  const minimumJerk: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  // Each stage's raw route key placed on the floor. The last of a lateral lie
  // rolls on the heel the stage before it ends with.
  const rollHeel: ((posture: IAutoMovieMotionHumanPosture) => IAutoMovieVector3) | undefined =
    rollSide === undefined ? undefined : prepareRollHeel(rollSide);
  const placed: ((ratio: number) => IAutoMovieMotionHumanPosture)[] = [];
  posed.forEach(
    (
      read: (ratio: number) => IAutoMovieMotionHumanPosture,
      i: number,
    ): void => {
      placed.push(
        i === 0 && feet !== undefined
          ? prepareDescending(read, feet)
          : i === lastStage && rollHeel !== undefined
            ? prepareRolled(
                rollHeel,
                read,
                rollHeel(i === 0 ? stoodPose : placed[i - 1]!(1)),
              )
            : (ratio: number): IAutoMovieMotionHumanPosture =>
                rooted(read(ratio), settledShift, 0),
      );
    },
  );
  const unloadFeet: boolean =
    firstSeat && props.route[1]?.posture === "supine";
  const release: LieDownReleaseRelease | undefined =
    feet === undefined || placed.length < 2
      ? undefined
      : prepareLieDownRelease({
          body,
          from: placed[0]!(1),
          to: placed[1]!(1),
          unloadFeet,
        });
  // Each key-to-key blend at a weight, as the posture reads it.
  const keyed: ((weight: number) => IAutoMovieMotionHumanPosture)[] =
    placed.map(
      (
        read: (ratio: number) => IAutoMovieMotionHumanPosture,
        i: number,
      ): ((weight: number) => IAutoMovieMotionHumanPosture) =>
        release !== undefined && i === 1 ? release : read,
    );
  const arms: ((weight: number) => IAutoMovieMotionHumanPosture)[] =
    prepareFloorArmClearance(body, keyed);

  // Each stage is a posture trajectory through its exact postures at evenly
  // spaced times, as many as keep every arm within the audit's allowance
  // between two of them (`prepareFloorArmRoomCount`), at rest at both ends as
  // the stage's minimum-jerk progress is.
  const counted: ReturnType<typeof prepareFloorArmSampleCount> =
    prepareFloorArmSampleCount(body);
  const bakeRelease: ReturnType<typeof gymnasticsFlightPrepareFrozen> | undefined =
    release !== undefined && unloadFeet
      ? gymnasticsFlightPrepareFrozen(body)
      : undefined;
  function prepareStage(
    from: string,
    to: string,
    read: (weight: number) => IAutoMovieMotionHumanPosture,
    armed: (weight: number) => IAutoMovieMotionHumanPosture,
    fold: ReturnType<typeof prepareFloorSeat> | undefined,
    bake: typeof bakeRelease,
  ): IStage {
    const start: number = clock.time(from);
    const stop: number = clock.time(to);
    const progress: IMotionIntervalPrepared = prepareMotionClock(
      clock,
      from,
      to,
    );
    const n: number = stop > start ? counted(read(0), read(1)) : 0;
    const knots: IPrepareHumanPostureTrajectoryKnot[] = [];
    for (let j: number = 0; j <= n; j++) {
      const t: number = n === 0 ? start : start + ((stop - start) * j) / n;
      // The stage's exact posture, every constraint solved: the floor rest,
      // the feet's pins, the rolling heel, each arm's room and a folded
      // sitting's legs. It is read only at the stage's knots.
      const ratio: number = progress.progress(t);
      const rested: IAutoMovieMotionHumanPosture = armed(ratio);
      const pose: IAutoMovieMotionHumanPosture =
        fold === undefined || ratio <= 0 ? rested : fold(rested, ratio);
      knots.push({
        time: t,
        posture:
          bake === undefined || ratio <= 0 || ratio >= 1 ? pose : bake(pose),
      });
    }
    return { start, read: prepareHumanPostureTrajectory(knots) };
  }
  const stages: IStage[] = props.route.map(
    (s: IAutoMovieMotionHumanBase.IFloorStage<Instant>, i: number): IStage =>
      prepareStage(
        i === 0 ? props.start : props.route[i - 1]!.time,
        s.time,
        keyed[i]!,
        arms[i]!,
        i === lastStage ? folded : undefined,
        i === 1 ? bakeRelease : undefined,
      ),
  );
  // A clock states no order of the instants a route names, so each stage is
  // searched by the least start from it on: the last stage whose least start has
  // come is the last whose own start has.
  const least: number[] = new Array(stages.length);
  let nextStart: number = Infinity;
  for (let index: number = stages.length - 1; index >= 0; --index) {
    nextStart = Math.min(nextStart, stages[index]!.start);
    least[index] = nextStart;
  }
  const after: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareFirstAfter(
      stages.length,
      (i: number): number => least[i]!,
    );
  function posture(t: number): IAutoMovieMotionHumanPosture {
    const held: number = Math.min(end, Math.max(0, t));
    return stages[Math.max(0, after(held) - 1)]!.read(held);
  }
  const arrived: number = clock.time(props.route.at(-1)!.time);
  const settled: number = arrived / end;
  const sitting: boolean = position.startsWith("sit");
  const contacts: IAutoMovieMotionHumanContactWindow[] = prepareLieDownContacts(
    { body, position, sitting, settled },
  )(posture(arrived));
  if (entered === null) {
    const landed: number = clock.time(props.route[0]!.time);
    const released: number = landed / end;
    for (const part of ["leftFoot", "rightFoot"] as const)
      contacts.push({
        part,
        kind: "pivot",
        start: 0,
        end: released,
        support: { kind: "ground" },
      });
    // The seat first bears at the landing key, after which the body rolls
    // off it. Its instantaneous window gives that key's physical witness.
    const seat: IAutoMovieMotionHumanContactWindow.IMaterial | undefined = seatMaterial?.(posture(landed), 0);
    if (isBearingMaterial(seat))
      contacts.push({
        part: "seat",
        kind: "seat",
        start: released,
        end: released,
        support: { kind: "ground" },
        material: seat,
      });
  }
  // Side sitting leans on the left hand.
  if (folds === "side")
    contacts.push({
      part: "leftHand",
      kind: "plant",
      start: settled,
      end: 1,
      support: { kind: "ground" },
    });
  const value: IHumanPlan = {
    end,
    events: [],
    contacts,
    posture,
    // Down on the floor the body lies; a lie that stops sitting up is seated.
    base: sitting ? { kind: "seated" } : { kind: "lying" },
  };
  return { ...opening, value };
}
