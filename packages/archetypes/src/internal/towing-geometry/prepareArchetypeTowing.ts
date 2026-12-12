import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieArchetypeError,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { ArchetypeTowingGround } from "./ArchetypeTowingGround";
import type { ArchetypeTowingSupport } from "./ArchetypeTowingSupport";
import type { IArchetypeTowingFront } from "./IArchetypeTowingFront";
import type { IArchetypeTowingOptions } from "./IArchetypeTowingOptions";
import type { IArchetypeTowingPlane } from "./IArchetypeTowingPlane";
import type { IArchetypeTowingPrepared } from "./IArchetypeTowingPrepared";
import type { IArchetypeTowingPreparedHeightResult } from "./IArchetypeTowingPreparedHeightResult";
import type { IArchetypeTowingPreparedPoseResult } from "./IArchetypeTowingPreparedPoseResult";
import { refuseTowingArchetypeTowing } from "./refuseTowingArchetypeTowing";

/**
 * Admit one producer-declared towing geometry without inferring a vehicle
 * kind.
 *
 * @param trailer Neutral source, with its own coupling/articulation frames.
 * @param coupling Source coupling contact id.
 * @param options Existing explicit axle/front data plus optional support, and
 *   optional authored ground under a single axle.
 * @returns Shared height, projection and placement operations, or the geometry
 *   finding that prevented their preparation.
 */
