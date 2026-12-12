import type {
  IAutoMovieModelPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { IAutoMovieArchetypeRecord } from "../../core/IAutoMovieArchetypeRecord";
import type { IQuadrupedAttachmentsParent } from "../quadruped-equipment/IQuadrupedAttachmentsParent";
import type { QuadrupedAttachmentsParent } from "../quadruped-equipment/QuadrupedAttachmentsParent";
import { readQuadrupedAttachments } from "../quadruped-equipment/readQuadrupedAttachments";
import { roundoffQuadrupedAttachments } from "../quadruped-equipment/roundoffQuadrupedAttachments";
import type { IQuadrupedBarrelBar } from "./IQuadrupedBarrelBar";
import type { IQuadrupedJointsBar } from "./IQuadrupedJointsBar";
import type { IQuadrupedJointsReadResult } from "./IQuadrupedJointsReadResult";
import { admitQuadrupedJoints } from "./admitQuadrupedJoints";
import { barrelQuadrupedJoints } from "./barrelQuadrupedJoints";
import { findQuadrupedBarrel } from "./findQuadrupedBarrel";
import { posedQuadrupedBarrel } from "./posedQuadrupedBarrel";

/**
 * Admit the neutral quadruped bars and read their fixed body connections.
 *
 * Package-private: workspace specs import it from its source path, and the
 * packed export map does not publish it.
 */
/**
 * Read and admit the five joints of every neutral limb and its parent.
 *
 * The source bar's +Y runs from its upper to its lower endpoint. A capsule's
 * height is its cylindrical span, so cap radius never changes joint length;
 * the trunk and the hindquarters are the barrel its producer published, read
 * by `QuadrupedBarrel.posed`. The returned attachment's parentLocal is
 * relative to the parent's primitive-centre TRS, not the generic skeleton's
 * upper-joint frame.
 *
 * @param animal A neutral quadruped: its producer's record and its parts with
 *   root-local rigid transforms.
 * @returns Independent limb/neck points and admitted fixed parent
 *   coordinates.
 * @throws {IAutoMovieArchetypeError} When the animal is no quadruped's.
 * @throws {RangeError} For malformed, missing, repeated or nonrigid bars,
 *   broken chains or detached upper joints.
 */
export function readQuadrupedJoints(animal: {
  archetype: string;
  record?: IAutoMovieArchetypeRecord;
  parts: readonly IAutoMovieModelPart[];
}): IQuadrupedJointsReadResult {
  const parts: readonly IAutoMovieModelPart[] = animal.parts;
  const indexed: Map<string, IAutoMovieModelPart> = new Map();
  for (const part of parts) {
    if (indexed.has(part.id))
      throw new RangeError(`Repeated quadruped part: ${part.id}`);
    indexed.set(part.id, part);
  }
  const names: readonly AutoMovieArchetypeQuadrupedBody.Bone[] = [
    "trunk",
    "hindquarters",
    "neck",
    "head",
    ...AutoMovieArchetypeQuadrupedBody.TAIL,
    ...AutoMovieArchetypeQuadrupedBody.LIMBS.flatMap(
      (
        limb: AutoMovieArchetypeQuadrupedBody.Limb,
      ): AutoMovieArchetypeQuadrupedBody.Bone[] => [
        ...AutoMovieArchetypeQuadrupedBody.BONES[limb],
      ],
    ),
  ];
  const bars: Map<AutoMovieArchetypeQuadrupedBody.Bone, IQuadrupedJointsBar> =
    new Map();
  const barrels: Record<QuadrupedAttachmentsParent, IQuadrupedBarrelBar> = {
    trunk: posedQuadrupedBarrel(animal, "trunk"),
    hindquarters: posedQuadrupedBarrel(animal, "hindquarters"),
  };
  for (const bone of names) {
    const source: IAutoMovieModelPart | undefined = indexed.get(bone);
    if (source === undefined)
      throw new RangeError(`Missing actual quadruped bar: ${bone}`);
    const published: IQuadrupedBarrelBar | undefined = findQuadrupedBarrel(
      animal,
      bone,
    );
    bars.set(
      bone,
      published === undefined
        ? admitQuadrupedJoints(source)
        : barrelQuadrupedJoints(source, published),
    );
  }
  const neck: IQuadrupedJointsBar = bar("neck");
  const head: IQuadrupedJointsBar = bar("head");
  closure(neck.to, head.from, Math.max(neck.height, head.height), "neck/head");
  closure(
    bar("trunk").from,
    bar("hindquarters").from,
    Math.max(bar("trunk").height, bar("hindquarters").height),
    "trunk/hindquarters",
  );
  const limbs: Readonly<
    Record<AutoMovieArchetypeQuadrupedBody.Limb, readonly IAutoMovieVector3[]>
  > = {
    leftFore: chain("leftFore"),
    rightFore: chain("rightFore"),
    leftHind: chain("leftHind"),
    rightHind: chain("rightHind"),
  };
  return {
    limbs,
    neck: { ...neck.from },
    attachments: readQuadrupedAttachments(limbs, {
      trunk: parent("trunk"),
      hindquarters: parent("hindquarters"),
    }),
  };

  /**
   * Require an already admitted named bar instead of asserting a map cast.
   */
  function bar(bone: AutoMovieArchetypeQuadrupedBody.Bone): IQuadrupedJointsBar {
    const found: IQuadrupedJointsBar | undefined = bars.get(bone);
    if (found === undefined)
      throw new RangeError(`Unprepared quadruped bar: ${bone}`);
    return found;
  }

  /**
   * The coarse body contract uses the barrel for both torso parents.
   */
  function parent(
    id: QuadrupedAttachmentsParent,
  ): IQuadrupedAttachmentsParent {
    const actual: IQuadrupedBarrelBar = barrels[id];
    return {
      from: actual.from,
      to: actual.to,
      section: actual.section,
      frame: actual.frame,
    };
  }

  /**
   * Every joint is simultaneously the preceding lower and following upper
   * endpoint.
   */
  function chain(
    limb: AutoMovieArchetypeQuadrupedBody.Limb,
  ): IAutoMovieVector3[] {
    const bones: readonly AutoMovieArchetypeQuadrupedBody.Bone[] =
      AutoMovieArchetypeQuadrupedBody.BONES[limb];
    const origin: IAutoMovieVector3 = bar(
      AutoMovieArchetypeQuadrupedBody.BONES[limb][0],
    ).from;
    const points: IAutoMovieVector3[] = [{ ...origin }];
    let previous: IQuadrupedJointsBar | undefined = undefined;
    for (const [index, bone] of bones.entries()) {
      const link: IQuadrupedJointsBar = bar(bone);
      if (previous !== undefined)
        closure(
          previous.to,
          link.from,
          Math.max(previous.height, link.height),
          `${limb}/${index}`,
        );
      if (
        Math.abs(link.from.x - origin.x) >
          roundoffQuadrupedAttachments(link.from, origin, link.height) ||
        Math.abs(link.to.x - origin.x) >
          roundoffQuadrupedAttachments(link.to, origin, link.height)
      )
        throw new RangeError(
          `Actual ${limb} bars do not share their neutral sagittal plane`,
        );
      points.push({ ...link.to });
      previous = link;
    }
    return points;
  }

  /**
   * One arithmetic-noise closure contract for axial and limb junctions.
   */
  function closure(
    left: IAutoMovieVector3,
    right: IAutoMovieVector3,
    length: number,
    label: string,
  ): void {
    const gap: number = Math.hypot(
      left.x - right.x,
      left.y - right.y,
      left.z - right.z,
    );
    if (gap > roundoffQuadrupedAttachments(left, right, length))
      throw new RangeError(
        `Actual quadruped junction ${label} has a gap: ${gap} m`,
      );
  }
}
