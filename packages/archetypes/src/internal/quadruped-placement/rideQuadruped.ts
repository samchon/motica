import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedFooting } from "../../animals/AutoMovieArchetypeQuadrupedFooting";
import { AutoMovieArchetypeQuadrupedGait } from "../../animals/AutoMovieArchetypeQuadrupedGait";
import type { AutoMovieArchetypeQuadrupedLameness } from "../../animals/AutoMovieArchetypeQuadrupedLameness";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import type { AutoMovieArchetypeTrajectory } from "../../core/AutoMovieArchetypeTrajectory";
import type { IEquinePitchTilt } from "../equine-body-placement/IEquinePitchTilt";
import { crossingEquineLateral } from "../equine-body-placement/crossingEquineLateral";
import { prepareAtEquinePitch } from "../equine-body-placement/prepareAtEquinePitch";
import { prepareHeadingEquineLateral } from "../equine-body-placement/prepareHeadingEquineLateral";
import { prepareLeanEquinePitch } from "../equine-body-placement/prepareLeanEquinePitch";
import { preparePlaceEquinePitch } from "../equine-body-placement/preparePlaceEquinePitch";
import { prepareQuadrupedLamenessArchetype } from "../equine-body-placement/prepareQuadrupedLamenessArchetype";
import { shiftEquinePitch } from "../equine-body-placement/shiftEquinePitch";
import type { IEquineFlightClockClock } from "../equine-flight/IEquineFlightClockClock";
import type { IEquineJumpFlight } from "../equine-flight/IEquineJumpFlight";
import type { IEquineJumpRequest } from "../equine-flight/IEquineJumpRequest";
import type { IEquineJumpTrial } from "../equine-flight/IEquineJumpTrial";
import { holdsEquineJump } from "../equine-flight/holdsEquineJump";
import { ofEquineFlightClock } from "../equine-flight/ofEquineFlightClock";
import { planEquineFlight } from "../equine-flight/planEquineFlight";
import { trialEquineFlight } from "../equine-flight/trialEquineFlight";
import type { IEquineFootworkInstant } from "../equine-footing/IEquineFootworkInstant";
import type { IEquineFootworkPlan } from "../equine-footing/IEquineFootworkPlan";
import type { IEquineRideTerrainTerrain } from "../equine-footing/IEquineRideTerrainTerrain";
import type { IEquineTuckFores } from "../equine-footing/IEquineTuckFores";
import { foresEquineTuck } from "../equine-footing/foresEquineTuck";
import { prepareEquineRideTerrain } from "../equine-footing/prepareEquineRideTerrain";
import { prepareSitEquineFootwork } from "../equine-footing/prepareSitEquineFootwork";
import { prepareWeightEquineTuck } from "../equine-footing/prepareWeightEquineTuck";
import type { IQuadrupedTailFollow } from "../quadruped-anatomy/IQuadrupedTailFollow";
import { followQuadrupedTail as quadrupedTailFollow } from "../quadruped-anatomy/followQuadrupedTail";
import { prepareNodQuadrupedMotionArchetype } from "../quadruped-anatomy/prepareNodQuadrupedMotionArchetype";
import { readQuadrupedJoints } from "../quadruped-anatomy/readQuadrupedJoints";
import type { IQuadrupedStridePlanMoved } from "../quadruped-gait/IQuadrupedStridePlanMoved";
import type { IQuadrupedStridePlanPlan } from "../quadruped-gait/IQuadrupedStridePlanPlan";
import type { IQuadrupedStridePlanPreparedStride } from "../quadruped-gait/IQuadrupedStridePlanPreparedStride";
import type { IQuadrupedStridePlanStride } from "../quadruped-gait/IQuadrupedStridePlanStride";
import type { IQuadrupedTimedCuesCued } from "../quadruped-gait/IQuadrupedTimedCuesCued";
import type { IQuadrupedTimedRouteRoute } from "../quadruped-gait/IQuadrupedTimedRouteRoute";
import { admitQuadrupedLocomotionArchetype } from "../quadruped-gait/admitQuadrupedLocomotionArchetype";
import { buildQuadrupedStridePlan } from "../quadruped-gait/buildQuadrupedStridePlan";
import { calledQuadrupedChange } from "../quadruped-gait/calledQuadrupedChange";
import { departureQuadrupedHoofTrack as quadrupedHoofTrackDeparture } from "../quadruped-gait/departureQuadrupedHoofTrack";
import { eventsQuadrupedStridePlan } from "../quadruped-gait/eventsQuadrupedStridePlan";
import { ofQuadrupedGaitArchetype } from "../quadruped-gait/ofQuadrupedGaitArchetype";
import { ofQuadrupedTimedRoute as quadrupedTimedRouteOf } from "../quadruped-gait/ofQuadrupedTimedRoute";
import { prepareCrossingsQuadrupedPoleSwing } from "../quadruped-gait/prepareCrossingsQuadrupedPoleSwing";
import { prepareQuadrupedSwingGoal as quadrupedSwingGoalPrepare } from "../quadruped-gait/prepareQuadrupedSwingGoal";
import { rangeQuadrupedGaitArchetype } from "../quadruped-gait/rangeQuadrupedGaitArchetype";
import { stancesQuadrupedHoofTrack } from "../quadruped-gait/stancesQuadrupedHoofTrack";
import { alongRideArchetype } from "../trajectory/alongRideArchetype";
import { bankedTrajectoryArchetype } from "../trajectory/bankedTrajectoryArchetype";
import { leanTrajectoryArchetype } from "../trajectory/leanTrajectoryArchetype";
import type { IQuadrupedRideClockClock } from "./IQuadrupedRideClockClock";
import type { IPreparedQuadrupedTail } from "./IPreparedQuadrupedTail";
import type { IQuadrupedRidePoseGoal } from "./IQuadrupedRidePoseGoal";
import { admitQuadrupedCarriage } from "./admitQuadrupedCarriage";
import { admitQuadrupedRecord } from "./admitQuadrupedRecord";
import { admitQuadrupedRideAdmission } from "./admitQuadrupedRideAdmission";
import { createQuadrupedRideClock } from "./createQuadrupedRideClock";
import { legIndexQuadrupedRideAdmission } from "./legIndexQuadrupedRideAdmission";
import { prepareQuadrupedRidePose } from "./prepareQuadrupedRidePose";
import { refuseQuadrupedReach } from "./refuseQuadrupedReach";

