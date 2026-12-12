import type {
  IAutoMovieHumanBindBone,
  IAutoMovieHumanBonePlacement,
  IAutoMovieMotionError,
  IAutoMoviePolygonBodyCue,
  IAutoMovieResult,
} from "@automovie/interface";
import { Quaternion, Vector3 } from "three";

import type { AutoMovieRenderHumanPolygon } from "../../scene/AutoMovieRenderHumanPolygon";
import type { IHumanPolygonActorFrame } from "./IHumanPolygonActorFrame";
import type { IHumanPolygonCueTiming } from "./IHumanPolygonCueTiming";
import type { IHumanPolygonPosed } from "./IHumanPolygonPosed";
import type { IHumanPolygonPreparedCue } from "./IHumanPolygonPreparedCue";
import { polygonCueFinding } from "./polygonCueFinding";
import { readPolygonActorFrame } from "./readPolygonActorFrame";
import { readPolygonBoneFrame } from "./readPolygonBoneFrame";

/**
 * Prepare rigid visual cues for one polygon drawing on its source clock.
 */
export function prepareHumanPolygonPresentation(
  presentation: AutoMovieRenderHumanPolygon.IPresentation,
  bones: ReadonlyMap<string, IAutoMovieHumanBindBone>,
  emitted: Pick<ReadonlySet<string>, "has">,
): IAutoMovieResult<
  (seconds: number, actorWorld?: IHumanPolygonActorFrame) => IAutoMovieResult<IHumanPolygonPosed, IAutoMovieMotionError, IHumanPolygonPosed | null>,
  IAutoMovieMotionError
