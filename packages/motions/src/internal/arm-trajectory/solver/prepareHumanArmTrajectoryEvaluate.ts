import {
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ARM_SURFACE_PROBE } from "../../arm-contact/surface/HUMAN_ARM_SURFACE_PROBE";
import type { IHumanArmSurfaceLiftReading } from "../../arm-contact/surface/IHumanArmSurfaceLiftReading";
import { prepareHumanArmSurfaceLift } from "../../arm-contact/surface/prepareHumanArmSurfaceLift";
import { preparePlaceHumanArm } from "../../arm-placement/preparePlaceHumanArm";
import {
  preparePlacedHumanArmColliders,
  type IPlacedHumanArmColliders,
} from "../../arm-shape/HumanArmShapes";
import { HUMAN_ARM_TRAJECTORY_SKIN } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_SKIN";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { HUMAN_ARM_TRAJECTORY_TOUCH } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOUCH";
import type { IHumanArmSweepHalfStep } from "../clearance/IHumanArmSweepHalfStep";
import type { IHumanArmSweepStepNear } from "../clearance/IHumanArmSweepStepNear";
import { prepareHumanArmTrajectoryMaterialSweep } from "../clearance/prepareHumanArmTrajectoryMaterialSweep";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { IEvaluation as IHumanArmTrajectoryModelEvaluation } from "../human-arm-trajectory-model/IEvaluation";
import type { ISite as IHumanArmTrajectoryModelSite } from "../human-arm-trajectory-model/ISite";
import type { IWorst as IHumanArmTrajectoryModelWorst } from "../human-arm-trajectory-model/IWorst";
import { prepareInner as humanArmTrajectoryModelPrepareInner } from "../human-arm-trajectory-model/prepareInner";
import { prepareStepLimit } from "../human-arm-trajectory-model/prepareStepLimit";
import type { IEmbedded as IHumanArmTrajectoryOverlapEmbedded } from "../human-arm-trajectory-overlap/IEmbedded";
import { prepareCrossing } from "../human-arm-trajectory-overlap/prepareCrossing";
import { prepareEmbedded } from "../human-arm-trajectory-overlap/prepareEmbedded";
import type { ILocated as IHumanArmTrajectoryPairsLocated } from "../human-arm-trajectory-pairs/ILocated";
import type { IPair as IHumanArmTrajectoryPairsPair } from "../human-arm-trajectory-pairs/IPair";
import { angle as humanArmTrajectoryPairsAngle } from "../human-arm-trajectory-pairs/angle";
import { prepareDeepest as humanArmTrajectoryPairsPrepareDeepest } from "../human-arm-trajectory-pairs/prepareDeepest";
import { prepareHeld as humanArmTrajectoryPairsPrepareHeld } from "../human-arm-trajectory-pairs/prepareHeld";
import { prepareLocated as humanArmTrajectoryPairsPrepareLocated } from "../human-arm-trajectory-pairs/prepareLocated";
import { preparePad as humanArmTrajectoryPairsPreparePad } from "../human-arm-trajectory-pairs/preparePad";
import type { ISwept as IHumanArmTrajectorySweepSwept } from "../human-arm-trajectory-sweep/ISwept";
import { prepareLinks as humanArmTrajectorySweepPrepareLinks } from "../human-arm-trajectory-sweep/prepareLinks";
import { HUMAN_ARM_TRAJECTORY_PATH } from "../kinematics/HUMAN_ARM_TRAJECTORY_PATH";
import { HUMAN_ARM_TRAJECTORY_ROTATION } from "../kinematics/HUMAN_ARM_TRAJECTORY_ROTATION";
import { HUMAN_ARM_TRAJECTORY_SITE } from "../kinematics/HUMAN_ARM_TRAJECTORY_SITE";
import { humanArmSwingRadius } from "../kinematics/humanArmSwingRadius";
import { prepareHumanArmHermite } from "../kinematics/prepareHumanArmHermite";
import { prepareReadHumanArmTravelStep } from "../prepareReadHumanArmTravelStep";
import { HUMAN_ARM_TRAJECTORY_ACCELERATION } from "../timing/HUMAN_ARM_TRAJECTORY_ACCELERATION";
import { HUMAN_ARM_TRAJECTORY_SPEED } from "../timing/HUMAN_ARM_TRAJECTORY_SPEED";
import { HUMAN_ARM_TRAJECTORY_CHECK } from "./HUMAN_ARM_TRAJECTORY_CHECK";
import { HUMAN_ARM_TRAJECTORY_LENGTH } from "./HUMAN_ARM_TRAJECTORY_LENGTH";
import { HUMAN_ARM_TRAJECTORY_LIFT } from "./HUMAN_ARM_TRAJECTORY_LIFT";
import { prepareHumanArmTrajectoryLimits } from "./prepareHumanArmTrajectoryLimits";
import { prepareHumanArmTrajectoryRangeExcess } from "./prepareHumanArmTrajectoryRangeExcess";
import { prepareNameArmTrajectoryPair } from "./prepareNameArmTrajectoryPair";

