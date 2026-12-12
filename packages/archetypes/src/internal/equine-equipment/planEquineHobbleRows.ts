import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { AutoMovieArchetypeEquineHobble } from "../../animals/AutoMovieArchetypeEquineHobble";
import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IEquineBodyPoseGoal } from "../equine-body-placement/IEquineBodyPoseGoal";
import type { IEquineBodyPosePlaced } from "../equine-body-placement/IEquineBodyPosePlaced";
import type { IEquineBodyPosePrepared } from "../equine-body-placement/IEquineBodyPosePrepared";
import { turnEquineBodyPose } from "../equine-body-placement/turnEquineBodyPose";
import { EQUINE_STANCE_HINDS } from "../equine-footing/EQUINE_STANCE_HINDS";
import { EQUINE_STANCE_LIFT } from "../equine-footing/EQUINE_STANCE_LIFT";
import { EQUINE_STANCE_LOAD } from "../equine-footing/EQUINE_STANCE_LOAD";
import type { IEquineStanceRowsEvent } from "../equine-footing/IEquineStanceRowsEvent";
import type { IEquineStanceRowsPlan } from "../equine-footing/IEquineStanceRowsPlan";
import type { IEquineStanceRowsState } from "../equine-footing/IEquineStanceRowsState";
import { alongEquineStanceSupport } from "../equine-footing/alongEquineStanceSupport";
import { headingEquineStanceSupport } from "../equine-footing/headingEquineStanceSupport";
import { movedEquineStanceSupport } from "../equine-footing/movedEquineStanceSupport";
import { placedEquineStanceSupport } from "../equine-footing/placedEquineStanceSupport";
import { prepareArcEquineStanceSupport } from "../equine-footing/prepareArcEquineStanceSupport";
import { prepareBlendEquineStanceSupport } from "../equine-footing/prepareBlendEquineStanceSupport";
import { transferEquineStanceSupport } from "../equine-footing/transferEquineStanceSupport";
import { refuseArchetypeOperation } from "../seeded-parameters/refuseArchetypeOperation";
import { ZERO } from "../world-axes/ZERO";
import { EQUINE_HOBBLE_PIECES } from "./EQUINE_HOBBLE_PIECES";
import { EQUINE_HOBBLE_PITCH } from "./EQUINE_HOBBLE_PITCH";
import type { IEquineHobbleCueHops } from "./IEquineHobbleCueHops";
import type { IEquineHobbleRowsForeHop } from "./IEquineHobbleRowsForeHop";
import type { IEquineHobbleRowsTrunk } from "./IEquineHobbleRowsTrunk";
import { admitEquineHobbleRows } from "./admitEquineHobbleRows";

/**
 * Plan the hops from a state.
 * @param body The prepared solver.
 * @param start The state it starts from.
 * @param cue The hops.
 * @returns Its plan or the original findings for the hop and strap.
 */