> {
  const {
    subject,
    poseAt,
    actorFrameAt,
  }: AutoMovieRenderHumanPolygon.IPresentation = presentation;
  const children: Map<string, string[]> = new Map();
  for (const { bone, parent } of bones.values()) {
    if (parent === null) continue;
    const siblings: string[] | undefined = children.get(parent);
    if (siblings === undefined) children.set(parent, [bone]);
    else siblings.push(bone);
  }

  const cuesByBone: Map<string, IHumanPolygonPreparedCue> = new Map();
  const errors: IAutoMovieMotionError[] = [];
  let firstCue: number = Infinity;
  for (const [index, cue] of presentation.cues.entries()) {
    if (cue.subject !== subject) continue;
    if (!bones.has(cue.bone)) {
      errors.push(polygonCueFinding(cue, index, {
        kind: "participant", axis: "bone", value: cue.bone,
        expected: "A bone in the actor's polygon skeleton.",
        reason: `Unsupported polygon cue target: ${cue.bone}`,
        fix: "Name a bone that belongs to this polygon actor.",
      }));
      continue;
    }
    if (cue.at < 0 || cue.duration < 0) {
      const axis: "at" | "duration" = cue.at < 0 ? "at" : "duration";
      errors.push(polygonCueFinding(cue, index, {
        kind: "parameter", axis, value: cue[axis],
        expected: "A nonnegative time in shot-local seconds.",
        reason: `Invalid polygon cue timing: ${cue.bone}`,
        fix: "Use a nonnegative second or duration.",
      }));
      continue;
    }

    const subtree: string[] = [cue.bone];
    const selected: Set<string> = new Set(subtree);
    let hasEmittedPart: boolean = false;
    for (const bone of subtree) {
      hasEmittedPart ||= emitted.has(bone);
      for (const child of children.get(bone) ?? []) {
        if (selected.has(child)) throw new Error(`Cyclic polygon skeleton branch: ${child}`);
        selected.add(child);
        subtree.push(child);
      }
    }
    const overlap: string | undefined = subtree.find((bone: string): boolean => cuesByBone.has(bone));
    if (overlap !== undefined) {
      errors.push(polygonCueFinding(cue, index, {
        kind: "channel", axis: "bone", value: overlap,
        expected: "A subtree disjoint from the actor's other admitted body cues.",
        reason: `Overlapping polygon cue subtree: ${overlap}`,
        fix: "Target a different independent branch or remove the duplicate claim.",
      }));
      continue;
    }
    if (!hasEmittedPart) {
      errors.push(polygonCueFinding(cue, index, {
        kind: "participant", axis: "bone", value: cue.bone,
        expected: "A subtree containing a visible polygon part.",
        reason: `Unsupported polygon cue target: ${cue.bone}`,
        fix: "Target a branch with an emitted polygon part.",
      }));
      continue;
    }

    // Authored cue admission measures the quaternion norm. Registered
    // skeletal placements use the drawing's separate squared-norm tolerance.
    const { x, y, z, w }: IAutoMoviePolygonBodyCue["rotation"] = cue.rotation;
    const norm: number = Math.hypot(x, y, z, w);
    if (Math.abs(norm - 1) > 1e-6) {
      errors.push(polygonCueFinding(cue, index, {
        kind: "parameter", axis: "rotation", value: norm,
        expected: "A rotation whose quaternion norm differs from one by at most 0.000001.",
        reason: `Invalid polygon rotation: ${cue.bone}`,
        fix: "Provide a unit quaternion for the requested turn.",
      }));
      continue;
    }
    const timing: IHumanPolygonCueTiming = {
      at: cue.at,
      duration: cue.duration,
      rotation: new Quaternion(x / norm, y / norm, z / norm, w / norm),
    };
    let prepared: IHumanPolygonPreparedCue;
    if (cue.kind === "bend") {
      prepared = { ...timing, kind: cue.kind, bone: cue.bone };
    } else {
      const translation: Vector3 = new Vector3(
        cue.translation.x,
        cue.translation.y,
        cue.translation.z,
      );
      const released: Map<string, IHumanPolygonActorFrame> = new Map();
      const staged: ReturnType<typeof readPolygonActorFrame> = readPolygonActorFrame(
        actorFrameAt,
        cue.at,
        subject,
      );
      if (!staged.success) {
        errors.push(...staged.errors);
        continue;
      }
      const actor: IHumanPolygonActorFrame = staged.value;

      // Capture the branch's world placement once so later poses and actor
      // staging cannot drive the released parts.
      let duplicate: string | undefined;
      for (const placement of poseAt(cue.at).posed) {
        if (!selected.has(placement.bone)) continue;
        if (released.has(placement.bone)) {
          duplicate = placement.bone;
          break;
        }
        const frame: IHumanPolygonActorFrame = readPolygonBoneFrame(placement);
        frame.position.applyQuaternion(actor.rotation).add(actor.position);
        frame.rotation.premultiply(actor.rotation);
        released.set(placement.bone, frame);
      }
      const origin: IHumanPolygonActorFrame | undefined = released.get(
        cue.bone,
      );
      if (duplicate !== undefined || origin === undefined || released.size !== subtree.length) {
        errors.push(polygonCueFinding(cue, index, {
          kind: "base", axis: "bone",
          value: duplicate ?? subtree.find((bone: string): boolean => !released.has(bone)) ?? cue.bone,
          expected: "One evaluated placement for every joint in the detached subtree.",
          reason: duplicate === undefined
            ? `Incomplete polygon release pose: ${cue.bone}`
            : `Duplicate polygon release placement: ${duplicate}`,
          fix: "Provide the complete evaluated pose at the release second.",
        }));
        continue;
      }
      prepared = {
        ...timing,
        kind: cue.kind,
        pivot: origin.position,
        released,
        translation,
      };
    }
    firstCue = Math.min(firstCue, cue.at);
    for (const bone of subtree) cuesByBone.set(bone, prepared);
  }

  function sample(
    seconds: number,
    actorWorld?: IHumanPolygonActorFrame,
  ): IAutoMovieResult<IHumanPolygonPosed, IAutoMovieMotionError, IHumanPolygonPosed | null> {
    const pose: IHumanPolygonPosed = poseAt(seconds);
    if (seconds < firstCue || cuesByBone.size === 0)
      return { success: true, value: pose };
    const live: Map<string, IAutoMovieHumanBonePlacement> = new Map(
      pose.posed.map(
        (
          placement: IAutoMovieHumanBonePlacement,
        ): [string, IAutoMovieHumanBonePlacement] => [
          placement.bone,
          placement,
        ],
      ),
    );
    const deltas: Map<IHumanPolygonPreparedCue, IHumanPolygonActorFrame> =
      new Map();
    let actor: IHumanPolygonActorFrame | undefined = actorWorld;
    let actorErrors: readonly IAutoMovieMotionError[] | undefined;
    let missingPivots: Set<string> | undefined;
    let inverseActorRotation: Quaternion | undefined;
    const value: IHumanPolygonPosed = {
      posed: pose.posed.map(
        (
          placement: IAutoMovieHumanBonePlacement,
        ): IAutoMovieHumanBonePlacement => {
          const cue: IHumanPolygonPreparedCue | undefined = cuesByBone.get(
            placement.bone,
          );
          if (cue === undefined || seconds < cue.at) return placement;
          const amount: number =
            cue.duration === 0
              ? 1
              : Math.min(1, (seconds - cue.at) / cue.duration);
          if (amount === 0) return placement;

          let delta: IHumanPolygonActorFrame | undefined = deltas.get(cue);
          if (delta === undefined) {
            const rotation: Quaternion = new Quaternion().slerp(
              cue.rotation,
              amount,
            );
            if (cue.kind === "bend") {
              const joint: IAutoMovieHumanBonePlacement | undefined = live.get(
                cue.bone,
              );
              if (joint === undefined) {
                (missingPivots ??= new Set()).add(cue.bone);
                return placement;
              }
              const frame: IHumanPolygonActorFrame = readPolygonBoneFrame(joint);

              // Conjugating the local rotation gives the same turn in body
              // coordinates, which the flat descendant placements share.
              rotation
                .premultiply(frame.rotation)
                .multiply(frame.rotation.invert());
              delta = { position: frame.position, rotation };
            } else {
              if (actor === undefined) {
                if (actorErrors !== undefined) return placement;
                const staged: ReturnType<typeof readPolygonActorFrame> =
                  readPolygonActorFrame(actorFrameAt, seconds, subject);
                if (!staged.success) {
                  actorErrors = staged.errors;
                  return placement;
                }
                actor = staged.value;
              }
              inverseActorRotation ??= actor.rotation.clone().invert();
              delta = {
                position: cue.pivot
                  .clone()
                  .addScaledVector(cue.translation, amount),
                rotation,
              };
            }
            deltas.set(cue, delta);
          }

          // Admit the raw placement before a release can replace it.
          let frame: IHumanPolygonActorFrame = readPolygonBoneFrame(placement);
          if (cue.kind === "bend") {
            frame.position
              .sub(delta.position)
              .applyQuaternion(delta.rotation)
              .add(delta.position);
            frame.rotation.premultiply(delta.rotation);
          } else {
            const release: IHumanPolygonActorFrame | undefined =
              cue.released.get(placement.bone);
            if (
              release === undefined ||
              actor === undefined ||
              inverseActorRotation === undefined
            )
              throw new Error(
                `Missing polygon release frame: ${placement.bone}`,
              );

            // Existing groups are actor-local. Cancel the live parent frame
            // so the renderer applies it once and reaches the intended world pose.
            frame = {
              position: release.position
                .clone()
                .sub(cue.pivot)
                .applyQuaternion(delta.rotation)
                .add(delta.position)
                .sub(actor.position)
                .applyQuaternion(inverseActorRotation),
              rotation: release.rotation
                .clone()
                .premultiply(delta.rotation)
                .premultiply(inverseActorRotation),
            };
          }
          return {
            bone: placement.bone,
            position: { x: frame.position.x, y: frame.position.y, z: frame.position.z },
            rotation: { x: frame.rotation.x, y: frame.rotation.y, z: frame.rotation.z, w: frame.rotation.w },
          };
        },
      ),
    };
    if (missingPivots !== undefined)
      return {
        success: false,
        value: null,
        errors: [
          ...(actorErrors ?? []),
          ...Array.from(missingPivots, (bone: string): IAutoMovieMotionError => ({
            domain: "motion", kind: "base", severity: "error",
            performer: subject, act: "bend", instance: 0, axis: "bone",
            path: "$input.poseAt.posed", value: { shotSeconds: seconds, bone },
            expected: "The evaluated placement of the active bend's joint.",
            reason: `Missing polygon bend pivot: ${bone}`,
            fix: "Return the complete evaluated pose at this source second.",
            feasible: null, location: { subject, act: "bend" },
          })),
        ],
      };
    return actorErrors === undefined
      ? { success: true, value }
      : { success: false, value, errors: actorErrors };
  }
  return errors.length === 0
    ? { success: true, value: sample }
    : { success: false, value: sample, errors };
}
