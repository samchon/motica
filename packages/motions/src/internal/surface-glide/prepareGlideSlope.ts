import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanMaterialContactFace } from "../material-contact/geometry/IHumanMaterialContactFace";
import { humanMaterialContactPerimeter } from "../material-contact/geometry/humanMaterialContactPerimeter";
import { prepareHumanMaterialContactWorld } from "../material-contact/geometry/prepareHumanMaterialContactWorld";
import { prepareHumanMaterialContact } from "../material-contact/site/prepareHumanMaterialContact";
import type { IHumanPreparedMaterialContactSite } from "../material-contact/site/IHumanPreparedMaterialContactSite";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { UP } from "../reference-frames/UP";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import type { IGlideSlope } from "./IGlideSlope";
import type { IGlideSlopeEdge } from "./IGlideSlopeEdge";
import { NORMAL } from "./prepareGlideSlope-operations/NORMAL";

/**
 * Resolve a finite, fixed ski deck at the start of the glide.
 *
 * The authored heading and grade must match the deck's tangent plane.
 */
export function prepareGlideSlope(
  context: Pick<IAutoMovieMotionHumanActionContext, "prop" | "offset">,
  subject: string,
  expected: IAutoMovieQuaternion,
): IAutoMovieResult<IGlideSlope, IAutoMovieMotionError, null> {
  const read: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, subject);
  if (read === undefined) return refuse(`the scene has no slope named ${subject}`);
  const faces: IAutoMovieAffordance[] = (read.prop.affordances ?? []).filter(
    (site: IAutoMovieAffordance): boolean =>
      site.kind === "surface" &&
      humanMaterialContactPerimeter(site) !== undefined,
  );
  const named: IAutoMovieAffordance | undefined =
    faces.find((site: IAutoMovieAffordance): boolean => site.id === "top") ??
    (faces.length === 1 ? faces[0] : undefined);
  if (
    named === undefined ||
    read.prop.fixed !== true ||
    read.prop.motion !== undefined ||
    read.prop.hasArticulations === true
  )
    return refuse(`${subject} needs one fixed bearing surface`);
  const site: IHumanPreparedMaterialContactSite | undefined =
    prepareHumanMaterialContact(read, named.id)(context.offset);
  if (site === undefined)
    return refuse(`${subject} has no face at ${named.id}`);
  const opening: ReturnType<typeof site.opening> = site.opening();
  if (!opening.success) return { ...opening, value: null };
  const face: IHumanMaterialContactFace = opening.value;
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    face.frame.rotation,
    UP,
  );
  if (
    AutoMovieEngineVector3.dot(
      normal,
      AutoMovieEngineQuaternion.rotateVector(expected, UP),
    ) < NORMAL
  )
    return withContactWarnings(refuse(
      `${subject}/${named.id} does not match the authored grade and heading`,
    ), opening);
  const heading: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    expected,
    {
      x: 0,
      y: 0,
      z: 1,
    },
  );
  const right: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineVector3.cross(normal, heading),
  );
  const ahead: IAutoMovieVector3 = AutoMovieEngineVector3.cross(right, normal);
  const rotation: IAutoMovieQuaternion =
    AutoMovieEngineMath.quaternionFromBasis(right, normal, ahead);
  const world: ReturnType<typeof prepareHumanMaterialContactWorld> =
    prepareHumanMaterialContactWorld(face);
  const bounds: IGlideSlopeEdge[] = [];
  for (const [index, a] of face.outline.entries()) {
    const b: IAutoMovieVector3 =
      face.outline[(index + 1) % face.outline.length]!;
    const x: number = a.z - b.z;
    const z: number = b.x - a.x;
    const local: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
      x,
      y: 0,
      z,
    });
    const oriented: number[] = face.outline.map(
      (point: IAutoMovieVector3): number =>
        AutoMovieEngineVector3.dot(
          local,
          AutoMovieEngineVector3.subtract(point, a),
        ),
    );
    const positive: boolean = oriented.every(
      (value: number): boolean => value >= -1e-9,
    );
    if (
      !positive &&
      !oriented.every((value: number): boolean => value <= 1e-9)
    )
      return withContactWarnings(refuse(
        `${subject}/${named.id} needs a convex supporting outline`,
      ), opening);
    const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      face.frame.rotation,
      positive ? local : AutoMovieEngineVector3.scale(local, -1),
    );
    bounds.push({
      point: world(a),
      normal,
      across: AutoMovieEngineVector3.dot(normal, right),
      along: AutoMovieEngineVector3.dot(normal, ahead),
    });
  }
  const value: IGlideSlope = {
    rotation,
    point: named.id,
    enter: (position: IAutoMovieVector3): ReturnType<IGlideSlope["enter"]> => {
      const distance: number = AutoMovieEngineVector3.dot(
        AutoMovieEngineVector3.subtract(position, face.frame.position),
        normal,
      );
      if (Math.abs(distance) > AutoMovieEngineFilmTolerance.SITE)
        return refuse(
          `an entering sole is ${(Math.abs(distance) * 1000).toFixed(1)} mm from ${named.id}`,
        );
      return { success: true, value: AutoMovieEngineVector3.addScaled(position, normal, -distance) };
    },
    travel: (
      start: IAutoMovieVector3,
      local: IAutoMovieVector3,
      distance: number,
      curvature: number,
    ): ReturnType<IGlideSlope["travel"]> => {
      const turn: number = curvature * distance;
      for (const edge of bounds) {
        const x: number = edge.across;
        const z: number = edge.along;
        const base: number = AutoMovieEngineVector3.dot(
          edge.normal,
          AutoMovieEngineVector3.subtract(start, edge.point),
        );
        const from: number = base + x * local.x + z * local.z;
        let minimum: number = Math.min(from, from + z * distance);
        if (curvature !== 0) {
          const radial: number = local.x - 1 / curvature;
          const cos: number = x * radial + z * local.z;
          const sin: number = x * local.z - z * radial;
          function signed(angle: number): number {
            return (
              from +
              cos * (-2 * Math.sin(angle / 2) ** 2) +
              sin * Math.sin(angle)
            );
          }
          minimum = Math.min(from, signed(turn));
          const extremum: number = Math.atan2(sin, cos);
          for (let half: number = -2; half <= 2; ++half) {
            const angle: number = extremum + half * Math.PI;
            if (Math.min(0, turn) < angle && angle < Math.max(0, turn))
              minimum = Math.min(minimum, signed(angle));
          }
        }
        if (minimum < -1e-8)
          return refuse(
            `a sole's path leaves the surface ${subject}/${named.id}`,
          );
      }
      return { success: true, value: undefined };
    },
  };
  return { ...opening, value };

  function refuse(reason: string): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return refuseHumanMotion({
      kind: "affordance",
      axis: "slope",
      value: subject,
      reason,
      fix: "stage both boots on a deck whose grade matches the glide",
    }, context.offset);
  }
}
