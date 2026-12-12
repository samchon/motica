import { AutoMovieEngineMath, AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieQuaternion, IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeConvexCell } from "../../core/AutoMovieArchetypeConvexCell";
import type { IQuadrupedAttachmentsBarrel } from "../quadruped-equipment/IQuadrupedAttachmentsBarrel";
import type { QuadrupedAttachmentsParent } from "../quadruped-equipment/QuadrupedAttachmentsParent";
import { solidsQuadrupedAttachments } from "../quadruped-equipment/solidsQuadrupedAttachments";
import type { IQuadrupedScapulaBar } from "./IQuadrupedScapulaBar";
import { EQUINE_BREATHING_RIBCAGE } from "./EQUINE_BREATHING_RIBCAGE";
import { QUADRUPED_SCAPULA_BONES } from "./QUADRUPED_SCAPULA_BONES";
import { barQuadrupedScapula } from "./barQuadrupedScapula";
import { barrelQuadrupedBodyArchetype } from "./barrelQuadrupedBodyArchetype";
import { layQuadrupedHead as quadrupedHeadLay } from "./layQuadrupedHead";
import { layQuadrupedSkin } from "./layQuadrupedSkin";
import { pointsQuadrupedBarrel } from "./pointsQuadrupedBarrel";
import { volumeQuadrupedBarrel } from "./volumeQuadrupedBarrel";

/**
 * Lay the neutral bone bars, withers and explicitly profiled coarse ear plates,
 * then the coat over them (`layQuadrupedSkin`). The torso cells and the neck,
 * blade and limb bars it covers are transparent: they keep their mass and
 * colliders, and the skin shows where they bend.
 */