export function planEquineHobbleRows<Id extends string, D extends string>(
  body: IEquineBodyPosePrepared<Id, D>,
  start: IEquineStanceRowsState,
  cue: IEquineHobbleCueHops,
): AutoMovieArchetype.IAdmission<IEquineStanceRowsPlan> {
  // Where the cuffs close: `AutoMovieArchetypeEquineHobble.ABOVE` up each fore cannon from its fetlock, as the pose places it.
  function apart(goal: IEquineBodyPoseGoal): number {
    function cuff(
      limb: AutoMovieArchetypeQuadrupedBody.Limb,
    ): IAutoMovieVector3 {
      const chain: readonly IAutoMovieVector3[] = body.chain(
        limb,
        goal.trunk,
        goal.limbs[limb],
      );
      return AutoMovieEngineVector3.addScaled(
        chain[3]!,
        AutoMovieEngineVector3.normalize(
          AutoMovieEngineVector3.subtract(chain[2]!, chain[3]!),
        ),
        AutoMovieArchetypeEquineHobble.ABOVE,
      );
    }
    return AutoMovieEngineVector3.distance(cuff("leftFore"), cuff("rightFore"));
  }
  if (cue.count < 1 || cue.length <= 0 || cue.strap <= 0)
    return refuseArchetypeOperation({
      kind: "parameter",
      archetype: "horse",
      axis: "hops",
      value: cue.count,
      feasible: null,
      reason:
        "hops are a whole number from one of a positive length in a strap of positive length",
      fix: "Give whole positive hops of a positive length and a positive strap.",
    });
  const forward: IAutoMovieVector3 = alongEquineStanceSupport(start.trunk, {
    x: 0,
    y: 0,
    z: cue.length,
  });
  function shifted(
    anchor: IAutoMovieVector3,
    hops: number,
  ): IAutoMovieVector3 {
    return AutoMovieEngineVector3.addScaled(anchor, forward, hops);
  }
  function carried(
    trunk: AutoMovieArchetypeFrame.IMotion,
    share: number,
  ): AutoMovieArchetypeFrame.IMotion {
    return movedEquineStanceSupport(
      trunk,
      AutoMovieEngineVector3.scale(forward, share),
    );
  }

  // Each hop's states: after the fores, after the left hind, after the right hind; and each hind's loaded trunk.
  const states: IEquineStanceRowsState[] = [start];
  const loads: AutoMovieArchetypeFrame.IMotion[] = [];
  for (let k: number = 0; k < cue.count; ++k) {
    const before: IEquineStanceRowsState = states.at(-1)!;
    const fores: IEquineStanceRowsState = {
      trunk: carried(before.trunk, 0.5),
      anchors: {
        ...before.anchors,
        leftFore: shifted(start.anchors.leftFore, k + 1),
        rightFore: shifted(start.anchors.rightFore, k + 1),
      },
    };
    states.push(fores);
    for (const [j, limb] of EQUINE_STANCE_HINDS.entries()) {
      const from: IEquineStanceRowsState = states.at(-1)!;
      loads.push(
        movedEquineStanceSupport(
          from.trunk,
          transferEquineStanceSupport(body, from, limb),
        ),
      );
      states.push({
        trunk: carried(fores.trunk, (j + 1) / 4),
        anchors: {
          ...from.anchors,
          [limb]: shifted(start.anchors[limb], k + 1),
        },
      });
    }
  }
  const end: IEquineStanceRowsState = states.at(-1)!;
  const steps: number = cue.count * EQUINE_HOBBLE_PIECES;
  const piece: number = 1 / steps;
  const heading: ReturnType<typeof headingEquineStanceSupport> =
    headingEquineStanceSupport(start.trunk);
  const fores: readonly (IEquineHobbleRowsForeHop | undefined)[] = states.slice(0, -1).map(
    (before: IEquineStanceRowsState, index: number): IEquineHobbleRowsForeHop | undefined => {
      if (index % EQUINE_HOBBLE_PIECES !== 0) return undefined;
      const after: IEquineStanceRowsState = states[index + 1]!;
      const pivot: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
        before.anchors.leftHind,
        before.anchors.rightHind,
      )(0.5);
      const middle: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(
        before.anchors.leftFore,
        before.anchors.rightFore,
      )(0.5);
      return {
        pivot,
        reach: AutoMovieEngineVector3.distance({ ...pivot, y: 0 }, { ...middle, y: 0 }),
        left: AutoMovieEngineVector3.prepareLerp(before.anchors.leftFore, after.anchors.leftFore),
        right: AutoMovieEngineVector3.prepareLerp(before.anchors.rightFore, after.anchors.rightFore),
      };
    },
  );
  const trunks: readonly IEquineHobbleRowsTrunk[] = states.slice(0, -1).map(
    (before: IEquineStanceRowsState, index: number): IEquineHobbleRowsTrunk => {
      const load: AutoMovieArchetypeFrame.IMotion | undefined =
        index % EQUINE_HOBBLE_PIECES === 0 ? undefined
          : loads[2 * Math.floor(index / EQUINE_HOBBLE_PIECES) + (index % EQUINE_HOBBLE_PIECES) - 1]!;
      return {
        moving: prepareBlendEquineStanceSupport(load ?? before.trunk, states[index + 1]!.trunk),
        loading: load === undefined ? undefined
          : prepareBlendEquineStanceSupport(before.trunk, load),
      };
    },
  );
  const arcs: readonly (((share: number) => IAutoMovieVector3) | undefined)[] =
    states.slice(0, -1).map(
      (before: IEquineStanceRowsState, index: number) => {
        if (index % EQUINE_HOBBLE_PIECES === 0) return undefined;
        const limb: AutoMovieArchetypeQuadrupedBody.Limb =
          EQUINE_STANCE_HINDS[(index % EQUINE_HOBBLE_PIECES) - 1]!;
        return prepareArcEquineStanceSupport(
          before.anchors[limb],
          states[index + 1]!.anchors[limb],
          EQUINE_STANCE_LIFT,
        );
      },
    );
  const events: IEquineStanceRowsEvent[] = [];
  const timeOf: (travel: number) => number =
    AutoMovieEngineMotionSampling.prepareMinimumJerkTime();
  for (let s: number = 0; s < steps; ++s) {
    const limbs: readonly AutoMovieArchetypeQuadrupedBody.Limb[] =
      s % EQUINE_HOBBLE_PIECES === 0
        ? ["leftFore", "rightFore"]
        : [s % EQUINE_HOBBLE_PIECES === 1 ? "leftHind" : "rightHind"];
    const off: number = s % EQUINE_HOBBLE_PIECES === 0
      ? s * piece
      : (s + EQUINE_STANCE_LOAD) * piece;
    for (const limb of limbs)
      events.push(
        {
          label: `${limb}Off`,
          entry: true,
          time: timeOf(off),
        },
        {
          label: `${limb}On`,
          entry: true,
          time: timeOf((s + 1) * piece),
        },
      );
  }
  const plan: IEquineStanceRowsPlan = {
    cue,
    start,
    end,
    keys: Array.from(
      { length: steps },
      (_: unknown, s: number): number => (s + 0.5) * piece,
    ).concat([1]),
    events,
    goal: (share: number): IEquineBodyPoseGoal => {
      if (share >= 1)
        return {
          trunk: end.trunk,
          limbs: placedEquineStanceSupport(end.anchors),
        };
      const s: number = Math.min(steps - 1, Math.floor(share / piece));
      const local: number = share / piece - s;
      const before: IEquineStanceRowsState = states[s]!;
      const fore: IEquineHobbleRowsForeHop | undefined = fores[s];
      if (fore !== undefined) {
        // The fores together, the trunk pitched about the hind hooves' middle at the hop's top.
        const trunk: AutoMovieArchetypeFrame.IMotion =
          trunks[s]!.moving(local);
        const wave: number = Math.sin(Math.PI * local);
        const pitch: number = EQUINE_HOBBLE_PITCH * wave;
        // The fores rise with the pitched shoulders, and their own lift over that.
        const rise: number =
          fore.reach * Math.sin((pitch * Math.PI) / 180) + EQUINE_STANCE_LIFT * wave;
        function hop(anchor: IAutoMovieVector3): IEquineBodyPosePlaced {
          return {
            kind: "placed",
            anchor: { ...anchor, y: anchor.y + rise },
            fold: 0,
          };
        }
        return {
          trunk: AutoMovieArchetypeFrame.chain(
            turnEquineBodyPose(
              pitch,
              0,
              fore.pivot,
              ZERO,
              heading,
            ),
            trunk,
          ),
          limbs: {
            ...placedEquineStanceSupport(before.anchors),
            leftFore: hop(fore.left(local)),
            rightFore: hop(fore.right(local)),
          },
        };
      }
      const limb: AutoMovieArchetypeQuadrupedBody.Limb =
        s % EQUINE_HOBBLE_PIECES === 1 ? "leftHind" : "rightHind";
      if (local <= EQUINE_STANCE_LOAD)
        return {
          trunk: trunks[s]!.loading!(local / EQUINE_STANCE_LOAD),
          limbs: placedEquineStanceSupport(before.anchors),
        };
      const swing: number = (local - EQUINE_STANCE_LOAD) / (1 - EQUINE_STANCE_LOAD);
      return {
        trunk: trunks[s]!.moving(swing),
        limbs: {
          ...placedEquineStanceSupport(before.anchors),
          [limb]: { kind: "placed", anchor: arcs[s]!(swing), fold: 0 },
        },
      };
    },
  };
  return admitEquineHobbleRows(plan, cue.strap, apart);
}
