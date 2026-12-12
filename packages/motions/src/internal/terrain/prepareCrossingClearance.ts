import { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanColliders,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMoviePhysicalShape,
  IAutoMoviePhysicalShapeBounds,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieSkeletonPoseResolution,
} from "@automovie/interface";

import { AutoMovieMotionHumanSignature } from "../../audit/AutoMovieMotionHumanSignature";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanCollidersPlaced } from "../collider-placement/prepareHumanCollidersPlaced";
import { prepareFitHumanPlants } from "../foot-support/prepareFitHumanPlants";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { ICrossingPlan } from "./ICrossingPlan";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import { CONTACT as CROSSING_CLEARANCE_DATA_CONTACT } from "./crossing-clearance-data/CONTACT";
import { ROOM as CROSSING_CLEARANCE_DATA_ROOM } from "./crossing-clearance-data/ROOM";
import type { IOptions as ICrossingClearanceOptions } from "./crossing-clearance/IOptions";
import type { ICollision } from "./prepare-crossing-clearance/ICollision";
import type { IFixture } from "./prepare-crossing-clearance/IFixture";
import type { IFixtureShape } from "./prepare-crossing-clearance/IFixtureShape";
import type { IPair } from "./prepare-crossing-clearance/IPair";
import type { IShape } from "./prepare-crossing-clearance/IShape";
import { first } from "./prepare-crossing-clearance/first";
import { overlap } from "./prepare-crossing-clearance/overlap";
import { prepareBearing } from "./prepare-crossing-clearance/prepareBearing";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Require the fully posed actor to clear named stationary shapes throughout a
 * crossing. The plan is sampled at the motion signature's times and at its end,
 * each sample resolved and planted as the performance displays it, and every
 * body collider tested against every fixture shape. A segment may enter a shape
 * by `ROOM`, a hand or foot inside a window that bears on that fixture by
 * `CONTACT`.
 * @param context The body and the prop readers, read at the action's start.
 * @param subjects The fixtures: the barrier, or the departure and landing
 * decks.
 * @param options A tighter check on selected body segments and time knots.
 * @returns A check of the complete crossing with the flight's rotation set,
 *   or the stationary-shape finding. The check reports the bone, fixture,
 *   depth and time of the deepest intersection past its allowance.
 */
export function prepareCrossingClearance(
  context: Pick<IAutoMovieMotionHumanActionContext, "body" | "prop" | "offset" | "subject">,
  subjects: readonly string[],
  options: ICrossingClearanceOptions = {},
): IAutoMovieResult<
  (plan: ICrossingPlan) => IAutoMovieResult<undefined, IAutoMovieMotionError, null>,
  IAutoMovieMotionError,
  null
