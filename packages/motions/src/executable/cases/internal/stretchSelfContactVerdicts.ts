import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKinematics,
  AutoMovieEnginePhysics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPerformance,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanColliderPlacementPlace } from "../../../internal/collider-placement/prepareHumanColliderPlacementPlace";
import type { IMotionCaptureCase } from "../../internal/IMotionCaptureCase";
import { everydayVerdicts } from "./everydayVerdicts";

/** Read the right-sided poses' displayed contacts at film rate across the hold. */
export function stretchSelfContactVerdicts(
  performance: IAutoMovieMotionHumanPerformance.IView,
  body: IAutoMovieMotionHumanBody,
  kind: "crossBody" | "quadriceps" | "tree",
  from: number,
  to: number,
): IAutoMovieResult<IMotionCaptureCase.IVerdict[], IAutoMovieMotionError, null> {
  const place = (frame: IAutoMovieHumanoidSurfaces.IFrame) => {
    const resolve = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePointNormal(frame);
    return (bones: IAutoMovieResolvedBones) => resolve(bones[AutoMovieEngineBoneIndex[frame.bone]]!);
  };
  const samples: number = Math.ceil((to - from) * 48);
  const times: number[] = Array.from({ length: samples + 1 }, (_, i) => Math.min(to, from + i / 48));
  const displayed = performance.frame({
    people: [{ subject: "a", bones: "all" }],
    instants: times,
  });
  if (!displayed.success) return { ...displayed, value: null };
  const { regions, sockets } = body.surfaces;
  const elbow = place(regions.elbowRight);
  const sole = place(sockets.soleRight);
  const leftPalm = place(regions.palmLeft);
  const rightPalm = place(regions.palmRight);
  const sternum = place(regions.sternum);
  const shank: AutoMovieHumanoidBone = kind === "tree" ? "leftLowerLeg" : "rightLowerLeg";
  const colliders = prepareHumanColliderPlacementPlace(
    body.colliders.segments.filter(({ bone }) => bone === shank),
    ({ shapes }) => shapes.map(AutoMovieEnginePhysics.preparePhysicalShapeSegmentDistance),
  );
  let separation: number = 0;
  let ankleDistance: number = 0;
  let palms: number = 0;
  let angle: number = 0;
  let reach: number = Infinity;
  let outward: number = Infinity;
  for (const time of times) {
    const shown = displayed.value(time).people[0]!;
    const bones: IAutoMovieResolvedBones = shown.bones!;
    const position = (bone: AutoMovieHumanoidBone): IAutoMovieVector3 => bones[AutoMovieEngineBoneIndex[bone]]!.worldPosition;
    if (kind === "crossBody") {
      separation = Math.max(separation, AutoMovieEngineVector3.distance(leftPalm(bones).point, elbow(bones).point));
      reach = Math.min(reach, position("rightHand").x - position("leftUpperArm").x);
      continue;
    }
    const right = rightPalm(bones);
    const contact = kind === "tree" ? sole(bones) : right;
    const distance: number = Math.min(...colliders(bones).flatMap(({ pose, prepared }) =>
      prepared.map((bind) => bind(pose)(contact.point, contact.point)),
    ));
    separation = Math.max(separation, Math.abs(distance));
    if (kind === "quadriceps") {
      const knee: IAutoMovieVector3 = position("rightLowerLeg");
      const ankle: IAutoMovieVector3 = position("rightFoot");
      const thigh: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(position("rightUpperLeg"), knee);
      const shank: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(ankle, knee);
      ankleDistance = Math.max(ankleDistance, AutoMovieEngineVector3.distance(contact.point, ankle));
      reach = Math.min(reach, 180 - AutoMovieEngineVector3.angleBetween(thigh, shank) * 180 / Math.PI);
      continue;
    }
    const medial: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      bones[AutoMovieEngineBoneIndex.leftLowerLeg]!.worldRotation,
      { x: -1, y: 0, z: 0 },
    );
    angle = Math.max(angle, 180 - AutoMovieEngineVector3.angleBetween(contact.normal, medial) * 180 / Math.PI);
    palms = Math.max(palms, AutoMovieEngineVector3.distance(leftPalm(bones).point, right.point));
    const chest = sternum(bones);
    reach = Math.min(reach, AutoMovieEngineVector3.dot(AutoMovieEngineVector3.subtract(right.point, chest.point), chest.normal));
    outward = Math.min(outward, position("rightUpperLeg").x - position("rightLowerLeg").x);
  }
  const site: number = AutoMovieEngineFilmTolerance.SITE;
  if (kind === "crossBody") return { ...displayed, value: [
    everydayVerdicts.within("opposite palm against the stretched elbow", separation, site, "mm"),
    minimum("stretched wrist beyond the opposite shoulder", reach),
  ] };
  if (kind === "quadriceps") return { ...displayed, value: [
    everydayVerdicts.within("same-side palm against the shank at its ankle", separation, site, "mm"),
    everydayVerdicts.within("hand at distal shank", ankleDistance, body.measure.shankRadius + site, "mm"),
    { name: "raised knee bends at least 130 degrees", passed: reach >= 130, detail: `${reach.toFixed(1)} degrees (minimum 130)` },
  ] };
  return { ...displayed, value: [
    everydayVerdicts.within("lifted sole against the medial calf", separation, site, "mm"),
    everydayVerdicts.within("sole faces into the calf", angle, AutoMovieEngineFilmTolerance.SITE_ATTITUDE, "deg"),
    everydayVerdicts.within("palms together", palms, site, "mm"),
    minimum("joined palms in front of the sternum", reach),
    minimum("raised knee opens to its side", outward),
  ] };
}

/** A signed world distance proves the part lies on the named side. */
function minimum(name: string, value: number): IMotionCaptureCase.IVerdict {
  return { name, passed: value > 0, detail: `${(value * 1000).toFixed(1)} mm (strictly above zero)` };
}