export function prepareArchetypeTowing<Id extends string, D extends string>(
  trailer: AutoMovieArchetype<Id, D>,
  coupling: Id,
  options: IArchetypeTowingOptions<Id>,
): AutoMovieArchetype.IAdmission<IArchetypeTowingPrepared<Id>> {
  const warnings: IAutoMovieArchetypeError[] = [];
  const support: ArchetypeTowingSupport<Id> | undefined = options.support;
  const terrain: ArchetypeTowingGround | undefined = options.ground;
  const axle: IAutoMovieVector3 = {
    ...(support?.axle ?? options.axle ?? { x: 0, y: 0, z: 0 }),
  };
  const declaredFront: IArchetypeTowingFront<Id> | undefined =
    support?.kind === "fixedGround" ? support.front : undefined;
  if (
    support !== undefined &&
    options.axle !== undefined &&
    !same(axle, options.axle)
  )
    return refuse("axle", "Explicit axle and producer support disagree");
  if (
    declaredFront !== undefined &&
    options.front !== undefined &&
    (declaredFront.turn !== options.front.turn ||
      !same(declaredFront.pivot, options.front.pivot))
  )
    return refuse("front", "Explicit front axle and producer support disagree");
  if (support?.kind === "singleAxle" && options.front !== undefined)
    return refuse(
      "support",
      "A single-axle support cannot also declare a front axle",
    );
  const selected: IArchetypeTowingFront<Id> | undefined = options.front ?? declaredFront;
  const front: IArchetypeTowingFront<Id> | null =
    selected === undefined
      ? null
      : { pivot: { ...selected.pivot }, turn: selected.turn };
  const pitchId: Id | undefined =
    support?.kind === "fixedGround" ? support.pitch : undefined;
  const hitchContact: ReturnType<typeof trailer.affordanceResult> = trailer.affordanceResult(coupling);
  const turnContact: ReturnType<typeof trailer.affordanceResult> | undefined =
    front === null ? undefined : trailer.affordanceResult(front.turn);
  const pitchContact: ReturnType<typeof trailer.affordanceResult> | undefined =
    pitchId === undefined ? undefined : trailer.affordanceResult(pitchId);
  const pitchTravel: ReturnType<typeof trailer.travel> | undefined =
    pitchId === undefined || !pitchContact?.success ? undefined : trailer.travel(pitchId);
  warnings.push(...(hitchContact.warnings ?? []), ...(turnContact?.warnings ?? []),
    ...(pitchContact?.warnings ?? []), ...(pitchTravel?.warnings ?? []));
  if (!hitchContact.success || turnContact?.success === false ||
      pitchContact?.success === false || pitchTravel?.success === false)
    return {
      success: false, value: null, warnings,
      errors: [
        ...(hitchContact.success ? [] : hitchContact.errors),
        ...(turnContact?.success === false ? turnContact.errors : []),
        ...(pitchContact?.success === false ? pitchContact.errors : []),
        ...(pitchTravel?.success === false ? pitchTravel.errors : []),
      ],
    };
  const local: IAutoMovieVector3 = { ...hitchContact.value.frame.translation };
  const pivot: IAutoMovieVector3 = front?.pivot ?? axle;
  const scale: number = Math.max(
    ...[axle, pivot, local].flatMap((p: IAutoMovieVector3): number[] => [
      Math.abs(p.x),
      Math.abs(p.y),
      Math.abs(p.z),
    ]),
  );
  if (
    Math.abs(local.x - pivot.x) > 64 * Number.EPSILON * scale ||
    (front !== null &&
      Math.abs(pivot.x - axle.x) > 64 * Number.EPSILON * scale)
  )
    return refuse(
      "coupling",
      "Planar towing requires coupling and support on one centreline",
    );
  const qy: number = local.y - pivot.y;
  const qz: number = local.z - pivot.z;
  const forward: 1 | -1 = support?.kind === "singleAxle" && qz < 0 ? -1 : 1;
  if (forward * qz <= 0)
    return refuse(
      "coupling",
      "The coupling must lie ahead along its declared towing direction",
    );
  const body: number = front === null ? 0 : pivot.z - axle.z;
  if (front !== null && body <= 0)
    return refuse("pivot", "The front axle must lie ahead of the rear axle");
  if (
    support !== undefined &&
    (axle.y <= 0 || (front !== null && pivot.y <= 0))
  )
    return refuse(
      "support",
      "Actual wheel centres require positive neutral ground clearance",
    );
  if (turnContact !== undefined) {
    const steering: IAutoMovieAffordance = turnContact.value;
    const axis: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(
      steering.frame,
      "y",
    );
    if (
      steering.kind !== "wheel" ||
      !same(steering.frame.translation, pivot) ||
      Math.abs(axis.x) > 64 * Number.EPSILON ||
      Math.abs(axis.z) > 64 * Number.EPSILON ||
      Math.abs(axis.y - 1) > 64 * Number.EPSILON
    )
      return refuse(
        "front",
        "Front steering must be the actual upright wheel articulation at the declared pivot",
      );
  }
  let pitchSign: number = 1;
  if (pitchContact !== undefined) {
    const joint: IAutoMovieAffordance = pitchContact.value;
    const axis: IAutoMovieVector3 = AutoMovieArchetypeFrame.axis(
      joint.frame,
      "y",
    );
    if (
      joint.kind !== "hinge" ||
      hitchContact.value.rides !== pitchId ||
      !same(joint.frame.translation, pivot) ||
      Math.abs(axis.y) > 64 * Number.EPSILON ||
      Math.abs(axis.z) > 64 * Number.EPSILON ||
      Math.abs(Math.abs(axis.x) - 1) > 64 * Number.EPSILON ||
      pitchTravel?.value !== 0
    )
      return refuse(
        "support",
        "Drawbar pitch must be an actual neutral sagittal hinge at the front pivot",
      );
    pitchSign = Math.sign(axis.x);
  }
  const radius: number = Math.hypot(qy, qz);
  if (radius <= 0)
    return refuse(
      "support",
      "The actual coupling lever must have represented positive length",
    );
  const free: boolean =
    support?.kind === "singleAxle" || pitchId !== undefined;

  /**
   * One lever gives both the heading projection and the exact supported pose.
   */
  function height(hitch: number, ground: number): AutoMovieArchetype.IAdmission<IArchetypeTowingPreparedHeightResult> {
    if (!free) {
      const expected: number = ground + local.y;
      if (
        Math.abs(hitch - expected) >
        64 *
          Number.EPSILON *
          Math.max(scale, Math.abs(hitch), Math.abs(expected))
      )
        return refuse(
          "support",
          "A level support cannot change coupling height; supply actual axle support or a declared drawbar hinge",
        );
      return { success: true, value: { reach: qz, pitch: 0 } };
    }
    const vertical: number = hitch - ground - pivot.y;
    const ratio: number = vertical / radius;
    if (Math.abs(ratio) >= 1)
      return refuse(
        "support",
        "The hitch height has no strictly forward projection within the actual rigid lever",
      );
    const reach: number = radius * Math.sqrt((1 - ratio) * (1 + ratio));
    if (reach <= 0)
      return refuse(
        "support",
        "The actual towing lever has no represented horizontal reach",
      );
    const angle: number =
      Math.atan2(qy, qz) - Math.atan2(vertical, forward * reach);
    return { success: true, value: { reach, pitch: Math.atan2(Math.sin(angle), Math.cos(angle)) } };
  }
  /**
   * The datum that seats the wheel on the authored plane under the solved
   * axle.
   */
  function ground(
    hitch: IAutoMovieVector3,
    theta: number,
    datum: number,
  ): AutoMovieArchetype.IAdmission<number> {
    if (terrain === undefined) return { success: true, value: datum };
    const sin: number = Math.sin(theta);
    const cos: number = Math.cos(theta);
    let reach: number = Math.abs(qz);
    const warnings: IAutoMovieArchetypeError[] = [];
    function planeAt(reach: number): AutoMovieArchetype.IAdmission<IArchetypeTowingPlane> {
      const read: ReturnType<ArchetypeTowingGround> = terrain!(hitch.x - sin * reach, hitch.z - cos * reach);
      const result: ReturnType<typeof planeAt> = "success" in read ? read : { success: true as const, value: read };
      warnings.push(...(result.warnings ?? []));
      return result;
    }
    const first: ReturnType<typeof planeAt> = planeAt(reach);
    if (!first.success) return first;
    let plane: IArchetypeTowingPlane = first.value;
    for (let attempt: number = 0; attempt < 4; attempt++) {
      const { point, normal } = plane;
      if (normal.y <= 0)
        return { ...refuse("ground", "The ground under the axle must face up"), warnings };
      if (Math.abs(normal.x * cos - normal.z * sin) > 64 * Number.EPSILON)
        return { ...refuse(
          "ground",
          "A single axle cannot stand level across ground that slopes along it",
        ), warnings };
      const base: number =
        point.y -
        (normal.x * (hitch.x - point.x) + normal.z * (hitch.z - point.z)) /
          normal.y;
      const slope: number = -(normal.x * sin + normal.z * cos) / normal.y;
      const centre: number = pivot.y / normal.y;
      const k: number = hitch.y - base - centre;
      const a: number = 1 + slope * slope;
      const disc: number =
        k * k * slope * slope - a * (k * k - radius * radius);
      if (disc < 0)
        return { ...refuse(
          "ground",
          "The hitch height has no reach within the actual lever over this ground",
        ), warnings };
      reach = (-k * slope + Math.sqrt(disc)) / a;
      if (reach <= 0)
        return { ...refuse(
          "ground",
          "The actual lever has no forward reach over this ground",
        ), warnings };
      const solved: number = base - slope * reach + centre - pivot.y;
      const read: ReturnType<typeof planeAt> = planeAt(reach);
      if (!read.success) return { ...read, warnings };
      const next: IArchetypeTowingPlane = read.value;
      if (
        next.normal.x === normal.x &&
        next.normal.y === normal.y &&
        next.normal.z === normal.z &&
        Math.abs(
          (next.point.y - point.y) * normal.y +
            normal.x * (next.point.x - point.x) +
            normal.z * (next.point.z - point.z),
        ) <=
          64 *
            Number.EPSILON *
            Math.max(1, Math.abs(point.y), Math.abs(next.point.y))
      )
        return { success: true, value: solved, warnings };
      plane = next;
    }
    return { ...refuse(
      "ground",
      "The axle's ground plane does not settle; author a plane under the whole wheel track",
    ), warnings };
  }
  const turn: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
  const tilt: ReturnType<typeof AutoMovieEngineQuaternion.prepareAxisAngle> = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 1, y: 0, z: 0 });
  return {
    success: true, warnings,
    value: {
      front: front === null ? null : { ...front, pivot: { ...front.pivot } },
      body,
      height,
      ground,
      pose,
    },
  };

  function pose(
      hitch: IAutoMovieVector3,
      ground: number,
      theta: number,
      phi: number,
  ): AutoMovieArchetype.IAdmission<IArchetypeTowingPreparedPoseResult<Id>> {
      const admitted: ReturnType<typeof height> = height(hitch.y, ground);
      if (!admitted.success) return admitted;
      const solved: IArchetypeTowingPreparedHeightResult = admitted.value;
      const travels: Partial<Record<Id, number>> = {};
      if (front !== null)
        travels[front.turn] = (theta - phi) / AutoMovieArchetypeUnits.DEGREE;
      if (pitchId !== undefined)
        travels[pitchId] =
          solved.pitch / (pitchSign * AutoMovieArchetypeUnits.DEGREE);
      const yaw: number =
        front === null ? theta + (forward < 0 ? Math.PI : 0) : phi;
      const rotation: IAutoMovieTransform["rotation"] =
        AutoMovieEngineQuaternion.multiply(
          turn(yaw / AutoMovieArchetypeUnits.DEGREE),
          tilt(front === null ? solved.pitch / AutoMovieArchetypeUnits.DEGREE : 0),
        );
      const world: IAutoMovieVector3 = {
        x: hitch.x - Math.sin(theta) * solved.reach,
        y: ground + pivot.y,
        z: hitch.z - Math.cos(theta) * solved.reach,
      };
      return {
        ...admitted,
        value: {
          placement: {
            translation: AutoMovieEngineVector3.subtract(
              world,
              AutoMovieEngineQuaternion.rotateVector(rotation, pivot),
            ),
            rotation,
            scale: { ...AutoMovieArchetypeFrame.UNIT },
          },
          travels,
        },
      };
  }

  /**
   * Coordinate contradictions are refused, rather than choosing one input
   * silently.
   */
  function same(
    a: IAutoMovieVector3 | null | undefined,
    b: IAutoMovieVector3 | null | undefined,
  ): boolean {
    return (
      a !== null &&
      a !== undefined &&
      b !== null &&
      b !== undefined &&
      a.x === b.x &&
      a.y === b.y &&
      a.z === b.z
    );
  }

  /**
   * A missing declared freedom is an actionable model/support refusal.
   */
  function refuse(axis: string, reason: string): IAutoMovieResult.IFailure<null, IAutoMovieArchetypeError> {
    return { ...refuseTowingArchetypeTowing(trailer.archetype, coupling, axis, reason), warnings };
  }
}
