import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { type AutoMovieArchetypeEquine } from "../../animals/AutoMovieArchetypeEquine";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { IQuadrupedBarrelSection } from "../quadruped-anatomy/IQuadrupedBarrelSection";
import type { IQuadrupedBarrelWrap } from "../quadruped-anatomy/IQuadrupedBarrelWrap";
import { arcQuadrupedBarrel } from "../quadruped-anatomy/arcQuadrupedBarrel";
import { cornerQuadrupedBarrel } from "../quadruped-anatomy/cornerQuadrupedBarrel";
import { sweepQuadrupedBarrel } from "../quadruped-anatomy/sweepQuadrupedBarrel";
import { wrapQuadrupedBarrel } from "../quadruped-anatomy/wrapQuadrupedBarrel";
import { EQUINE_HARNESS_ESTIMATES } from "./EQUINE_HARNESS_ESTIMATES";
import { EQUINE_HARNESS_SIDES } from "./EQUINE_HARNESS_SIDES";
import { EQUINE_PACK_BREECHING } from "./EQUINE_PACK_BREECHING";
import { EQUINE_PACK_CANVAS } from "./EQUINE_PACK_CANVAS";
import { EQUINE_PACK_PAD } from "./EQUINE_PACK_PAD";
import { chestEquineHarness } from "./chestEquineHarness";
import { saddleEquinePack } from "./saddleEquinePack";

/**
 * Lay the pack saddle on an equid under construction.
 * @param builder The equid under construction, its body laid.
 * @param d The equid's dimensions.
 * @param rig The equid's rest rig.
 */