/**
 * A quadruped going along a trajectory: its root on the path, its trunk rising and
 * falling and its head nodding with the stride, its four limbs stepping in the
 * gait's order, and its gait and lead changing with the speed or as the
 * trajectory's legs name them. Every kind is ridden by this one function, from its
 * species' data (`createQuadruped.species`).
 *
 * The stride's timing is the selected declared table's
 * (`AutoMovieArchetypeQuadrupedGait.timing`) at the trajectory's speed and the
 * animal's withers height, shifted by its normalized `tempo`. The source owner
 * distinguishes observed, derived and authored clocks; absolute clocks stay
 * unscaled, otherwise the table's dynamic-similarity assumption is provisional
 * as `AutoMovieArchetypeQuadrupedGait.scale` states. Each foot lands at its
 * phase of the stride, stays planted for the duty factor's share of it while
 * the body passes over, then swings forward, lifted clear of the ground and of
 * any authored pole its hoof crosses, with its carpus or hock folded; a gait
 * that states its swing height by landmark
 * (`IAutoMovieGaitTable.IGait.elevation`) lifts the toe to that point of
 * the cannon. A planted foot stays at its recorded world footprint on level
 * straight and curved legs, including signed backing and gait changes. A route
 * pause holds the hoof clock and emits no new touchdown inside its stationary
 * interval. The ride adds an instant for every landing, `leftForeOn`,
 * `rightHindOn` and so on, which a rider's rising trot or a walker's step
 * beside the animal locks to. The tack rides the trunk, so `frame("seat",
 * seconds)` is the moving support a rider sits on and `frame("hitch", seconds)`
 * the one a cart is drawn from; the species' nodding parts turn with the head.
 * A trajectory's `tailFollow` swings the tail behind the hindquarters' displayed
 * motion, the travel with the trunk's bob and the pelvis's turn
 * (`QuadrupedTail.follow`).
 *
 * The gait of each stride is the one a trajectory leg names, else the one `gait`
 * names, else the one the speed calls for at the species' change points
 * (`QuadrupedChange`), going up above a change point by the species' hysteresis
 * and coming down below it by as much, so a speed hovering at the boundary does
 * not flip the gait every stride. A change is decided at the left fore's
 * landing, the stride's start, and takes the next stride: each foot's landing
 * moves from the old gait's phase to the new one's, so a planted foot stays
 * planted, and the ride names `gait:<from>-<to>` there. A leg may name a `lead`
 * for a leaded gait, whose right lead mirrors the left; a change of lead is a
 * flying change, taken the same way and named `lead:<from>-<to>`.
 *
 * A leg's `equineFootwork` names a horse's technique
 * (`EquineFootwork.Technique`). A lateral figure turns the body off the travel
 * heading (`EquineLateral`), each planted hoof then centred between its neutral
 * points at landing and release; a jump moves the takeoff stride's landings,
 * holds the hoof clock through a ballistic flight and lifts the body over the
 * authored obstacles (`EquineJump`), naming `jumpApproach`, `jumpTakeoff`
 * (final hind liftoff), `jumpLanding` (first fore landing) and `jumpRecovery`;
 * a baulk names `baulkStop` and `baulkSettle` at its halt.
 *
 * Requested gaits and speeds are admitted before timing is read
 * (`QuadrupedRideAdmission`). Virtual landing clocks use the trajectory boundary's
 * state while their spatial samples remain held by the original plan. An
 * explicit standing departure starts with all four neutral hoof anchors, each
 * releasing for the first gait swing without a virtual pre-roll touchdown. An
 * optional authoring table is admitted and copied before planning; it supplies
 * only this ride's clocks and pose ranges.
 *
 * Limb roots remain fixed in their parent's local frame. Four unchanged foot
 * goals and cylinder/capsule soles constrain one body-root height; the gait's
 * bob is its soft preference, while the horizontal trajectory is kept. The shared
 * generic FK must reproduce every solved origin and endpoint.
 * @param animal The animal, as `createQuadruped` or its kind's producer builds
 * it.
 * @param route The trajectory its root follows, or a planned trajectory such as a timed
 * one (`AutoMovieArchetypeTrajectory.timed`), ridden as one leg whose strides
 * take the gait its speed calls for, or a planned trajectory with named-gait cues
 * (`AutoMovieArchetypeQuadruped.IRideCued`) whose cued intervals take the named gait; a leg may
 * name the `gait`, the `lead` and an equine technique.
 * @param gait The gait of every stride whose leg names none; absent, the speed
 * chooses it.
 * @param table Optional admitted authoring table, replacing only this ride's
 * gait data.
 * @returns The admitted ride or findings on the animal, trajectory or gait.
 *   Each sample reports unreachable footholds through its articulation,
 *   including when a contact frame is requested before the model.
 */