/**
 * The objective and the constraints' violations of an arms' trajectory at an
 * iterate (`HumanArmTrajectoryModel.evaluate`, which states the terms).
 *
 * The motion terms (the accelerations, the steps and their speeds, the sites
 * and the task points) are read at every waypoint. The clearance is read at the
 * read waypoints (`contact`, an optimiser's knots, or every waypoint), each
 * pair at the waypoint (`HumanArmTrajectoryPairs.deepest`), and over each
 * interval to the next read waypoint every collider probe's trajectory through every
 * frame between, each frame step its own sweep (`HumanArmTrajectorySweep.links`:
 * the collider probes under their parts' cast hulls, TrajOpt's hulls of
 * consecutive poses): a reading that admits the trajectory there admits it at
 * every instant between, so no finer reading follows (trajopt reads its
 * timesteps and the casts between them, each subdivided cast its own contact,
 * and nothing finer). The trajectory between waypoints is read with the waypoints'
 * own collision model, the arm's colliders, as TrajOpt's continuous term casts
 * the same active links' geometry its discrete term reads
 * (`CastCollisionEvaluator`, tesseract-robotics/trajopt
 * trajopt/src/collision_terms.cpp lines 976-1000 and 1050-1136 at commit
 * 23335de0a6828163cebdd165dd440403a96d2dd7, Apache-2.0).
 *
 * A reading of an iterate that differs from an earlier one's only at some
 * waypoints (`kept`: a laid trajectory's detour round, or an optimiser's trial that
 * leaves some knots as they were) takes the earlier reading's arm placement at
 * every waypoint it does not name, and its pairs and crossings at those read
 * waypoints. An arm without native material encounters also keeps a sweep
 * whose interval and adjoining waypoints did not change. A native encounter
 * depends on the full minimum-jerk curve and shares its sweep array with the
 * interval's chord readings. Rebuild both there to report every term in the
 * same order as a whole reading.
 * Parameter c: The context.
 * Parameter contact: The waypoints the clearance is read at, `contact[k]` true: an
 * optimiser's knots; absent, every waypoint.
 * Returns: The reader, at each arm's coordinates at each waypoint, an earlier
 * reading of the same context and the waypoints whose coordinates changed since
 * it (`laid[k]` true), every other waypoint's coordinates being those that
 * reading read, every waypoint read when absent, and the already placed
 * immutable endpoints of a still solve, of the arms placed, the objective, the
 * summed violation and the worst one past its slack, with the pairs, sweeps and
 * crossings the reading found and the waypoints that take part in a violation
 * past the tolerance.
 */