export function layQuadrupedBodyArchetype<Affordance extends string, D extends string>(
  body: AutoMovieArchetypeQuadrupedBody.IBody,
  builder: AutoMovieArchetypeBuilder<Affordance, D>,
  withers: number,
  rig: AutoMovieArchetypeQuadrupedBody.IRig,
  breathing: boolean = false,
): AutoMovieArchetypeQuadrupedBody.IBarrel {
  const h: number = withers;
  const coat: string = body.colors.coat;

  // The shares as percents of the body's mass, the printed ones' rounding removed by their own sum.
  const share: AutoMovieArchetypeQuadrupedBody.IBody["mass"] = body.mass;
  const scale: number =
    share === undefined
      ? 1
      : 100 /
        (share.trunk +
          share.withers +
          share.neck +
          share.head +
          share.tail +
          2 *
            [...share.fore, ...share.hind].reduce(
              (a: number, b: number): number => a + b,
              0,
            ));

  // The two unchanged torso solids also define neutral limb connection; their measured or authored total share is divided by their volumes.
  const half: number = rig.trunk / 2;
  const parents: Readonly<
    Record<QuadrupedAttachmentsParent, IQuadrupedAttachmentsBarrel>
  > = solidsQuadrupedAttachments(rig);
  const rear: IAutoMovieVector3 = parents.trunk.from;
  const quarters: IAutoMovieVector3 = parents.hindquarters.to;
  const generated: AutoMovieArchetypeQuadrupedBody.IBarrel = barrelQuadrupedBodyArchetype(
    rig,
  );
  const trunkVolume: number = volumeQuadrupedBarrel(
    generated.trunk.section,
    generated.trunk.length,
  );
  const quartersVolume: number = volumeQuadrupedBarrel(
    generated.hindquarters.section,
    generated.hindquarters.length,
    generated.hindquarters.capDepth,
  );
  function cell(
    id: "trunk" | "hindquarters",
    from: IAutoMovieVector3,
    to: IAutoMovieVector3,
    volume: number,
  ): void {
    const solid: AutoMovieArchetypeConvexCell.ICell = AutoMovieArchetypeConvexCell.of(
      pointsQuadrupedBarrel(generated[id].section, generated[id].length, generated[id].capDepth),
    );
    const centre: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.add(from, to), 0.5,
    );
    const rotation: IAutoMovieQuaternion = AutoMovieEngineMath.rotationBetween(
      { x: 0, y: 1, z: 0 },
      AutoMovieEngineVector3.subtract(to, from),
    );
    builder.convex(id, solid, centre, {
      color: coat,
      opacity: 0,
      rotation,
      share:
        share === undefined
          ? undefined
          : (scale * share.trunk * volume) / (trunkVolume + quartersVolume),
    });
    if (id === "trunk" && breathing)
      builder.visualMesh(EQUINE_BREATHING_RIBCAGE, solid.geometry.mesh, centre, {
        color: coat,
        opacity: 0,
        rotation,
      });
  }
  cell("trunk", rear, parents.trunk.to, trunkVolume);
  cell("hindquarters", rear, quarters, quartersVolume);
  builder.ball(
    "withers",
    body.withers * h,
    AutoMovieEngineVector3.create(
      0,
      (1 - body.withers) * h,
      half - body.withers * h,
    ),
    {
      color: coat,
      share: share === undefined ? undefined : scale * share.withers,
    },
  );
  builder.rod("neck", rig.neckRadius, rig.neck, rig.poll, {
    color: coat,
    opacity: 0,
    share: share === undefined ? undefined : scale * share.neck,
  });
  quadrupedHeadLay(
    builder,
    rig,
    h,
    body.head,
    coat,
    share === undefined ? undefined : scale * share.head,
  );
  // The tail's caudal bars split its line from the dock into equal thirds, each a third of its share. Each is a capsule, so a curled joint stays closed and the tip ends round.
  const dock: IAutoMovieVector3 = rig.dock;
  const tip: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    dock.y - body.tail.drop * h,
    dock.z - body.tail.back * h,
  );
  const caudal: readonly AutoMovieArchetypeQuadrupedBody.Bone[] =
    AutoMovieArchetypeQuadrupedBody.TAIL;
  const along: (ratio: number) => IAutoMovieVector3 =
    AutoMovieEngineVector3.prepareLerp(dock, tip);
  caudal.forEach((bone: AutoMovieArchetypeQuadrupedBody.Bone, k: number): void => {
    builder.rod(
      bone,
      body.tail.radius * h,
      along(k / caudal.length),
      along((k + 1) / caudal.length),
      {
        color: body.colors.tail,
        round: true,
        share:
          share === undefined ? undefined : (scale * share.tail) / caudal.length,
      },
    );
  });

  const boneRadii: readonly number[] = [
    body.bones.upperLimb,
    body.bones.lowerLimb,
    body.bones.cannon,
    body.bones.pastern,
  ];

  // The limbs: one bar per bone, from each joint to the next. A bar above the digit is a capsule: each joint is the larger of its two bars' rounded ends, as a joint's condyles round it, not a flat step between radii; the digit keeps its flat sole on the ground.
  for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
    const joints: readonly IAutoMovieVector3[] = rig.limbs[limb];
    const shares: readonly number[] | undefined = limb.endsWith("Fore")
      ? share?.fore
      : share?.hind;
    if (limb === "leftFore" || limb === "rightFore") {
      const blade: IQuadrupedScapulaBar = barQuadrupedScapula(joints[0]!, h);
      builder.rod(
        QUADRUPED_SCAPULA_BONES[limb],
        body.bones.upperLimb * h,
        blade.from,
        blade.to,
        { color: coat, opacity: 0, round: false, share: 0 },
      );
    }
    AutoMovieArchetypeQuadrupedBody.BONES[limb].forEach((bone: AutoMovieArchetypeQuadrupedBody.Bone, k: number): void => {
      builder.rod(bone, boneRadii[k]! * h, joints[k]!, joints[k + 1]!, {
        color: coat,
        opacity: 0,
        round: k < 3,
        share: shares === undefined ? undefined : scale * shares[k]!,
        // The digit ends in the foot.
        ...(k === 3 ? { surface: body.foot } : {}),
      });
    });
  }
  layQuadrupedSkin(builder, body, rig, h, breathing ? EQUINE_BREATHING_RIBCAGE : "trunk");
  return generated;
}