export function rideQuadruped<Affordance extends string, D extends string>(
  animal: AutoMovieArchetype<
    Affordance,
    D | AutoMovieArchetypeQuadrupedBody.Dimension
  >,
  route:
    | AutoMovieArchetypeQuadruped.IRideTrajectory
    | AutoMovieArchetypeTrajectory.IPlan
    | IQuadrupedTimedCuesCued,
  gait?: AutoMovieArchetypeQuadrupedGait.Gait,
  table?: AutoMovieArchetypeQuadrupedGait.ITable,
): AutoMovieArchetype.IAdmission<
  AutoMovieArchetypeRide.IRide<Affordance, D | AutoMovieArchetypeQuadrupedBody.Dimension>
> {
  /**
   * Keep the source dimensions and the solver's quadruped size.
   */
  type Dimension = D | AutoMovieArchetypeQuadrupedBody.Dimension;
  /**
   * The pose function the ride reads.
   */
  type Posed = (
    state: AutoMovieArchetypeTrajectory.IState,
    seconds: number,
  ) => AutoMovieArchetypeRide.IPose<Affordance, Dimension>;
  /**
   * One assembled stride plan, its clock, instants and pose function.
   */
  interface IAssembly {
    /**
     * The clock, with any hold.
     */
    clock: IQuadrupedRideClockClock;
    /**
     * The stride plan.
     */
    strides: IQuadrupedStridePlanPlan;
    /**
     * The pose function.
     */
    posed: Posed;
    /**
     * The instants the ride adds.
     */
    instants: readonly IEquineFootworkInstant[];
  }
  /**
   * What the body is asked for at one second, before any geometry is solved.
   */
  interface IDemand {
    /**
     * The displayed placement.
     */
    placement: IAutoMovieTransform;
    /**
     * The four footprint goals.
     */
    aims: Readonly<
      Record<AutoMovieArchetypeQuadrupedBody.Limb, IQuadrupedRidePoseGoal>
    > | null;
    /**
     * The neck's nod, degrees.
     */
    nod: number;
    /**
     * How far the trunk sinks below its neutral height, metres.
     */
    sink: number;
  }
  /**
   * What carries the body at a second before any limb is read.
   */
  interface ICarriage {
    /**
     * The stride clock's phase.
     */
    phase: number;
    /**
     * The displayed placement.
     */
    placement: IAutoMovieTransform;
    /**
     * The trajectory state with the displayed placement.
     */
    current: AutoMovieArchetypeTrajectory.IState;
    /**
     * How far the trunk sinks below its neutral height, metres.
     */
    sink: number;
    /**
     * The neck's nod, degrees.
     */
    nod: number;
  }
  interface ITrunkGait {
    minimum: number;
    bob: number;
    beats: number;
    support: boolean;
    left: (phase: number) => number;
    right: (phase: number) => number;
  }

  const record = admitQuadrupedRecord(animal);
  if (!record.success) return record;
  const source: AutoMovieArchetypeQuadruped.ISpecies = record.value.species;
  const locomotion: ReturnType<typeof admitQuadrupedLocomotionArchetype> | undefined =
    table === undefined ? undefined : admitQuadrupedLocomotionArchetype(table);
  if (locomotion?.success === false) return locomotion;
  const species: AutoMovieArchetypeQuadruped.ISpecies =
    locomotion === undefined ? source : { ...source, table: locomotion.value };
  const dimensions: Readonly<
    Partial<Record<AutoMovieArchetypeQuadrupedBody.Dimension, number>>
  > = animal.dimensions;
  const tempo: number = dimensions.tempo ?? 0;
  const withers: number = dimensions.withersHeight!;
  const carriage = admitQuadrupedCarriage(animal, species);
  if (!carriage.success) return carriage;
  const rig: ReturnType<typeof readQuadrupedJoints> =
    readQuadrupedJoints(animal);
  const routed = quadrupedTimedRouteOf(species, route, withers, gait);
  if (!routed.success) return routed;
  const { plan, trajectory, holds }: IQuadrupedTimedRouteRoute = routed.value;
  const departed = quadrupedHoofTrackDeparture(
      plan,
      trajectory.startFromStanding,
      species.archetype,
    );
  const admission = admitQuadrupedRideAdmission(
    species,
    trajectory,
    plan,
    gait,
    tempo,
    withers,
    rig,
    dimensions,
  );
  const warnings: IAutoMovieArchetypeError[] = [
    ...(locomotion?.warnings ?? []), ...(routed.warnings ?? []), ...(departed.warnings ?? []), ...(admission.warnings ?? []),
  ];
  if (!departed.success || !admission.success)
    return {
      success: false, value: null,
      errors: [...(!departed.success ? departed.errors : []), ...(!admission.success ? admission.errors : [])],
      warnings,
    };
  const departure: AutoMovieArchetypeTrajectory.IState | undefined = departed.value;
  const posing = prepareQuadrupedRidePose(animal, carriage.value, rig);
  if (!posing.success) return { ...posing, warnings };
  const pose = posing.value;
  const surface = prepareEquineRideTerrain(
      animal,
      species,
      trajectory,
      plan,
      gait,
      rig,
      route.kind !== "plan" && route.kind !== "cued",
      carriage.value,
    );
  warnings.push(...(surface.warnings ?? []));
  if (!surface.success) return { ...surface, warnings };
  const terrain: IEquineRideTerrainTerrain<Affordance, Dimension> = surface.value;
  const footwork: IEquineFootworkPlan = terrain.footwork;
  const sit: (t: number) => number = prepareSitEquineFootwork(footwork);
  const tuckWeight: ReturnType<typeof prepareWeightEquineTuck> =
    prepareWeightEquineTuck();
  const heading: (t: number) => number = prepareHeadingEquineLateral(
    footwork.lateral,
  );
  const ground: AutoMovieArchetypeQuadrupedFooting.IPlan | undefined =
    terrain.ground;

  /**
   * Choose the next stride from the current route state or explicit footwork.
   */
  function decide(
    state: AutoMovieArchetypeTrajectory.IState,
    from: IQuadrupedStridePlanStride,
  ): IQuadrupedStridePlanStride {
    const index: number = legIndexQuadrupedRideAdmission(plan, state.distance);
    const leg: AutoMovieArchetypeQuadruped.IRideLeg = trajectory.legs[index]!;
    if (footwork.backing.has(index))
      return { gait: "walk", lead: "left", reinBack: true };
    return {
      gait:
        leg.gait ??
        gait ??
        calledQuadrupedChange(
          species,
          state.speed,
          from.gait,
          dimensions,
          rig.limbs.leftHind[0]!.y,
        ),
      lead: leg.lead ?? "left",
    };
  }

  const slowest: AutoMovieArchetypeQuadrupedGait.Gait = species.table.order[0]!;
  const fastest: AutoMovieArchetypeQuadrupedGait.Gait =
    species.table.order[species.table.order.length - 1]!;
  const initial: IQuadrupedStridePlanStride = {
    gait: gait ?? slowest,
    lead: "left",
  };
  const worldAnchors: boolean =
    plan.bends.length > 0 ||
    departure !== undefined ||
    footwork.lateral.length > 0 ||
    footwork.jump !== undefined ||
    trajectory.lean !== undefined ||
    trajectory.lameness !== undefined;
  const lameness: AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedLameness.Offset | undefined> =
    prepareQuadrupedLamenessArchetype(
      species.archetype,
      trajectory.lameness,
      trajectory.legs,
      gait ?? fastest,
      animal.parts,
      rig.limbs,
    );
  warnings.push(...(lameness.warnings ?? []));
  if (!lameness.success) return { ...lameness, warnings };
  const limp: AutoMovieArchetypeQuadrupedLameness.Offset | undefined = lameness.value;
  const tucks: IEquineTuckFores = foresEquineTuck(rig.limbs, withers);

  /**
   * Assemble the stride plan, instants and pose function, with a jump's flight
   * when it is known. A jump's trial assembly, flown without its arc, skips the
   * footing check its displayed ride must pass.
   */
  function assemble(
    moved: readonly IQuadrupedStridePlanMoved[],
    flight?: IEquineJumpFlight,
    trial: boolean = false,
  ): AutoMovieArchetype.IAdmission<IAssembly> {
    const clock: IQuadrupedRideClockClock = createQuadrupedRideClock(
      species,
      trajectory,
      plan,
      tempo,
      withers,
      flight === undefined ? holds : [...holds, ...holdsEquineJump(flight)],
    );
    const preparedStrides: AutoMovieArchetype.IAdmission<IQuadrupedStridePlanPlan> = buildQuadrupedStridePlan(
      species,
      clock,
      decide,
      initial,
      moved,
    );
    if (!preparedStrides.success) return preparedStrides;
    const strides: IQuadrupedStridePlanPlan = preparedStrides.value;
    const trunkGaits: Map<AutoMovieArchetypeQuadrupedGait.Gait, ITrunkGait> = new Map();
    const trunks: readonly ITrunkGait[] = Array.from(
      { length: Math.floor(strides.total) + 1 },
      (_unused: unknown, index: number): ITrunkGait => {
        const gait: AutoMovieArchetypeQuadrupedGait.Gait = strides.strideOf(index).gait;
        const known: ITrunkGait | undefined = trunkGaits.get(gait);
        if (known !== undefined) return known;
        const row: AutoMovieArchetypeQuadrupedGait.IGait = ofQuadrupedGaitArchetype(
          species,
          gait,
        );
        const left: ITrunkGait["left"] = prepareNodQuadrupedMotionArchetype(
          species,
          { gait, lead: "left" },
          0,
          row,
        );
        const admitted: ITrunkGait = {
          minimum: rangeQuadrupedGaitArchetype(species, gait, withers).minimum,
          bob: row.bob * withers / 2,
          beats: 2 * Math.PI * AutoMovieArchetypeQuadrupedGait.BEATS[gait],
          support: row.nod.timing === "support",
          left,
          right: row.nod.timing === "lead"
            ? prepareNodQuadrupedMotionArchetype(
                species,
                { gait, lead: "right" },
                0,
                row,
              )
            : left,
        };
        trunkGaits.set(gait, admitted);
        return admitted;
      },
    );

    // Hoof landings and the gait, lead and technique events.
    const instants: IEquineFootworkInstant[] = [
      ...footwork.instants,
      ...eventsQuadrupedStridePlan(
        strides,
        departure !== undefined,
        footwork.slide?.contact ?? Infinity,
      ),
    ];
    const flown: IEquineFlightClockClock = ofEquineFlightClock(
      flight,
      strides,
      animal.properties.centerOfMass,
    );
    const { takeoff, landing, pitch }: IEquineFlightClockClock = flown;
    instants.push(...flown.instants);
    const tiltAt: ((t: number) => IEquinePitchTilt) | undefined =
      pitch === undefined ? undefined : prepareAtEquinePitch(pitch);
    const placeBody: ReturnType<typeof preparePlaceEquinePitch> =
      preparePlaceEquinePitch();
    const leaned: ReturnType<typeof prepareLeanEquinePitch> =
      prepareLeanEquinePitch();

    /**
     * The body's world placement: the trajectory's, turned by a lateral figure and
     * pitched and lifted through a jump.
     */
    function body(
      state: AutoMovieArchetypeTrajectory.IState,
      seconds: number,
    ): IAutoMovieTransform {
      return placeBody(
        state.placement,
        heading(seconds),
        tiltAt === undefined ? undefined : tiltAt(seconds),
      );
    }
    /**
     * Where a stance plants: the trajectory placement turned by a lateral figure
     * and moved by the jump's fore-aft shift of the limb's shoulder or hip, so
     * a hoof lands within that joint's reach.
     */
    function anchor(
      state: AutoMovieArchetypeTrajectory.IState,
      seconds: number,
      fore: boolean,
    ): IAutoMovieTransform {
      return placeBody(
        state.placement,
        heading(seconds),
        tiltAt === undefined
          ? undefined
          : {
              y: 0,
              z: shiftEquinePitch(
                tiltAt(seconds),
                rig.limbs[fore ? "leftFore" : "leftHind"][0]!,
              ),
              pitch: 0,
            },
      );
    }
    const stance: ReturnType<typeof stancesQuadrupedHoofTrack> =
      stancesQuadrupedHoofTrack(
        plan,
        strides.secondsAt,
        plan.bends.length > 0 ||
          footwork.lateral.length > 0 ||
          pitch !== undefined
          ? anchor
          : undefined,
        crossingEquineLateral(footwork.lateral, rig.limbs, animal.parts),
      );

    /**
     * The displayed placement: the body's, tilted by a lameness, pitched by a
     * lean and banked into a bend when asked. As a horse on a circle leans by
     * the gravitational and centripetal prediction (Pfau et al. 2012), the
     * lean-in rolls the body about its long axis on the floor by the
     * steady-turn balance of its speed and curvature; the hooves keep their
     * world footprints (a bend anchors them).
     */
    function place(
      state: AutoMovieArchetypeTrajectory.IState,
      seconds: number,
      tilt?: IEquinePitchTilt,
    ): IAutoMovieTransform {
      const pitched: IAutoMovieTransform = leaned(
        placeBody(body(state, seconds), 0, tilt),
        (trajectory.lean?.(seconds) ?? 0) + sit(seconds),
      );
      const inward: number =
        trajectory.leanIn === true ? leanTrajectoryArchetype(state) : 0;
      return inward === 0
        ? pitched
        : bankedTrajectoryArchetype({ ...state, placement: pitched }, inward);
    }
    /**
     * The trajectory state at a second with the displayed placement.
     */
    function shown(seconds: number): AutoMovieArchetypeTrajectory.IState {
      const state: AutoMovieArchetypeTrajectory.IState = plan.at(seconds);
      return { ...state, placement: place(state, seconds) };
    }

    const crossings: ReturnType<typeof prepareCrossingsQuadrupedPoleSwing> =
      trial
        ? undefined
        : prepareCrossingsQuadrupedPoleSwing(ground, animal.parts, shown);
    function prepareGoal(limb: AutoMovieArchetypeQuadrupedBody.Limb): ReturnType<typeof quadrupedSwingGoalPrepare> {
      const rest: readonly IAutoMovieVector3[] = rig.limbs[limb];
      return quadrupedSwingGoalPrepare(
        {
          species,
          withers,
          strides,
          stance,
          departure,
          worldAnchors,
          ground,
          trial,
          flight,
          takeoff,
          landing,
          shown,
          liveLean: trajectory.lean !== undefined,
          tuckWeight,
        },
        {
          limb,
          rest,
          clear: terrain.clear[limb],
          crossings: crossings?.(limb, rest),
          goal: terrain.goal[limb],
          tuck: tucks[limb],
        },
      );
    }
    const leftFore = prepareGoal("leftFore");
    const rightFore = prepareGoal("rightFore");
    const leftHind = prepareGoal("leftHind");
    const rightHind = prepareGoal("rightHind");

    /**
     * The hindquarters' displayed world frame at a second: the displayed
     * placement moved by the hindquarters' motion from neutral. The tail
     * follows the same admitted root and pelvis turn as the displayed body.
     */
    function quarters(seconds: number): IAutoMovieResult<IAutoMovieTransform, IAutoMovieArchetypeError, null> {
      const errors: IAutoMovieArchetypeError[] = [];
      const warnings: IAutoMovieArchetypeError[] = [];
      const asked: IDemand = demand(plan.at(seconds), seconds, (finding): void => {
        (finding.severity === "warning" ? warnings : errors).push({
          ...finding,
          location: { filmTime: seconds, ...finding.location },
        });
      });
      if (asked.aims === null || errors.length !== 0)
        return { success: false, value: null, errors, warnings };
      try {
        const motion: AutoMovieArchetypeFrame.IMotion = pose(asked.aims, asked.nod, -asked.sink).quarters();
        const value: IAutoMovieTransform = worldQuarters(asked.placement, motion);
        return { success: true, value, warnings };
      } catch (error) {
        return { success: false, value: null, errors: [...errors, refuseQuadrupedReach(species.archetype, seconds, error)], warnings };
      }
    }

    /** Move the neutral hindquarters anchor through the sample's placement. */
    function worldQuarters(
      placement: IAutoMovieTransform,
      motion: AutoMovieArchetypeFrame.IMotion,
    ): IAutoMovieTransform {
      return AutoMovieArchetypeFrame.compose(placement, {
        translation: motion.translation,
        rotation: motion.rotation,
        scale: { ...AutoMovieArchetypeFrame.UNIT },
      });
    }
    const tailFollow: boolean = trajectory.tailFollow === true && !trial;
    let tail: IPreparedQuadrupedTail<Affordance, Dimension> | undefined;

    function prepareTail(): IPreparedQuadrupedTail<Affordance, Dimension> {
      const outcome = quadrupedTailFollow(animal, species, quarters, plan.end);
      const distinct = new Map<string, IAutoMovieArchetypeError>();
      const findings: readonly IAutoMovieArchetypeError[] = outcome.success
        ? outcome.warnings ?? []
        : [...(outcome.warnings ?? []), ...outcome.errors];
      for (const finding of findings)
        distinct.set(findingKey(finding), finding);
      const ordered = [...distinct].sort(
        ([, left], [, right]) => findingTime(left) - findingTime(right),
      );
      const after = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
        ordered.length,
        (index: number): number => findingTime(ordered[index]![1]),
      );
      return {
        follow: outcome.value,
        readFindings(
          seconds: number,
          recorded: ReadonlySet<string>,
          notice: (finding: IAutoMovieArchetypeError) => void,
        ): void {
          const end: number = after(seconds);
          for (let index: number = 0; index < end; ++index) {
            const [key, finding] = ordered[index]!;
            if (!recorded.has(key)) notice(finding);
          }
        },
      };
    }

    function findingTime(finding: IAutoMovieArchetypeError): number {
      return finding.location?.filmTime ?? 0;
    }

    function findingKey(finding: IAutoMovieArchetypeError): string {
      const location = finding.location;
      return JSON.stringify([
        finding.kind, finding.severity, finding.archetype, finding.path,
        finding.expected, finding.reason, finding.fix, findingTime(finding),
        location?.subject, location?.act, location?.instance, location?.point,
      ]);
    }

    /**
     * Read the trajectory and derive the four current footprint demands before any
     * geometry sharing.
     */
    function demand(
      state: AutoMovieArchetypeTrajectory.IState,
      seconds: number,
      notice: (finding: IAutoMovieArchetypeError) => void,
    ): IDemand {
      const carried: ICarriage = carriage(state, seconds);
      return {
        placement: carried.placement,
        aims: aims(carried, seconds, notice),
        nod: carried.nod,
        sink: carried.sink,
      };
    }

    /**
     * What carries the body at a second before any limb is read, all closed
     * forms of the trajectory and the stride clock: the stride's phase, the
     * displayed placement, the trunk's sink and the neck's nod.
     */
    function carriage(
      state: AutoMovieArchetypeTrajectory.IState,
      seconds: number,
    ): ICarriage {
      const phase: number = strides.phaseAt(seconds);
      const index: number = Math.floor(phase);
      const stride: IQuadrupedStridePlanPreparedStride = strides.strideOf(
        index,
      );
      const gait: ITrunkGait = trunks[index]!;
      const timing: AutoMovieArchetypeQuadrupedGait.ITiming | undefined =
        gait.support || limp !== undefined ? stride.timing(seconds) : undefined;
      const lame: AutoMovieArchetypeQuadrupedLameness.IOffset | undefined =
        limp?.(strides, phase, timing!);
      const placement: IAutoMovieTransform = place(state, seconds, lame?.tilt);
      const current: AutoMovieArchetypeTrajectory.IState = {
        ...state,
        placement,
      };
      const going: number = Math.min(1, state.speed / gait.minimum);

      // The trunk sinks as many times a stride as the gait has beats.
      const sink: number = going * gait.bob * (1 - Math.cos(gait.beats * phase));
      // The neck and the head, with the tack the species names as riding them, pitch about the neck's root, timed to the footfalls as declared.
      const nodPhase: number = gait.support ? phase - timing!.duty : phase;
      const nod: number = going * gait[stride.lead](nodPhase) + (lame?.nod ?? 0);
      return { phase, placement, current, sink, nod };
    }

    /** The four footprint demands at a second, from its carriage. */
    function aims(
      carrying: ICarriage,
      seconds: number,
      notice: (finding: IAutoMovieArchetypeError) => void,
    ): Readonly<
      Record<AutoMovieArchetypeQuadrupedBody.Limb, IQuadrupedRidePoseGoal>
    > | null {
      const { phase, current }: ICarriage = carrying;
      const leftForeGoal: IQuadrupedRidePoseGoal | null = leftFore(current, phase, seconds, notice);
      const rightForeGoal: IQuadrupedRidePoseGoal | null = rightFore(current, phase, seconds, notice);
      const leftHindGoal: IQuadrupedRidePoseGoal | null = leftHind(current, phase, seconds, notice);
      const rightHindGoal: IQuadrupedRidePoseGoal | null = rightHind(current, phase, seconds, notice);
      return leftForeGoal === null || rightForeGoal === null || leftHindGoal === null || rightHindGoal === null
        ? null
        : { leftFore: leftForeGoal, rightFore: rightForeGoal, leftHind: leftHindGoal, rightHind: rightHindGoal };
    }

    /**
     * The pose at a second, its limbs solved only when a contact or the model
     * is read, and its model posed only when read.
     */
    const posed: Posed = (
      state: AutoMovieArchetypeTrajectory.IState,
      seconds: number,
    ): AutoMovieArchetypeRide.IPose<Affordance, Dimension> => {
      const carrying: ICarriage = carriage(state, seconds);
      const { placement, nod, sink }: ICarriage = carrying;
      const errors: IAutoMovieArchetypeError[] = [];
      const warnings: IAutoMovieArchetypeError[] = [];
      let supported: ReturnType<typeof pose> | null | undefined;
      let result: AutoMovieArchetypeRide.IPose<Affordance, Dimension>["articulation"];
      function notice(finding: IAutoMovieArchetypeError): void {
        const located: IAutoMovieArchetypeError = {
          ...finding,
          location: { filmTime: seconds, ...finding.location },
        };
        (finding.severity === "warning" ? warnings : errors).push(located);
      }
      function placed(): ReturnType<typeof pose> | null {
        if (supported === undefined) {
          const goals: IDemand["aims"] = aims(carrying, seconds, notice);
          supported = goals === null ? null : pose(goals, nod, -sink);
        }
        return supported;
      }
      return {
        // The whole model is posed only when read. Rigid contacts reuse its
        // admitted root without emitting a model.
        get archetype(): AutoMovieArchetype<Affordance, Dimension> {
          return prepared().value ?? animal;
        },
        get articulation(): NonNullable<AutoMovieArchetypeRide.IPose<Affordance, Dimension>["articulation"]> {
          return prepared();
        },
        placement: AutoMovieArchetypeFrame.copy(placement),
        frame: (id: Affordance): IAutoMovieTransform | undefined => {
          try {
            return placed()?.frame(id);
          } catch (error) {
            // A fast frame read and the full articulation share one
            // admission. The ride falls back to the same rest model as a
            // model-first read and keeps the located solver finding.
            notice(refuseQuadrupedReach(species.archetype, seconds, error));
            supported = null;
            return undefined;
          }
        },
      };

      function prepared(): NonNullable<AutoMovieArchetypeRide.IPose<Affordance, Dimension>["articulation"]> {
          if (result !== undefined) return result;
          let supportedPose: ReturnType<typeof pose> | null = null;
          let archetype: AutoMovieArchetype<Affordance, Dimension> | undefined;
          try {
            supportedPose = placed();
            archetype = supportedPose?.sample();
          } catch (error) {
            notice(refuseQuadrupedReach(species.archetype, seconds, error));
            supported = null;
          }
          if (tailFollow) {
            tail ??= prepareTail();
            const current = new Set([...warnings, ...errors].map(findingKey));
            tail.readFindings(seconds, current, notice);
          }
          if (supportedPose === null || archetype === undefined) {
            result = {
              success: false,
              value: null,
              errors,
              ...(warnings.length === 0 ? {} : { warnings }),
            };
            return result;
          }
          const follow: IQuadrupedTailFollow<Affordance, Dimension> | null | undefined = tail?.follow;
          if (follow !== null && follow !== undefined && seconds <= follow.end)
            archetype = follow.sample(
              archetype,
              placement,
              seconds,
              worldQuarters(placement, supportedPose.quarters()),
            );
          archetype = terrain.tail(archetype, placement);
          const verified = trial ? undefined : ground?.verify(archetype, placement);
          for (const warning of verified?.warnings ?? []) notice(warning);
          if (verified?.success === false) for (const error of verified.errors) notice(error);
          const advisory = warnings.length === 0 ? {} : { warnings };
          result = errors.length === 0
            ? { success: true, value: archetype, ...advisory }
            : { success: false, value: archetype, errors, ...advisory };
          return result;
      }
    };
    return { success: true, value: { clock, strides, posed, instants } };
  }

  function prepareJump(jump: IEquineJumpRequest): AutoMovieArchetype.IAdmission<IEquineJumpFlight> {
    return planEquineFlight(
      species.archetype,
      jump,
      plan,
      (
        moved: readonly IQuadrupedStridePlanMoved[],
        trying: IEquineJumpFlight | undefined,
      ): AutoMovieArchetype.IAdmission<IEquineJumpTrial> => {
        const trial: AutoMovieArchetype.IAdmission<IAssembly> = assemble(moved, trying, true);
        if (!trial.success) return trial;
        const { strides, clock, posed }: IAssembly = trial.value;
        return {
          success: true,
          value: trialEquineFlight(strides, clock, posed, plan, animal.properties.centerOfMass),
        };
      },
    );
  }
  const flight: AutoMovieArchetype.IAdmission<IEquineJumpFlight> | undefined =
    footwork.jump === undefined ? undefined : prepareJump(footwork.jump);
  warnings.push(...(flight?.warnings ?? []));
  if (flight?.success === false) return { ...flight, warnings };
  const assembled: AutoMovieArchetype.IAdmission<IAssembly> =
    flight === undefined ? assemble([]) : assemble(flight.value.moved, flight.value);
  warnings.push(...(assembled.warnings ?? []));
  if (!assembled.success) return { ...assembled, warnings };
  const assembly: IAssembly = assembled.value;
  return {
    success: true,
    value: alongRideArchetype(animal, plan, assembly.posed, assembly.instants),
    ...(warnings.length === 0 ? {} : { warnings }),
  };
}
