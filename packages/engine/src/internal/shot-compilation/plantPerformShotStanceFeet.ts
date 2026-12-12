import {
  AutoMovieHumanoidBone,
  IAutoMovieBeatEndActorState,
  IAutoMovieBeatEndFootPlant,
  IAutoMovieMotion,
  IAutoMovieQuaternion,
  IAutoMovieSceneNode,
  IAutoMovieSkeleton,
  IAutoMovieVector3,
  type IAutoMovieFootPlant,
  type IAutoMovieJointAxes,
  type IAutoMoviePerformedShot,
  type IAutoMoviePlantPerformShotStanceFeet,
  type IAutoMoviePlantedFeet,
  type IAutoMovieRestFrame,
  type IAutoMovieStagedSet,
  type IAutoMovieTimedGround,
} from "@automovie/interface";

import { AutoMovieEngineSkeletonPose } from "../../kinematics/AutoMovieEngineSkeletonPose";
import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import { AutoMovieEngineMotionPlanting } from "../../motion";
import { AutoMovieEngineMotionSampling } from "../../motion/AutoMovieEngineMotionSampling";
import { AutoMovieEngineSpace } from "../../space/AutoMovieEngineSpace";
import { AutoMovieEngineText } from "../../text/AutoMovieEngineText";
import { STATIC_SUPPORT_HEIGHT_EPSILON } from "../motion-stance/STATIC_SUPPORT_HEIGHT_EPSILON";
import { sampleStanceTimes } from "../motion-stance/sampleStanceTimes";
import type { IStageGround } from "../scene-staging/IStageGround";
import { prepareStageSupport } from "../scene-staging/prepareStageSupport";
import type { IScopedGaitGround } from "./IScopedGaitGround";
import type { IStanceAdmission } from "./IStanceAdmission";
import { checkScopedGaitContacts } from "./checkScopedGaitContacts";

/**
 * Pin the stance feet of every gait-bearing or resumed actor clip, replacing
 * the clip in `motions` and returning the world-space plants a later beat can
 * resume.
 *
 * An actor is planted when its clip carries a gait cycle or the previous beat
 * left it opening plants, and it has a rig and a staged node; a static
 * gesture or hold clip keeps its authored key grid. Opening plants are
 * converted from scene world space into the actor's model frame for the
 * solve, and the new plants back into world space, exactly once. With a scene
 * space, its world ground height is carried into the model frame for contact;
 * otherwise the model-space `y = 0` plane is the ground. The conversion
 * assumes the unit-scale, yaw-only actor transform `stageScene` emits. A rig
 * with no recognized foot plants nothing, and its clip is left untouched so a
 * host's own plant measurements are not shadowed. Actors are processed in
 * code-unit order of their ids, which is the order of the returned entries.
 *
 * Shot admission checks scoped actors' sampled root positions and opening
 * pins against their named surfaces. When a grounded window contains a full
 * gait cycle and resolves a foot over eligible support, a plant or the gait's
 * model-ground origin must meet that support. Window changes appear at exact
 * seconds on the sample clock. Empty windows hand grounding to the authored
 * carrier or airborne action and do not plant against the scene-wide
 * surface.
 *
 * @param props.staged The validated stage result.
 * @param props.motions The compiled clips by node id; planted clips replace
 *   theirs.
 * @param props.previous The prior beat's end state, or null.
 * @param props.skeleton Rig lookup; null for a node with no skeleton.
 * @param props.jointAxes Per-node joint axes the renderer uses, when
 *   supplied.
 * @param props.restFrames Per-node rest frames the renderer uses, when
 *   supplied.
 * @param admission Shot duration in seconds and collector for explicit
 *   support. Omission retains ordinary unscoped planting.
 * @returns One entry per planted actor, plants in world metres.
 */