export function prepareHumanArmTrajectoryEvaluate(
  c: IHumanArmTrajectoryModelContext,
  contact?: readonly boolean[],
): (
  x: readonly (readonly number[])[][],
  kept?: IHumanArmTrajectoryEvaluateKept,
  fixed?: FixedPlacements,
) => IHumanArmTrajectoryModelEvaluation {
  const n: number = c.n;
  const times: readonly number[] = c.times;
  // Whether each waypoint's clearance is read.
  const reads: readonly boolean[] = times.map(
    (_: number, k: number): boolean =>
      contact === undefined || contact[k] === true,
  );
  // Each read waypoint's next read waypoint.
  const following: number[] = new Array<number>(n).fill(-1);
  for (let k: number = n - 1, next: number = -1; k >= 0; --k)
    if (reads[k] === true) {
      following[k] = next;
      next = k;
    }
  const inner: ReturnType<typeof humanArmTrajectoryModelPrepareInner> =
    humanArmTrajectoryModelPrepareInner(c);
  const stepLimit: ReturnType<typeof prepareStepLimit> =
    prepareStepLimit(c);
  const probes: readonly ISpeedProbe[] = c.still ? [] : PROBES;
  const namePair: ReturnType<typeof prepareNameArmTrajectoryPair> =
    prepareNameArmTrajectoryPair(c);
  function sweepReason(
    arm: number,
    frame: number,
    time: number,
    witness: IHumanArmTrajectorySweepSwept,
    short: number,
    material: boolean,
    coordinates?: readonly number[],
    endpoint?: IAutoMovieMotionHumanArmGeometry.IPlaced,
  ): string {
    const name: string = namePair(arm, frame, witness.probe, witness.shape);
    const after: string = time.toFixed(3);
    if (Number.isFinite(short))
      return `${name} swept ${short.toFixed(1)} mm deep after ${after} s`;
    const shape: IAutoMovieMotionHumanArmGeometry.IShape | undefined =
      c.frames[arm]![frame]!.shapes[witness.shape];
    const { lower, clear, start, to, near }: IHumanArmTrajectorySweepSwept = witness;
    const witnessKind: string = material ? "material" : shape?.shape.kind ?? "unknown";
    const raw: IAutoMovieVector3 | undefined = endpoint?.probes[witness.probe]?.[0];
    const pose: IAutoMovieMotionHumanArmGeometry.IShape["pose"] | undefined =
      material ? undefined : c.frames[arm]![witness.other]?.shapes[witness.shape]?.pose;
    const input: string = material ? "" :
      `, terminal second ${times[witness.other]!.toFixed(6)}, coordinates [${coordinates?.join(", ") ?? ""}], probe ${point(raw)}, obstacle poses ${point(shape?.pose.position)} to ${point(pose?.position)}, relative rotation [${Object.values(witness.turn).join(", ")}]`;
    return `${name} has a nonfinite ${witnessKind} sweep after ${after} s (limit ${lower} m, clearance ${clear} m, shape distance ${near.distance} m, chord ${point(start)} to ${point(to)}${input})`;
    function point(value: IAutoMovieVector3 | undefined): string {
      return value === undefined ? "unavailable" : `[${value.x}, ${value.y}, ${value.z}]`;
    }
  }
  const arms: readonly IArm[] = c.setups.map(
    (setup: IAutoMovieMotionHumanArmGeometry.ISetup, a: number): IArm => {
      const native: boolean = (c.material?.parts[a] ?? -1) >= 0;
      const disc: number = humanArmSwingRadius(c, a);
      const place: ReturnType<typeof preparePlaceHumanArm> =
        preparePlaceHumanArm(setup);
      const locateAt = humanArmTrajectoryPairsPrepareLocated(c, a);
      const deepestAt = humanArmTrajectoryPairsPrepareDeepest(c, a, HUMAN_ARM_TRAJECTORY_CHECK);
      const embeddedAt = prepareEmbedded(c, a, HUMAN_ARM_TRAJECTORY_CHECK);
      const sweepAt = humanArmTrajectorySweepPrepareLinks(c, a);
      return {
        native,
        // How far the hand's far end moves a degree of its turn, millimetres.
        lever: (1000 * setup.body.measure.hand * Math.PI) / 180,
        placing: c.frames[a]!.map(
          (
            frame: IAutoMovieMotionHumanArmGeometry.IFrame,
          ): ReturnType<ReturnType<typeof preparePlaceHumanArm>> =>
            place(frame),
        ),
        colliders: c.frames[a]!.map(preparePlacedHumanArmColliders),
        travel: c.frames[a]!.map(
          (
            frame: IAutoMovieMotionHumanArmGeometry.IFrame,
            k: number,
          ): ReturnType<typeof prepareReadHumanArmTravelStep> | undefined =>
            c.still || k + 1 >= n
              ? undefined
              : prepareReadHumanArmTravelStep(frame, c.frames[a]![k + 1]!),
        ),
        excess: prepareHumanArmTrajectoryRangeExcess(c, a, disc),
        held: c.sites[a]!.map(
          (
            site: IHumanArmTrajectoryModelSite | undefined,
            k: number,
          ): IHeldSite | undefined =>
            site === undefined || !inner(k)
              ? undefined
              : {
                  site,
                  limits: prepareHumanArmTrajectoryLimits(
                    site,
                    c.frames[a]![k]!,
                  ),
                  locate: locateAt(k, site),
                  pad: humanArmTrajectoryPairsPreparePad(site.contact),
                  held:
                    site.rotation === undefined
                      ? undefined
                      : humanArmTrajectoryPairsPrepareHeld(site),
                },
        ),
        deepest: times.map(
          (
            _: number,
            k: number,
          ):
            | ReturnType<
                ReturnType<typeof humanArmTrajectoryPairsPrepareDeepest>
              >
            | undefined =>
            reads[k] === true && inner(k) ? deepestAt(k) : undefined,
        ),
        embedded: times.map(
          (
            _: number,
            k: number,
          ):
            | ReturnType<
                ReturnType<typeof prepareEmbedded>
              >
            | undefined =>
            reads[k] === true && inner(k) ? embeddedAt(k) : undefined,
        ),
        links: times.map(
          (
            _: number,
            k: number,
          ):
            | ReturnType<
                ReturnType<typeof humanArmTrajectorySweepPrepareLinks>
              >
            | undefined =>
            c.still || reads[k] !== true || following[k]! < 0
              ? undefined
              : sweepAt(
                  k,
                  Array.from(
                    { length: following[k]! - k },
                    (_unused: unknown, i: number): number => k + 1 + i,
                  ),
                ),
        ),
        material: times.map(
          (_: number, k: number): MaterialSweep | undefined =>
            !c.still && native && reads[k] === true && following[k]! >= 0
              ? prepareHumanArmTrajectoryMaterialSweep(c, a, k, following[k]!)
              : undefined,
        ),
      };
    },
  );
  // The arms' crossings at each waypoint two arms read.
  const crossings: readonly (
    | ReturnType<ReturnType<typeof prepareCrossing>>
    | undefined
  )[] = times.map(
    (
      _: number,
      k: number,
    ):
      | ReturnType<ReturnType<typeof prepareCrossing>>
      | undefined =>
      c.setups.length === 2 && inner(k) && reads[k] === true
        ? prepareCrossing(
            c,
            HUMAN_ARM_TRAJECTORY_CHECK,
          )(k)
        : undefined,
  );
  return (
    x: readonly (readonly number[])[][],
    kept?: IHumanArmTrajectoryEvaluateKept,
    fixed?: FixedPlacements,
  ): IHumanArmTrajectoryModelEvaluation => {
    // Whether a waypoint's reading is the earlier one's.
    function same(k: number): boolean {
      return kept !== undefined && kept.laid[k] !== true;
    }
    // Whether every waypoint of a window is the earlier reading's.
    function unchanged(from: number, to: number): boolean {
      if (kept === undefined) return false;
      for (let g: number = Math.max(0, from); g <= Math.min(n - 1, to); ++g)
        if (!same(g)) return false;
      return true;
    }
    // Every waypoint places the arm with its collider probes: the pairs read
    // them at the read waypoints and the sweeps their trajectories through every
    // waypoint between, whose rows take the Jacobians there.
    const placed: IAutoMovieMotionHumanArmGeometry.IPlaced[][] = x.map(
      (
        arm: readonly (readonly number[])[],
        a: number,
      ): IAutoMovieMotionHumanArmGeometry.IPlaced[] =>
        arm.map(
          (
            v: readonly number[],
            k: number,
          ): IAutoMovieMotionHumanArmGeometry.IPlaced =>
            // An earlier placement serves where it holds the collider probes.
            fixed?.[a]?.[k] ??
            (same(k) &&
            kept!.reading.placed[a]![k]!.probes.length > HUMAN_ARM_SURFACE_PROBE
              ? kept!.reading.placed[a]![k]!
              : arms[a]!.placing[k]!(v)),
        ),
    );
    // The sweeps, forward probes and the reverse tests read the same collider
    // placement within this evaluation. Resolve its solids in the visiting
    // reader's order, so an unused solid cannot supply the first refusal.
    const shaped: (IPlacedHumanArmColliders | undefined)[][] = x.map(() => []);
    function colliders(a: number, k: number): IPlacedHumanArmColliders {
      return (shaped[a]![k] ??= arms[a]!.colliders[k]!(placed[a]![k]!));
    }
    // A native material encounter can change when a remote knot changes the
    // curve's derivatives. Its rows join the chord rows later in this reading.
    function sameInterval(a: number, k: number): boolean {
      return !arms[a]!.native && unchanged(k - 1, following[k]! + 1);
    }
    // The arm on the way from read waypoint `k` to its neighbour `m`: every
    // frame between and the neighbour, the trajectory's swept readings read it
    // by. `m` is always `following[k]`, after `k`.
    function nearOf(
      a: number,
      k: number,
      m: number,
    ): IHumanArmSweepStepNear {
      return {
        at: m,
        placed: placed[a]![m]!,
        path: placed[a]!
          .slice(k + 1, m + 1)
          .map(
            (
              arm: IAutoMovieMotionHumanArmGeometry.IPlaced,
              i: number,
            ): IHumanArmSweepHalfStep => ({
              at: k + 1 + i,
              placed: arm,
            }),
          ),
      };
    }
    // The objective's terms and the violations noted, each in its reading's
    // order, tallied inline so passing checks (`excess <= 0`) allocate neither
    // note objects nor formatting closures.
    let objective: number = 0;
    let violation: number = 0;
    let worst: IHumanArmTrajectoryModelWorst = {
      value: 0,
      what: "",
      axis: "region",
      at: 0,
      term: "",
    };
    let placement: IHumanArmTrajectoryModelWorst = worst;
    const failing: boolean[] = new Array<boolean>(n).fill(false);
    const bearing: (IBearing | undefined)[] = [];
    const placementFailing: boolean[] = new Array<boolean>(n).fill(false);
    const obstructed: boolean[] = new Array<boolean>(n).fill(false);
    function record(
      excess: number,
      term: HumanArmTrajectoryEvaluateNoteTerm,
      at: number,
      other: number,
      slack: number,
      what: () => string,
    ): void {
      violation += excess;
      const value: number = excess - slack;
      if (
        term !== "site" &&
        term !== "limit" &&
        value > (bearing[at]?.value ?? -Infinity)
      )
        bearing[at] = { value, what };
      if (value > HUMAN_ARM_TRAJECTORY_TOLERANCE) {
        failing[at] = true;
        if (other >= 0) failing[other] = true;
        if (term !== "speed") {
          placementFailing[at] = true;
          if (other >= 0) placementFailing[other] = true;
        }
        if (term === "swept" || term === "probe" || term === "embedded" || term === "crossing") {
          obstructed[at] = true;
          if (other >= 0) obstructed[other] = true;
        }
      }
      const over: boolean = value > worst.value;
      const placing: boolean = term !== "speed" && value > placement.value;
      if (!over && !placing) return;
      const noted: IHumanArmTrajectoryModelWorst = {
        value,
        what: what(),
        at,
        term,
        axis:
          term === "speed" ? "duration" : term === "limit" ? "target" : "region",
      };
      if (over) worst = noted;
      if (placing) placement = noted;
    }
    const pairs: IHumanArmTrajectoryModelEvaluation["pairs"] = x.map(
      (): IHumanArmTrajectoryModelEvaluation["pairs"][number] => [],
    );
    const swept: IHumanArmTrajectoryModelEvaluation["swept"] = x.map(
      (): IHumanArmTrajectoryModelEvaluation["swept"][number] => [],
    );
    const lifts: IHumanArmTrajectoryModelEvaluation["lifts"] = x.map(
      (): IHumanArmTrajectoryModelEvaluation["lifts"][number] => [],
    );
    const crossing: IHumanArmTrajectoryModelEvaluation["crossing"] = [];
    for (let a: number = 0; a < x.length; ++a) {
      const arm: readonly (readonly number[])[] = x[a]!;
      const {
        native,
        lever,
        travel,
        excess,
        held,
        deepest: deepestAt,
        embedded: embeddedAt,
        links,
        material,
      }: IArm = arms[a]!;
      // A still configuration's waypoints are smoothed among themselves
      // only: its ends are not part of it.
      for (let k: number = c.still ? 2 : 0; k < (c.still ? n - 2 : n); ++k)
        for (const d of c.free[a]!) {
          // An end's neighbour beyond it: the trajectory beyond a stretch
          // (`HumanArmTrajectoryModel.IContext.beyond`), or the end itself.
          const after: readonly number[] | undefined =
            k === n - 1 ? c.beyond?.after?.[a] : undefined;
          const before: readonly number[] | undefined =
            k === 0 ? c.beyond?.before?.[a] : undefined;
          const acc: number =
            (after === undefined ? arm[Math.min(n - 1, k + 1)]! : after)[d]! -
            2 * arm[k]![d]! +
            (before === undefined ? arm[Math.max(0, k - 1)]! : before)[d]!;
          objective += HUMAN_ARM_TRAJECTORY_ACCELERATION * acc * acc;
        }
      // A still configuration drawn to its anchor.
      const anchor: readonly number[] | undefined = c.anchor?.[a];
      if (anchor !== undefined)
        for (let k: number = 1; k + 1 < n; ++k)
          for (const d of c.free[a]!) {
            const off: number = arm[k]![d]! - anchor[d]!;
            objective += HUMAN_ARM_TRAJECTORY_ACCELERATION * off * off;
          }
      for (let k: number = 0; k + 1 < n; ++k) {
        const dt: number = times[k + 1]! - times[k]!;
        const limit: number = stepLimit(k);
        for (let pIdx: number = 0; pIdx < probes.length; ++pIdx) {
          const { probe, path }: ISpeedProbe = probes[pIdx]!;
          // A probe's travel is read against the arm's own base, so a carried
          // body's travel is never charged to the arm (`prepareReadHumanArmTravelStep`).
          const step: number =
            1000 *
            AutoMovieEngineVector3.length(
              travel[k]!(
                placed[a]![k]!.probes[probe]![0],
                placed[a]![k + 1]!.probes[probe]![0],
              ),
            );
          // The path objective uses the elbow and wrist, whose travel also
          // bounds speed. Read every contributing probe just once.
          if (path) objective += HUMAN_ARM_TRAJECTORY_LENGTH * step * step;
          const speedExcess: number = step - limit;
          if (speedExcess > 0)
            record(
              speedExcess,
              "speed",
              k,
              k + 1,
              0,
              (): string =>
                `probe ${probe} moves ${(step / dt / 1000).toFixed(2)} m/s at ${times[k]!.toFixed(3)} s`,
            );
        }
        // The collider probes swept from a read waypoint to the next.
        const next: number = following[k]!;
        const sweeps: IHumanArmTrajectorySweepSwept[] =
          c.still || reads[k] !== true || next < 0
            ? []
            : sameInterval(a, k)
              ? kept!.reading.swept[a]![k]!
              : links[k]!(placed[a]!, nearOf(a, k, next), (at) =>
                  colliders(a, at),
                );
        // Placed over the trajectory's nearest step.
        for (let sIdx: number = 0; sIdx < sweeps.length; ++sIdx) {
          const sweep: IHumanArmTrajectorySweepSwept = sweeps[sIdx]!;
          const short: number = 1000 * (sweep.lower - sweep.clear);
          if (short > 0)
            record(
              short,
              "swept",
              sweep.from,
              sweep.other,
              0,
              (): string => sweepReason(
                a, k, times[sweep.from]!, sweep, short, false,
                x[a]![sweep.other], placed[a]![sweep.other],
              ),
            );
        }
        swept[a]![k] = sweeps;
      }
      for (let k: number = 1; k < n; ++k) {
        if (!inner(k)) continue;
        // The ranges at every frame, the trajectory between knots included.
        const rangeExcess: number = excess(arm[k]!);
        if (rangeExcess > 0)
          record(
            rangeExcess,
            "range",
            k,
            -1,
            0,
            (): string =>
              `a coordinate out of its range at ${times[k]!.toFixed(3)} s`,
          );
        const task: IHeldSite | undefined = held[k];
        if (task !== undefined) {
          const { site, limits, locate, pad, held: heldAt }: IHeldSite = task;
          const at: IHumanArmTrajectoryPairsLocated = locate(
            (b: number): IAutoMovieMotionHumanArmGeometry.IPlaced =>
              placed[b]![k]!,
          );
          const touch: IAutoMovieVector3 = pad(placed[a]![k]!);
          const off: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
            AutoMovieEngineVector3.subtract(touch, at.point),
            1000,
          );
          const normal: IAutoMovieVector3 | undefined = at.normal;
          const across: number =
            normal === undefined ? 0 : AutoMovieEngineVector3.dot(off, normal);
          const slide: number = AutoMovieEngineVector3.length(
            normal === undefined
              ? off
              : AutoMovieEngineVector3.subtract(
                  off,
                  AutoMovieEngineVector3.scale(normal, across),
                ),
          );
          // Keep the site's height on its authored side of the touched solid.
          const surface: IHumanArmSurfaceLiftReading | undefined =
            prepareHumanArmSurfaceLift(at)(touch);
          lifts[a]![k] = surface;
          const lift: number = 1000 * (surface?.metres ?? 0);
          const siteExcess: number = slide - 1000 * site.disc;
          if (siteExcess > 0)
            record(
              siteExcess,
              "site",
              k,
              -1,
              0,
              (): string =>
                `the hand ${slide.toFixed(1)} mm off its site along the surface at ${times[k]!.toFixed(3)} s, beyond the region's ${(1000 * site.disc).toFixed(0)} mm`,
            );
          objective += HUMAN_ARM_TRAJECTORY_SITE * slide * slide;
          // A touch is met exactly (`HUMAN_ARM_TRAJECTORY_TOUCH`): its whole miss, across the
          // surface and along it, past that fails the waypoint.
          if (site.touch === true) {
            const miss: number = AutoMovieEngineVector3.length(off);
            if (miss > HUMAN_ARM_TRAJECTORY_TOUCH)
              record(
                miss,
                "site",
                k,
                -1,
                HUMAN_ARM_TRAJECTORY_TOUCH - HUMAN_ARM_TRAJECTORY_TOLERANCE,
                (): string =>
                  `the hand ${miss.toFixed(3)} mm off its touch at ${times[k]!.toFixed(3)} s`,
              );
          }
          if (-lift > 0)
            record(
              -lift,
              "lift",
              k,
              -1,
              0,
              (): string =>
                `the hand ${(-lift).toFixed(1)} mm inside its site at ${times[k]!.toFixed(3)} s`,
            );
          objective += HUMAN_ARM_TRAJECTORY_LIFT * lift * lift;
          for (const limit of limits(at, placed[a]![k]!)) {
            const limitExcess: number = limit.distance - limit.allowance;
            if (limitExcess > 0)
              record(
                limitExcess,
                "limit",
                k,
                -1,
                0,
                (): string =>
                  `a task point ${limit.distance.toFixed(1)} mm off its asked place at ${times[k]!.toFixed(3)} s`,
              );
          }
          if (site.rotation !== undefined) {
            // Read off the asked rotation turned by the hand's twist about the
            // site's free axis, where it has one (`HumanArmTrajectoryPairs.prepareHeld`).
            const turned: number = humanArmTrajectoryPairsAngle(
              heldAt!(at, placed[a]![k]!.hand)!,
              placed[a]![k]!.hand,
            );
            objective += HUMAN_ARM_TRAJECTORY_ROTATION * turned * turned;
            if (
              site.freedom !== undefined &&
              site.on === undefined &&
              turned > AutoMovieEngineRomTolerance
            ) {
              const turnExcess: number = lever * turned;
              if (turnExcess > 0)
                record(
                  turnExcess,
                  "site",
                  k,
                  -1,
                  lever * AutoMovieEngineRomTolerance -
                    HUMAN_ARM_TRAJECTORY_TOLERANCE,
                  (): string =>
                    `the hand turned ${turned.toFixed(2)}° off its site's attitude at ${times[k]!.toFixed(3)} s`,
                );
            }
          }
        }
        // Only the pairs the merit and the convex model can use are read
        // exactly (`HumanArmTrajectoryPairs.CUT`). A waypoint's pairs are a
        // function of its own placement, so they are the earlier reading's
        // wherever the waypoint is.
        const known:
          | IHumanArmTrajectoryModelEvaluation["pairs"][number][number]
          | undefined = same(k) ? kept!.reading.pairs[a]![k] : undefined;
        const deepest: IHumanArmTrajectoryPairsPair[] =
          reads[k] !== true
            ? []
            : (known?.deepest ?? deepestAt[k]!(placed[a]![k]!, undefined, undefined, colliders(a, k)));
        const embedded: IHumanArmTrajectoryOverlapEmbedded[] =
          known?.embedded ??
          (reads[k] === true ? embeddedAt[k]!(placed[a]![k]!, undefined, colliders(a, k)) : []);
        pairs[a]![k] = { deepest, embedded };
        for (let pIdx: number = 0; pIdx < deepest.length; ++pIdx) {
          const pair: IHumanArmTrajectoryPairsPair = deepest[pIdx]!;
          if (pair.short > 0)
            record(
              pair.short,
              "probe",
              k,
              -1,
              HUMAN_ARM_TRAJECTORY_SKIN,
              (): string =>
                `${namePair(a, k, pair.probe, pair.shape)} ${pair.short.toFixed(1)} mm deep at ${times[k]!.toFixed(3)} s`,
            );
          // A declared rest is drawn to where its segments meet.
          if (pair.rested)
            objective += HUMAN_ARM_TRAJECTORY_LIFT * pair.short * pair.short;
        }
        for (let eIdx: number = 0; eIdx < embedded.length; ++eIdx) {
          const pair: IHumanArmTrajectoryOverlapEmbedded = embedded[eIdx]!;
          if (pair.short > 0)
            record(
              pair.short,
              "embedded",
              k,
              -1,
              HUMAN_ARM_TRAJECTORY_SKIN,
              (): string =>
                `the body's ${pair.bone} ${pair.short.toFixed(1)} mm inside the arm's ${pair.shape.bone} at ${times[k]!.toFixed(3)} s`,
            );
          if (pair.rested)
            objective += HUMAN_ARM_TRAJECTORY_LIFT * pair.short * pair.short;
        }
      }
      if (!c.still && native) {
        // Every material witness reads this candidate's whole-arm curve.
        // Prepare it at the first witness and share it across its intervals.
        let curve: ReturnType<typeof prepareHumanArmHermite> | undefined;
        function readCurve(): ReturnType<typeof prepareHumanArmHermite> {
          return (curve ??= prepareHumanArmHermite(times, arm));
        }
        for (let k: number = 0; k + 1 < n; ++k) {
          const sweepMaterial: MaterialSweep | undefined = material[k];
          if (sweepMaterial === undefined) continue;
          const next: number = following[k]!;
          const found: IHumanArmTrajectorySweepSwept[] = sweepMaterial(
            placed[a]![k]!,
            placed[a]![next]!,
            pairs[a]!,
            readCurve,
          );
          for (let fIdx: number = 0; fIdx < found.length; ++fIdx) {
            const sweep: IHumanArmTrajectorySweepSwept = found[fIdx]!;
            const short: number = 1000 * (sweep.lower - sweep.clear);
            if (short > 0)
              record(
                short,
                "swept",
                k,
                next,
                0,
                (): string => sweepReason(a, k, times[k]!, sweep, short, true),
              );
          }
          swept[a]![k] = [...swept[a]![k]!, ...found];
        }
      }
    }
    if (x.length === 2)
      for (let k: number = 1; k < n; ++k) {
        if (!inner(k)) continue;
        crossing[k] =
          (same(k) ? kept!.reading.crossing[k] : undefined) ??
          (reads[k] === true
            ? crossings[k]!(placed[0]![k]!, placed[1]![k]!, undefined, [colliders(0, k), colliders(1, k)])
            : []);
        const crossingList: IHumanArmTrajectoryModelEvaluation["crossing"][number] =
          crossing[k]!;
        for (let cIdx: number = 0; cIdx < crossingList.length; ++cIdx) {
          const pair: IHumanArmTrajectoryModelEvaluation["crossing"][number][number] =
            crossingList[cIdx]!;
          if (pair.short > 0)
            record(
              pair.short,
              "crossing",
              k,
              -1,
              HUMAN_ARM_TRAJECTORY_SKIN,
              (): string =>
                `probe ${pair.probe} of the ${pair.a === 0 ? "first" : "second"} arm ${pair.short.toFixed(1)} mm inside the other's ${pair.bone} at ${times[k]!.toFixed(3)} s`,
            );
          if (pair.rested)
            objective += HUMAN_ARM_TRAJECTORY_LIFT * pair.short * pair.short;
        }
      }
    function heldWorst(
      w: IHumanArmTrajectoryModelWorst,
    ): IHumanArmTrajectoryModelWorst {
      const by: IBearing | undefined =
        w.term === "site" || w.term === "limit" ? bearing[w.at] : undefined;
      return by === undefined
        ? w
        : { ...w, what: `${w.what}, held off by ${by.what()}` };
    }
    return {
      placed,
      objective,
      violation,
      worst: heldWorst(worst),
      placement: heldWorst(placement),
      failing,
      placementFailing,
      obstructed,
      pairs,
      lifts,
      swept,
      crossing,
    };
  };
}