> {
  const fixtures: IFixture[] = [];
  for (const subject of subjects.filter(first)) {
    const fixture: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, subject);
    if (
      fixture?.prop.fixed !== true ||
      fixture.prop.motion !== undefined ||
      fixture.prop.hasArticulations === true ||
      !fixture.prop.shapes?.length
    )
      return humanValidationFailure(context, [{
        kind: "affordance",
        axis: "obstacle",
        value: subject,
        reason: subject + " needs stationary collision shapes for a crossing",
        fix: "stage a fixed archetype with shaped geometry",
      }]);
    const pose: IAutoMovieRigidTransform = fixture.frame(context.offset);
    fixtures.push({
      subject,
      pose,
      shapes: fixture.prop.shapes.map(
        (shape: IAutoMoviePhysicalShape): IFixtureShape => ({
          shape,
          bounds: AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape)(
            pose,
          ),
        }),
      ),
    });
  }
  const body: IAutoMovieMotionHumanBody = context.body;
  const names: readonly AutoMovieHumanoidBone[] =
    options.bones ?? body.colliders.bones;
  const readBones: IAutoMovieSkeletonPoseResolution.IBoneDemand =
    body.poseResolution.prepareBones(names);
  // Each collider shape's bounds reader and, with each fixture shape, its
  // distance reader, prepared once where the body's shapes and the fixtures'
  // are known.
  const placed: ReturnType<typeof prepareHumanCollidersPlaced<IShape[]>> =
    prepareHumanCollidersPlaced(
      body,
      names,
      (segment: IAutoMovieMotionHumanColliders.ISegment): IShape[] =>
        segment.shapes.map(
          (shape: IAutoMoviePhysicalShape): IShape => ({
            bounds: AutoMovieEnginePhysics.preparePhysicalShapeBounds(shape),
            pairs: fixtures.flatMap(
              (fixture: IFixture, place: number): IPair[] =>
                fixture.shapes.map(
                  (barrier: IFixtureShape): IPair => ({
                    place,
                    barrier,
                    gap: AutoMovieEnginePhysics.preparePhysicalShapePairDistance(
                      shape,
                      barrier.shape,
                    ),
                  }),
                ),
            ),
          }),
        ),
    );
  const resolve: ReturnType<typeof prepareResolveHumanPosture> = prepareResolveHumanPosture(
    body,
  );
  const plant: ReturnType<typeof prepareFitHumanPlants> = prepareFitHumanPlants(
    body,
  );
  const room: number = options.allowance ?? CROSSING_CLEARANCE_DATA_ROOM;
  return { success: true, value: check };

  function check(plan: ICrossingPlan): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
    interface IBarrier {
      fixture: IFixture;
      bearing: ReturnType<typeof prepareBearing>;
    }
    const barriers: readonly IBarrier[] = fixtures.map(
      (
        fixture: IFixture,
      ): IBarrier => ({
        fixture,
        bearing: prepareBearing(plan.contacts, fixture.subject),
      }),
    );
    function deepest(
      t: number,
      posture: IAutoMovieMotionHumanPosture,
      before: ICollision | undefined,
    ): ICollision | undefined {
      const ratio: number = t / plan.end;
      const posed: IAutoMoviePose = plant(
        body.projection(resolve(posture).pose),
        posture.limbs,
      ).pose;
      let collision: ICollision | undefined = before;
      for (const { bone, pose, prepared } of placed(readBones.map(posed))) {
        for (const { bounds: boundsOf, pairs } of prepared) {
          const bounds: IAutoMoviePhysicalShapeBounds.IResult = boundsOf(pose);
          for (const { place, barrier, gap: gapOf } of pairs) {
            const { fixture, bearing } = barriers[place]!;
            if (!overlap(bounds, barrier.bounds)) continue;
            const allowance: number = bearing(bone, ratio)
              ? CROSSING_CLEARANCE_DATA_CONTACT
              : room;
            const gap: number = gapOf(pose, fixture.pose);
            const excess: number = -gap - allowance;
            if (excess > (collision?.excess ?? 0))
              collision = {
                bone,
                subject: fixture.subject,
                time: t,
                gap,
                excess,
              };
          }
        }
      }
      return collision;
    }
    const warnings: IAutoMovieMotionError[] = [];
    let collision: ICollision | undefined;
    let refusal: IAutoMovieResult.IFailure<null, IAutoMovieMotionError> | undefined;
    for (const t of [
      ...AutoMovieMotionHumanSignature.times(0, plan.end, options.rate),
      ...(options.marks ?? []),
      plan.end,
    ].filter(first)) {
      const observed: ReturnType<ICrossingPlan["posture"]> = plan.posture(t);
      if ("success" in observed) {
        if (!observed.success) {
          refusal = observed;
          break;
        }
        warnings.push(...(observed.warnings ?? []));
        collision = deepest(t, observed.value, collision);
      } else collision = deepest(t, observed, collision);
    }
    if (collision !== undefined) {
      const blocked: ReturnType<typeof humanValidationFailure> = humanValidationFailure(context, [{
        kind: "reach",
        axis: "obstacle",
        value: collision.subject,
        reason:
          collision.bone +
          " intersects " +
          collision.subject +
          " by " +
          (-collision.gap).toFixed(3) +
          " m at " +
          collision.time.toFixed(3) +
          " s",
        fix: "change the approach, crossing clearance or staging of the supports",
      }], collision.time);
      return withContactWarnings(refusal === undefined ? blocked : {
        ...refusal,
        errors: [...blocked.errors, ...refusal.errors],
      }, { warnings });
    }
    if (refusal !== undefined) return withContactWarnings(refusal, { warnings });
    return { success: true, value: undefined, ...(warnings.length ? { warnings } : {}) };
  }
}