export function plantPerformShotStanceFeet(
  props: IAutoMoviePlantPerformShotStanceFeet.IProps,
  admission?: IStanceAdmission,
): IAutoMoviePerformedShot.IPlant[] {
  const plants: IAutoMoviePerformedShot.IPlant[] = [];
  const space: IAutoMovieStagedSet["scene"]["space"] | null =
    props.staged.scene.space ?? null;
  const worldGround: ((x: number, z: number) => number) | undefined =
    space === null ? undefined : AutoMovieEngineSpace.spaceGround(space);
  const scopes: ReturnType<typeof prepareStageSupport> =
    admission === undefined ? [] : prepareStageSupport(props.staged);
  const actors: string[] = [
    ...Object.keys(props.motions),
    ...scopes.map((ground: IStageGround): string => ground.node),
  ]
    .filter(
      (node: string, index: number, nodes: string[]): boolean =>
        nodes.indexOf(node) === index,
    )
    .sort(AutoMovieEngineText.compareCodeUnits);
  for (const actor of actors) {
    const motion: IAutoMovieMotion | undefined = props.motions[actor];
    let prior: IAutoMovieBeatEndActorState["footPlants"] =
      (props.previous?.actors ?? []).find(
        (entry: IAutoMovieBeatEndActorState): boolean => entry.node === actor,
      )?.footPlants ?? null;
    const scope: IStageGround | undefined = scopes.find(
      (ground: IStageGround): boolean => ground.node === actor,
    );
    const gait: IAutoMovieMotion["gaitCycle"] = motion?.gaitCycle;
    const gaitBearing: boolean = gait !== null && gait !== undefined;
    const eligible: boolean =
      motion !== undefined && (prior !== null || gaitBearing);
    if (!eligible && scope === undefined) continue;
    const node: IAutoMovieSceneNode | undefined = props.staged.scene.nodes.find(
      (entry: IAutoMovieSceneNode): boolean => entry.id === actor,
    );
    if (node === undefined) continue;
    const translation: IAutoMovieVector3 = node.transform.translation;
    const rotation: IAutoMovieQuaternion = node.transform.rotation;
    const inverse: IAutoMovieQuaternion =
      AutoMovieEngineQuaternion.inverse(rotation);
    function toModel(point: IAutoMovieVector3): IAutoMovieVector3 {
      return AutoMovieEngineQuaternion.rotateVector(
        inverse,
        AutoMovieEngineVector3.subtract(point, translation),
      );
    }
    function toWorld(point: IAutoMovieVector3): IAutoMovieVector3 {
      return AutoMovieEngineVector3.add(
        translation,
        AutoMovieEngineQuaternion.rotateVector(rotation, point),
      );
    }

    let support: IAutoMovieTimedGround | undefined;
    let sampleRoot:
      | ReturnType<typeof AutoMovieEngineMotionSampling.prepareSampleRoot>
      | undefined;
    const path: string = `$compiled[${JSON.stringify(actor)}].support`;
    const groundEvidence: IScopedGaitGround[] = [];
    if (scope !== undefined && admission !== undefined) {
      const groundByWindow: (IScopedGaitGround | undefined)[] = [];
      const last: number = scope.windowStarts[scope.windowStarts.length - 1]!;
      if (last > admission.duration) {
        admission.out.push(
          "range",
          path,
          "last support window must begin within the shot duration",
          last,
        );
        continue;
      }
      if (scope.at(0, translation) === undefined) prior = null;
      for (const plant of prior ?? []) {
        const floor: number | null | undefined = scope.at(0, plant.position);
        if (
          floor === null ||
          (floor !== undefined &&
            Math.abs(floor - plant.position.y) > STATIC_SUPPORT_HEIGHT_EPSILON)
        )
          admission.out.push(
            "range",
            path,
            `opening plant for ${plant.foot} must still lie on its admitted support`,
            plant.position,
          );
      }

      let failed: boolean = false;
      support = {
        boundaries: scope.boundaries.filter(
          (time: number): boolean =>
            motion !== undefined && time <= motion.duration,
        ),
        at: (
          time: number,
          point: IAutoMovieVector3,
          kind: "root" | "foot",
        ): number | null => {
          const world: IAutoMovieVector3 = toWorld(point);
          const height: number | null | undefined = scope.at(time, world);
          if (height === null && kind === "root" && !failed) {
            admission.out.push(
              "range",
              path,
              "sampled actor trajectory must lie on an eligible support footprint",
              { time, position: world },
            );
            failed = true;
          }
          if (
            gaitBearing &&
            height !== null &&
            height !== undefined &&
            motion !== undefined &&
            time <= motion.duration
          ) {
            const window: number = scope.indexAt(time);
            let evidence: IScopedGaitGround | undefined = groundByWindow[window];
            if (evidence === undefined) {
              evidence = { window, low: Infinity, high: -Infinity };
              groundByWindow[window] = evidence;
              groundEvidence.push(evidence);
            }
            if (kind === "root") {
              const offset: number = world.y - height;
              evidence.low = Math.min(evidence.low, offset);
              evidence.high = Math.max(evidence.high, offset);
            } else if (evidence.foot === undefined)
              evidence.foot = { time, position: world, height };
          }
          return height === null || height === undefined
            ? null
            : height - translation.y;
        },
      };

      // The compiled clip may end before the shot. A later support boundary
      // still applies to the actor's held terminal position.
      sampleRoot =
        motion === undefined
          ? undefined
          : AutoMovieEngineMotionSampling.prepareSampleRoot(motion);
      const terminalRoot: IAutoMovieVector3 =
        (motion === undefined
          ? undefined
          : sampleRoot!(motion.duration)?.translation) ?? { x: 0, y: 0, z: 0 };
      for (const time of scope.boundaries) {
        if (time > admission.duration) break;
        if (motion !== undefined && time <= motion.duration) continue;
        support.at(time, terminalRoot, "root");
      }
    }

    const rig: IAutoMovieSkeleton | null = eligible
      ? props.skeleton(actor)
      : null;
    if (motion === undefined) continue;
    if (rig === null) {
      if (support !== undefined) {
        for (const time of sampleStanceTimes(
          motion.duration,
          undefined,
          support.boundaries,
        ))
          support.at(
            time,
            sampleRoot!(time)?.translation ?? {
              x: 0,
              y: 0,
              z: 0,
            },
            "root",
          );
      }
      continue;
    }
    let modelGround: ((x: number, z: number) => number) | undefined;
    if (scope === undefined && worldGround !== undefined) {
      const ground: (x: number, z: number) => number = worldGround;
      modelGround = (x: number, z: number): number => {
        const plan: IAutoMovieVector3 = toWorld({ x, y: 0, z });
        return toModel({ x: plan.x, y: ground(plan.x, plan.z), z: plan.z }).y;
      };
    }
    const jointAxes:
      | Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>
      | undefined = props.jointAxes?.(actor);
    const restFrames:
      | Partial<Record<AutoMovieHumanoidBone, IAutoMovieRestFrame>>
      | undefined = props.restFrames?.(actor);
    const planted: IAutoMoviePlantedFeet =
      AutoMovieEngineMotionPlanting.preparePlantStanceFeet({
        skeleton: rig,
        jointAxes,
        restFrames,
        poseResolution:
          AutoMovieEngineSkeletonPose.prepareSkeletonPoseResolution(
            rig,
            jointAxes,
            restFrames,
          ),
        groundY: modelGround,
        support,
      })(
        motion,
        (prior ?? []).map(
          (
            plant: IAutoMovieBeatEndFootPlant,
          ): Pick<IAutoMovieFootPlant, "foot" | "position"> => ({
            foot: plant.foot,
            position: toModel(plant.position),
          }),
        ),
      );
    if (
      admission !== undefined &&
      scope !== undefined &&
      gait !== null &&
      gait !== undefined &&
      groundEvidence.length > 0
    )
      checkScopedGaitContacts({
        scope,
        period: gait.period,
        duration: motion.duration,
        plants: planted.plants,
        groundEvidence,
        out: admission.out,
        path,
      });
    if (planted.plants.length === 0) continue;
    props.motions[actor] = planted.motion;
    plants.push({
      node: actor,
      plants: planted.plants.map(
        (plant: IAutoMovieFootPlant): IAutoMovieBeatEndFootPlant => ({
          ...plant,
          position: toWorld(plant.position),
          // A velocity turns with the actor but does not move with it.
          ...(plant.touchdown === undefined
            ? {}
            : {
                touchdown: AutoMovieEngineQuaternion.rotateVector(
                  rotation,
                  plant.touchdown,
                ),
              }),
        }),
      ),
    });
  }
  return plants;
}