/**
 * What every reading reads of one arm.
 */
interface IArm {
  /**
   * Whether it has native material encounters.
   */
  native: boolean;

  /**
   * The arm placed in each waypoint's frame, from its coordinates.
   */
  placing: readonly ReturnType<ReturnType<typeof preparePlaceHumanArm>>[];

  colliders: readonly ReturnType<typeof preparePlacedHumanArmColliders>[];

  /**
   * A probe's step from each waypoint to the next, in the waypoint's base;
   * none at the last waypoint or on a still configuration.
   */
  travel: readonly (
    | ReturnType<typeof prepareReadHumanArmTravelStep>
    | undefined
  )[];

  /**
   * How far a waypoint's coordinates are out of their ranges.
   */
  excess: ReturnType<typeof prepareHumanArmTrajectoryRangeExcess>;

  /**
   * How far the hand's far end moves a degree of its turn, millimetres.
   */
  lever: number;

  /**
   * Its pairs at each read waypoint.
   */
  deepest: readonly (
    | ReturnType<ReturnType<typeof humanArmTrajectoryPairsPrepareDeepest>>
    | undefined
  )[];

  /**
   * Its embedded corners at each read waypoint.
   */
  embedded: readonly (
    | ReturnType<ReturnType<typeof prepareEmbedded>>
    | undefined
  )[];

