import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import type { IQuadrupedAttachmentsBarrel } from "../quadruped-equipment/IQuadrupedAttachmentsBarrel";
import type { QuadrupedAttachmentsParent } from "../quadruped-equipment/QuadrupedAttachmentsParent";
import { axisPointQuadrupedAttachments } from "../quadruped-equipment/axisPointQuadrupedAttachments";
import { solidsQuadrupedAttachments } from "../quadruped-equipment/solidsQuadrupedAttachments";
import type { IQuadrupedSkinBar } from "./IQuadrupedSkinBar";
import type { IQuadrupedSkinMesh } from "./IQuadrupedSkinMesh";
import type { IQuadrupedSkinStation } from "./IQuadrupedSkinStation";
import { QUADRUPED_BARREL_SIDES } from "./QUADRUPED_BARREL_SIDES";
import { QUADRUPED_SCAPULA_BONES } from "./QUADRUPED_SCAPULA_BONES";
import { QUADRUPED_SKIN_SIDES } from "./QUADRUPED_SKIN_SIDES";
import { normalsQuadrupedSkin } from "./normalsQuadrupedSkin";
import { stationsQuadrupedSkin } from "./stationsQuadrupedSkin";
import { tubeQuadrupedSkin } from "./tubeQuadrupedSkin";

/**
 * Lay a quadruped's coat as one continuous skin over the bars it hides, bound
 * to those bars as joint parts (`AutoMovieArchetypeBuilder.partSkin`), as
 * MuJoCo's dog lays its skin over its rigid bodies (dm_control
 * `suite/dog.xml`). The torso runs from the hindquarters' rear dome to the
 * trunk's front dome and bends at the lumbosacral joint. The neck runs from
 * inside the trunk to the poll, where it blends half into the head and ends
 * flat inside the head's round end. Each limb begins with its closed collar
 * inside the supporting barrel. The collar follows the torso and the joint
 * section blends into the limb before its own joints and flat sole.
 * Each section is the hidden bar's own:
 * the barrel's oval section on the torso, each bone's radius on a limb. The
 * head, the withers, the face and the tail stay rigid and visible.
 *
 * @param builder The builder that has laid the body's bars.
 * @param body The species' body.
 * @param rig The rest rig the bars were laid from.
 * @param h The withers height, metres.
 * @param ribcage The joint part driving the trunk's displayed skin.
 */
export function layQuadrupedSkin<Affordance extends string, D extends string>(
  builder: AutoMovieArchetypeBuilder<Affordance, D>,
  body: AutoMovieArchetypeQuadrupedBody.IBody,
  rig: AutoMovieArchetypeQuadrupedBody.IRig,
  h: number,
  ribcage: string,
): void {
  const joints: string[] = [];
  function place(id: string): number {
    const found: number = joints.indexOf(id);
    if (found !== -1) return found;
    joints.push(id);
    return joints.length - 1;
  }
  const mesh: IQuadrupedSkinMesh = {
    positions: [],
    indices: [],
    boneIndices: [],
    weights: [],
  };

  const parents: Readonly<
    Record<QuadrupedAttachmentsParent, IQuadrupedAttachmentsBarrel>
  > = solidsQuadrupedAttachments(rig);
  const { halfWidth, halfDepth } = rig.barrel;
  tubeQuadrupedSkin(mesh, {
    stations: stationsQuadrupedSkin(
      [parents.hindquarters.to, parents.trunk.from, parents.trunk.to],
      [
        { joint: place("hindquarters"), across: halfWidth, along: halfDepth },
        { joint: place(ribcage), across: halfWidth, along: halfDepth },
      ],
    ),
    sides: QUADRUPED_BARREL_SIDES,
    start: parents.hindquarters.capDepth ?? halfDepth,
    end: halfDepth,
  });
  tubeQuadrupedSkin(mesh, {
    stations: stationsQuadrupedSkin(
      [rig.neck, rig.poll],
      [{ joint: place("neck"), across: rig.neckRadius, along: rig.neckRadius }],
      place(ribcage),
      place("head"),
    ),
    sides: QUADRUPED_SKIN_SIDES,
    start: rig.neckRadius,
    end: 0,
  });
  const radii: readonly number[] = [
    body.bones.upperLimb * h,
    body.bones.lowerLimb * h,
    body.bones.cannon * h,
    body.bones.pastern * h,
  ];
  for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
    const proximal: AutoMovieArchetypeQuadrupedBody.Bone =
      limb === "leftFore" || limb === "rightFore"
        ? QUADRUPED_SCAPULA_BONES[limb]
        : "hindquarters";
    const parent: QuadrupedAttachmentsParent =
      proximal === "hindquarters" ? "hindquarters" : "trunk";
    const nodes: readonly IAutoMovieVector3[] = rig.limbs[limb];
    const root: IAutoMovieVector3 = nodes[0]!;
    const parentAxis: IAutoMovieVector3 = axisPointQuadrupedAttachments(
      root,
      parents[parent],
    );
    const toward: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(parentAxis, root);
    const distance: number = AutoMovieEngineVector3.length(toward);
    const proximalRadius: number = radii[0]!;
    const stations: IQuadrupedSkinStation[] = stationsQuadrupedSkin(
      nodes,
      AutoMovieArchetypeQuadrupedBody.BONES[limb].map(
        (bone: AutoMovieArchetypeQuadrupedBody.Bone, k: number): IQuadrupedSkinBar => ({
          joint: place(bone),
          across: radii[k]!,
          along: radii[k]!,
        }),
      ),
      place(proximal),
    );
    if (distance > 0) {
      // When the joint sits on the parent surface, capping the limb at the
      // joint exposes its cap. Put the seam one section radius inside the
      // torso, bound to the torso. The collar's visible rim stays normal to
      // the bone so the bend in the buried join cannot broaden the shoulder.
      stations[0]!.normal = AutoMovieEngineVector3.subtract(nodes[1]!, root);
      stations.unshift({
        centre: AutoMovieEngineVector3.addScaled(
          root, toward, Math.min(1, proximalRadius / distance),
        ),
        across: proximalRadius,
        along: proximalRadius,
        influences: [[place(parent === "trunk" ? ribcage : parent), 1]],
      });
    }
    tubeQuadrupedSkin(mesh, {
      stations,
      sides: QUADRUPED_SKIN_SIDES,
      start: 0,
      end: 0,
    });
  }
  builder.partSkin(
    "skin",
    {
      positions: mesh.positions,
      normals: normalsQuadrupedSkin(mesh),
      uvs: null,
      indices: mesh.indices,
      skin: null,
    },
    { joints, boneIndices: mesh.boneIndices, weights: mesh.weights },
    { color: body.colors.coat },
  );
}
