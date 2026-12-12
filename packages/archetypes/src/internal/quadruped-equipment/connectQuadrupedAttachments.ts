import { AutoMovieEngineMath } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { chordQuadrupedBarrel } from "../quadruped-anatomy/chordQuadrupedBarrel";
import { solveQuadrupedRestLimb } from "../quadruped-anatomy/solveQuadrupedRestLimb";
import type { IQuadrupedAttachmentsBarrel } from "./IQuadrupedAttachmentsBarrel";
import { axisPointQuadrupedAttachments } from "./axisPointQuadrupedAttachments";
import { directionQuadrupedAttachments } from "./directionQuadrupedAttachments";
import { roundoffQuadrupedAttachments } from "./roundoffQuadrupedAttachments";

/**
 * Ground one limb's terminal cylinder and connect its provisional neutral root
 * to its parent's solid, in one canonical sagittal barrel section.
 *
 * The chain is lifted by the terminal cylinder's exact sole clearance. A root
 * outside the parent's section is moved to the section's nearest point, and the
 * first two bars are solved again, keeping all four lengths, the foot and both
 * distal directions.
 * @param initial The limb's five neutral joints, root first.
 * @param parent The parent barrel.
 * @param fore Whether the limb is a fore limb, which bends its knee back.
 * @param terminalRadius The terminal cylinder's radius, metres.
 * @returns The connected joints.
 */
export function connectQuadrupedAttachments(
  initial: readonly IAutoMovieVector3[],
  parent: IQuadrupedAttachmentsBarrel,
  fore: boolean,
  terminalRadius: number,
): IAutoMovieVector3[] {
  if (terminalRadius <= 0 || initial.length !== 5)
    throw new RangeError(
      "Neutral attachment construction requires five joints and a positive terminal radius",
    );
  const lengths: number[] = [];
  for (let index: number = 1; index < initial.length; index++) {
    const before: IAutoMovieVector3 = initial[index - 1]!;
    const current: IAutoMovieVector3 = initial[index]!;
    const length: number = Math.hypot(
      current.x - before.x,
      current.y - before.y,
      current.z - before.z,
    );
    if (
      length <= 0 ||
      Math.abs(current.x - initial[0]!.x) >
        roundoffQuadrupedAttachments(current, initial[0]!, length)
    )
      throw new RangeError(
        "Neutral attachment construction requires four positive coplanar bars",
      );
    lengths.push(length);
  }

  // This is the same flat fourth cylinder that AutoMovieArchetypeQuadrupedBody.lay emits.
  // Its centreline endpoint is not its sole when the bar is inclined.
  const terminal: number = lengths[3]!;
  const axis: IAutoMovieVector3 = {
    x: (initial[4]!.x - initial[3]!.x) / terminal,
    y: (initial[4]!.y - initial[3]!.y) / terminal,
    z: (initial[4]!.z - initial[3]!.z) / terminal,
  };
  const height: number =
    terminalRadius * Math.hypot(axis.x, axis.z) +
    terminal * Math.max(0, axis.y);
  const offset: number = height - initial[4]!.y;
  const source: IAutoMovieVector3[] = initial.map(
    (point: IAutoMovieVector3): IAutoMovieVector3 => ({
      x: point.x,
      y: point.y + offset,
      z: point.z,
    }),
  );
  const origin: IAutoMovieVector3 = source[0]!;
  if (parent.from.x !== parent.to.x)
    throw new RangeError(
      "Neutral parent barrel must stay in its sagittal plane",
    );
  const lateral: number = Math.abs(origin.x - parent.from.x);
  if (parent.section.halfWidth <= lateral)
    throw new RangeError(
      "Neutral limb plane must cut a positive section of its parent barrel",
    );

  // The limb's sagittal slice has a straight run and two half-ellipse caps.
  const section: number = chordQuadrupedBarrel(parent.section, lateral);
  const root: IAutoMovieVector3 = parent.capDepth === undefined
    ? round()
    : elliptic(parent.capDepth * section / parent.section.halfDepth);
  if (root === origin) return source;
  const distal: [number, number] = [
    directionQuadrupedAttachments(source[2]!, source[3]!),
    directionQuadrupedAttachments(source[3]!, source[4]!),
  ];
  return solveQuadrupedRestLimb(
    source,
    root,
    source[4]!,
    distal,
    fore ? -1 : 1,
  );

  /** Nearest point on a circular slice with the default cap. */
  function round(): IAutoMovieVector3 {
    const nearest: IAutoMovieVector3 = axisPointQuadrupedAttachments(origin, parent);
    const dy: number = origin.y - nearest.y;
    const dz: number = origin.z - nearest.z;
    const distance: number = Math.hypot(dy, dz);
    const tolerance: number = roundoffQuadrupedAttachments(origin, nearest, parent.section.halfDepth);
    if (distance <= section + tolerance) return origin;
    return {
      x: origin.x,
      y: nearest.y + dy * (section / distance),
      z: nearest.z + dz * (section / distance),
    };
  }

  /** Project onto the straight wall or the short cap in the same sagittal slice. */
  function elliptic(cap: number): IAutoMovieVector3 {
    const spanY: number = parent.to.y - parent.from.y;
    const spanZ: number = parent.to.z - parent.from.z;
    const span: number = Math.hypot(spanY, spanZ);
    const uy: number = spanY / span;
    const uz: number = spanZ / span;
    const dy: number = origin.y - parent.from.y;
    const dz: number = origin.z - parent.from.z;
    const axial: number = dy * uy + dz * uz;
    const radial: number = dy * -uz + dz * uy;
    const ring: number = Math.max(0, Math.min(span, axial));
    const beyond: number = axial - ring;
    if (Math.hypot(beyond / cap, radial / section) <= 1) return origin;
    if (beyond === 0) return world(axial, Math.sign(radial) * section);
    // Eberly's ellipse projection solves the Lagrange multiplier outside the
    // ellipse. The right side is strictly decreasing for lambda >= 0.
    const a: number = cap * cap;
    const b: number = section * section;
    const upper: number = Math.hypot(cap * beyond, section * radial);
    const lambda: number = AutoMovieEngineMath.bracketedBisection(
      (value: number): boolean => Math.hypot(cap * beyond / (a + value), section * radial / (b + value)) > 1,
      0,
      upper,
      Number.EPSILON * upper,
    );
    return world(ring + a * beyond / (a + lambda), b * radial / (b + lambda));

    function world(s: number, r: number): IAutoMovieVector3 {
      return { x: origin.x, y: parent.from.y + uy * s - uz * r, z: parent.from.z + uz * s + uy * r };
    }
  }
}