  /**
   * Its collider probes' sweeps over the interval each read waypoint starts.
   */
  links: readonly (
    | ReturnType<ReturnType<typeof humanArmTrajectorySweepPrepareLinks>>
    | undefined
  )[];

  /**
   * Its site at each waypoint solved for; none where the hand holds none.
   */
  held: readonly (IHeldSite | undefined)[];

  /**
   * Its native encounters over the interval each read waypoint starts.
   */
  material: readonly (MaterialSweep | undefined)[];
}

/**
 * A site an arm's hand holds at a waypoint.
 */
interface IHeldSite {
  /**
   * The site.
   */
  site: IHumanArmTrajectoryModelSite;

  /**
   * Its task points.
   */
  limits: ReturnType<typeof prepareHumanArmTrajectoryLimits>;

  /**
   * The site as the arms placed put it.
   */
  locate: ReturnType<ReturnType<typeof humanArmTrajectoryPairsPrepareLocated>>;

  /**
   * The contact's point on an arm placed.
   */
  pad: ReturnType<typeof humanArmTrajectoryPairsPreparePad>;

  /**
   * The rotation the hand is held at; none for a site that asks none.
   */
  held: ReturnType<typeof humanArmTrajectoryPairsPrepareHeld> | undefined;
}

/**
 * An interval's native encounters.
 */
