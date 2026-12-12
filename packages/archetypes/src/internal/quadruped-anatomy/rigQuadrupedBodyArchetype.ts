import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { conformQuadrupedAttachments } from "../quadruped-equipment/conformQuadrupedAttachments";
import { solidsQuadrupedAttachments } from "../quadruped-equipment/solidsQuadrupedAttachments";
import type { IQuadrupedBarrelSection } from "./IQuadrupedBarrelSection";
import { ofQuadrupedBarrel } from "./ofQuadrupedBarrel";

/** A quadruped's joints and landmarks at rest. */
export function rigQuadrupedBodyArchetype(
  body: AutoMovieArchetypeQuadrupedBody.IBody,
  dimensions: Readonly<Partial<Record<AutoMovieArchetypeQuadrupedBody.Dimension, number>>>,
): AutoMovieArchetypeQuadrupedBody.IRig {
  const h: number = dimensions.withersHeight!;
  const barrel: IQuadrupedBarrelSection = ofQuadrupedBarrel(
    dimensions.girth!,
    body.section,
  );
  const trunk: number = body.lengths.trunk * h;
  const back: number = body.back * h;

  /**
   * Initial provisional chain; body connection is resolved after the torso
   * landmarks exist.
   */
  function chain(limb: AutoMovieArchetypeQuadrupedBody.Limb): IAutoMovieVector3[] {
    const fore: boolean = limb.endsWith("Fore");
    const lengths: readonly number[] = fore
      ? body.lengths.fore
      : body.lengths.hind;
    const angles: readonly number[] = fore
      ? body.stance.fore
      : body.stance.hind;
    const x: number =
      (limb.startsWith("left") ? 1 : -1) *
      ("shoulders" in body.track
        ? body.track.shoulders * h
        : barrel.halfWidth - body.track.inset);

    // Start at a provisional terminal centre on Y=0, then list joints from the top down.
    // Shared neutral construction later places the real terminal cylinder's sole on ground.
    let y: number = 0;
    let z: number = 0;
    const up: IAutoMovieVector3[] = [AutoMovieEngineVector3.create(x, 0, 0)];
    for (let k: number = 3; k >= 0; k--) {
      const angle: number = angles[k]! * AutoMovieArchetypeUnits.DEGREE;
      y += lengths[k]! * h * Math.cos(angle);
      z -= lengths[k]! * h * Math.sin(angle);
      up.push(AutoMovieEngineVector3.create(x, y, z));
    }
    const top: number = (fore ? 1 : -1) * (trunk / 2) - z;
    return up
      .reverse()
      .map(
        (p: IAutoMovieVector3): IAutoMovieVector3 =>
          AutoMovieEngineVector3.create(p.x, p.y, p.z + top),
      );
  }
  const joints: Record<AutoMovieArchetypeQuadrupedBody.Limb, IAutoMovieVector3[]> = {
    leftFore: chain("leftFore"),
    rightFore: chain("rightFore"),
    leftHind: chain("leftHind"),
    rightHind: chain("rightHind"),
  };
  const shoulder: IAutoMovieVector3 = joints.leftFore[0]!;
  const hip: IAutoMovieVector3 = joints.leftHind[0]!;
  const buttock: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    hip.y,
    shoulder.z - body.buttock * h,
  );
  const poll: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    back + body.head.poll.rise * h,
    trunk / 2 + body.head.poll.ahead * h,
  );
  const nose: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    poll.y - body.head.nose.drop * h,
    poll.z + body.head.nose.ahead * h,
  );

  // When a full barrel-depth cap would place its centre on the wrong side of
  // the trunk join, the measured croup bounds the axial cap and its collar.
  const rear: IAutoMovieVector3 = { x: 0, y: back - barrel.halfDepth, z: -trunk / 2 };
  if (!(buttock.z < rear.z)) throw new RangeError("The point of buttock must lie behind the trunk join");
  const shortCroup: boolean = rear.z - buttock.z < barrel.halfDepth;
  const quarters: IAutoMovieVector3 = shortCroup
    ? AutoMovieEngineVector3.scale(AutoMovieEngineVector3.add(rear, buttock), 0.5)
    : { x: 0, y: buttock.y, z: buttock.z + barrel.halfDepth };
  const quartersCapDepth: number | undefined = shortCroup
    ? AutoMovieEngineVector3.distance(quarters, buttock)
    : undefined;
  const limbs: ReturnType<typeof conformQuadrupedAttachments> = conformQuadrupedAttachments(
    joints,
    solidsQuadrupedAttachments({ back, trunk, barrel, quarters, quartersCapDepth }),
    body.bones.pastern * h,
  );
  const dock: IAutoMovieVector3 = tailDock();
  const neck: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    back - body.neck.root * h,
    trunk / 2,
  );
  const neckRadius: number = body.neck.radius * h;
  return {
    back,
    trunk,
    limbs,
    buttock,
    neck,
    neckRadius,
    crest: AutoMovieEngineVector3.create(0, neck.y + neckRadius, neck.z),
    poll,
    headRadius: body.head.radius * h,
    nose,
    mouth: AutoMovieEngineVector3.create(
      0,
      nose.y + body.head.mouth * h,
      nose.z - body.head.mouth * h,
    ),
    barrel,
    quarters,
    quartersCapDepth,
    dock,
  };

  /** The tail follows the croup's rearward axis and its dorsal semi-axis. */
  function tailDock(): IAutoMovieVector3 {
    const drop: number = body.tail.dock * barrel.halfDepth;
    if (quartersCapDepth === undefined)
      return { x: 0, y: quarters.y + drop, z: quarters.z - drop };
    const axis: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(buttock, quarters);
    const uy: number = axis.y / quartersCapDepth;
    const uz: number = axis.z / quartersCapDepth;
    // The measured dock height is relative to the standing hip. The
    // provisional buttock predates the digit cylinder’s sole clearance.
    const y: number = limbs.leftHind[0]!.y + drop;
    const dy: number = y - quarters.y;
    // Intersect the authored tail-base height with the sagittal cap ellipse.
    const a: number = (uz / quartersCapDepth) ** 2 + (uy / barrel.halfDepth) ** 2;
    const b: number = dy * uy * uz * (1 / quartersCapDepth ** 2 - 1 / barrel.halfDepth ** 2);
    const c: number = (dy * uy / quartersCapDepth) ** 2 + (dy * uz / barrel.halfDepth) ** 2 - 1;
    const discriminant: number = b * b - a * c;
    if (discriminant >= 0) {
      const dz: number = (-b - Math.sqrt(discriminant)) / a;
      if (dy * uy + dz * uz >= 0) return { x: 0, y, z: quarters.z + dz };
    }
    const upward: IAutoMovieVector3 = { x: 0, y: -uz, z: uy };
    return AutoMovieEngineVector3.addScaled(
      AutoMovieEngineVector3.addScaled(quarters, axis, body.tail.dock),
      upward,
      drop,
    );
  }
}