export function layEquinePack(
  builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeEquine.Affordance,
    AutoMovieArchetypeEquine.Dimension
  >,
  d: Readonly<Record<AutoMovieArchetypeEquine.Dimension, number>>,
  rig: AutoMovieArchetypeEquine.IRig,
): void {
  const r: number = EQUINE_HARNESS_ESTIMATES.strap;
  const steps: number = EQUINE_HARNESS_ESTIMATES.arc;
  const size: ReturnType<typeof saddleEquinePack> = saddleEquinePack(
    d.withersHeight,
  );
  // The straps, laid once all are placed, so the rigging's mass is shared among them.
  const straps: [string, IAutoMovieVector3, IAutoMovieVector3][] = [];
  const barrel: IQuadrupedBarrelSection = rig.barrel;
  const axis: number = rig.back - barrel.halfDepth;
  // The pads' middle where a riding saddle's would be: the rig's hitch, `AutoMovieArchetypeEquine.SADDLE` behind the shoulder joints, an estimate.
  const centre: number = rig.hitch.z;
  // The pads' arc from the spine down each side: half their width over the barrel's oval surface, never past its underside.
  const sweep: number =
    size.across / 2 >= arcQuadrupedBarrel(barrel, Math.PI)
      ? Math.PI
      : sweepQuadrupedBarrel(barrel, size.across / 2);
  // A point `by` outside the oval at parametric `angle` from the spine, on the `sign` side.
  function round(angle: number, sign: number, by: number): IAutoMovieVector3 {
    const at: IQuadrupedBarrelWrap = wrapQuadrupedBarrel(
      barrel,
      Math.PI / 2 - angle,
      by,
    );
    return AutoMovieEngineVector3.create(
      sign * at.across,
      axis + at.along,
      centre,
    );
  }

  for (const [side, sign] of EQUINE_HARNESS_SIDES) {
    for (let k: number = 0; k < steps; k++) {
      const a: IAutoMovieVector3 = round(
        (sweep * k) / steps,
        sign,
        EQUINE_PACK_PAD / 2,
      );
      const b: IAutoMovieVector3 = round(
        (sweep * (k + 1)) / steps,
        sign,
        EQUINE_PACK_PAD / 2,
      );
      const middle: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
        AutoMovieEngineVector3.add(a, b),
        0.5,
      );
      const tangent: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(b, a),
      );
      builder.box(
        `pad-${side}-${k + 1}`,
        AutoMovieEngineVector3.create(tangent, EQUINE_PACK_PAD, size.along),
        middle,
        {
          color: EQUINE_PACK_CANVAS,
          share: (100 * size.mass) / d.mass / (2 * steps),
          rotation: AutoMovieEngineQuaternion.prepareAxisAngle(
            AutoMovieEngineVector3.create(0, 0, 1),
          )(
            Math.atan((b.y - a.y) / (b.x - a.x)) /
              AutoMovieArchetypeUnits.DEGREE,
          ),
        },
      );
    }
    // The load rests against the pad's side, its frame at the side's middle facing out along the oval's normal.
    const angle: number = sweep / 2;
    builder.affordance({
      id: `${side}Load`,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.facing(
        round(angle, sign, EQUINE_PACK_PAD),
        AutoMovieEngineVector3.normalize(
          AutoMovieEngineVector3.create(
            sign * barrel.halfDepth * Math.sin(angle),
            barrel.halfWidth * Math.cos(angle),
            0,
          ),
        ),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      width: size.along,
      depth: arcQuadrupedBarrel(barrel, sweep),
    });
  }

  // The cinch round the barrel under it, from one pad's lower edge to the other's.
  function cinch(angle: number): IAutoMovieVector3 {
    return round(angle, 1, r);
  }
  const under: IAutoMovieVector3[] = Array.from(
    { length: steps + 1 },
    (_: unknown, k: number): IAutoMovieVector3 =>
      cinch(sweep + ((2 * Math.PI - 2 * sweep) * k) / steps),
  );
  under.slice(1).forEach((to: IAutoMovieVector3, k: number): void => {
    straps.push([`cinch-${k + 1}`, under[k]!, to]);
  });

  // The breast collar round the front of the chest at the point of shoulder's height, from one pad's front to the other's.
  const collar: IAutoMovieVector3[] = Array.from(
    { length: steps + 1 },
    (_: unknown, k: number): IAutoMovieVector3 =>
      chestEquineHarness(rig, (Math.PI * k) / steps),
  );
  collar.slice(1).forEach((to: IAutoMovieVector3, k: number): void => {
    straps.push([`breast-${k + 1}`, collar[k]!, to]);
  });
  for (const [side, sign] of EQUINE_HARNESS_SIDES)
    straps.push([
      `breast-${side}`,
      AutoMovieEngineVector3.create(
        sign * rig.draft.x,
        rig.draft.y,
        rig.draft.z,
      ),
      round(sweep, sign, EQUINE_PACK_PAD),
    ]);

  // The croup piece along the spine from the pads' back to its clearance above the tail's root.
  const end: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    rig.dock.y + d.croupClearance,
    rig.dock.z,
  );

  // The tie a following animal's lead is made fast to: the pads' back on the spine, where the croup piece leaves the saddle.
  builder.affordance({
    id: "tie",
    kind: "rein",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, rig.back + r, centre - size.along / 2),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    symmetry: "round",
  });

  // The breeching an inch behind the hindquarters' rounded end at the point of buttock's height, held up from the croup piece's end.
  // The rear end's level section there is the barrel's half-width across and its half-depth rearward. The straight straps' corners are where tangents of that oval's parallel curve meet, so each strap touches it and keeps the inch.
  const half: number = Math.PI / (2 * steps);
  function behind(angle: number): IAutoMovieVector3 {
    const at: IQuadrupedBarrelWrap = cornerQuadrupedBarrel(
      barrel,
      angle - half,
      angle + half,
      EQUINE_PACK_BREECHING + r,
    );
    return AutoMovieEngineVector3.create(
      at.across,
      rig.buttock.y,
      rig.quarters.z - at.along,
    );
  }
  const breeching: IAutoMovieVector3[] = Array.from(
    { length: steps + 1 },
    (_: unknown, k: number): IAutoMovieVector3 => behind((Math.PI * k) / steps),
  );
  breeching.slice(1).forEach((to: IAutoMovieVector3, k: number): void => {
    straps.push([`breeching-${k + 1}`, breeching[k]!, to]);
  });
  for (const [side, sign] of EQUINE_HARNESS_SIDES)
    straps.push([
      `hip-${side}`,
      end,
      AutoMovieEngineVector3.create(
        sign * breeching[0]!.x,
        rig.buttock.y,
        rig.quarters.z,
      ),
    ]);
  // The croup piece is one strap more, spanning the tie and the hindquarters, so it stays on both where the hindquarters turn or the barrel breathes.
  const share: number =
    (100 * (size.rigged - size.mass)) / d.mass / (straps.length + 1);
  for (const [id, from, to] of straps)
    builder.rod(id, r, from, to, { color: EQUINE_PACK_CANVAS, share });
  builder.span(
    "croup",
    { type: "affordance", affordance: "tie" },
    builder.anchor("hindquarters", end),
    r,
    { color: EQUINE_PACK_CANVAS, share },
  );
}