type MaterialSweep = ReturnType<typeof prepareHumanArmTrajectoryMaterialSweep>;

/**
 * A probe whose travel the speed bounds.
 */
interface ISpeedProbe {
  /**
   * The probe.
   */
  probe: number;

  /**
   * Whether its travel is of the path's objective too.
   */
  path: boolean;
}

/**
 * The speed-bounded probes, in their order.
 */
const PROBES: readonly ISpeedProbe[] = HUMAN_ARM_TRAJECTORY_SPEED.map(
  (probe: number): ISpeedProbe => ({
    probe,
    path: HUMAN_ARM_TRAJECTORY_PATH.some(
      (path: number): boolean => path === probe,
    ),
  }),
);

/**
 * The alternatives of `HumanArmTrajectoryEvaluateNoteTerm`'s site.
 */
type HumanArmTrajectoryEvaluateNoteTerm =
  | "speed"
  | "range"
  | "swept"
  | "site"
  | "lift"
  | "limit"
  | "probe"
  | "embedded"
  | "crossing";

/**
 * The record of `IHumanArmTrajectoryEvaluateKept`'s site.
 */
type IHumanArmTrajectoryEvaluateKept = {
  reading: IHumanArmTrajectoryModelEvaluation;
  laid: readonly boolean[];
};

/**
 * Placements of immutable waypoints, indexed by arm and waypoint.
 */
type FixedPlacements = readonly (readonly (
  | IAutoMovieMotionHumanArmGeometry.IPlaced
  | undefined
)[])[];

/**
 * The strongest reading other than a site's at one waypoint: its excess,
 * millimetres or coordinate units, and its words.
 */
interface IBearing {
  /**
   * The excess past its slack.
   */
  value: number;

  /**
   * Its words, read only for a refusal.
   */
  what: () => string;
}
