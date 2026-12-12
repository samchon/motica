import type {
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanPreparedDrive,
  IAutoMovieMotionHumanProp,
} from "@automovie/interface";
import { AutoMovieMotionHumanObject } from "../../../index";

import type { IHumanPerformanceState } from "../../performance-state/IHumanPerformanceState";
import { actingPerformanceState } from "./actingPerformanceState";
import { testAffordance } from "./testAffordance";

/**
 * A performance state whose person drives a door's hinge, for unit tests of the
 * prop articulation readers: the standing fixture with a door at the origin,
 * its `hinge` of 100 degrees' travel and a `mirror` coupled to it at ratio -1,
 * and a `pull` handle the hinge's travel moves along `+X`, one metre per
 * degree; and a box with an unarticulated handle.
 *
 * The person's actions are replaced by the given ones, each a copy of the
 * fixture's first stand at its own placement with its own drives.
 *
 * @param actions The actions' placements and drives.
 * @returns The state, the door and the box.
 */
export async function drivenDoorState(
  actions: readonly drivenDoorState.IAction[],
): Promise<drivenDoorState.IResult> {
  const prop: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
    "door",
    {
      ...door(0),
      hasArticulations: true,
      articulate(state): IAutoMovieMotionHumanObject.IModel {
        const hinge: number = state.hinge ?? -(state.mirror ?? 0);
        if (hinge > 100) throw new Error(`hinge ${hinge} past 100`);
        return door(hinge);
      },
    },
    { type: "floor", at: { x: 0, y: 0, z: 0 }, yaw: 0 },
  );
  const box: IAutoMovieMotionHumanProp = AutoMovieMotionHumanObject.prop(
    "box",
    { affordances: [testAffordance("lid", "handle", { x: 0, y: 0.5, z: 0 })] },
    { type: "floor", at: { x: 2, y: 0, z: 0 }, yaw: 0 },
  );
  const self: IHumanPerformanceState =
    await actingPerformanceState(
      [prop, box],
      actions.map(
        ({
          drives,
          ...placement
        }: drivenDoorState.IAction): actingPerformanceState.IAction => ({
          ...placement,
          motion: { drives },
        }),
      ),
    );
  return { self, door: prop, box };
}

/** Companion types of {@link drivenDoorState}. */
export namespace drivenDoorState {
  /** One action's placement and drives. */
  export interface IAction extends Omit<
    actingPerformanceState.IAction,
    "motion"
  > {
    /** Its prepared drives, on the action's clock. */
    drives: readonly IAutoMovieMotionHumanPreparedDrive[];
  }

  /** The state and its props. */
  export interface IResult {
    /** The state. */
    self: IHumanPerformanceState;

    /** The driven door. */
    door: IAutoMovieMotionHumanProp;

    /** The box with an unarticulated handle. */
    box: IAutoMovieMotionHumanProp;
  }
}

/** The door's model at a hinge travel, degrees. */
function door(hinge: number): IAutoMovieMotionHumanObject.IModel {
  return {
    affordances: [
      testAffordance("hinge", "hinge", { x: 0, y: 1, z: 0 }, undefined, {
        travel: 100,
      }),
      testAffordance("mirror", "hinge", { x: 0, y: 1, z: 0 }, undefined, {
        reverse: 100,
        follows: { type: "ratio", id: "hinge", ratio: -1, reversible: true },
      }),
      testAffordance("pull", "handle", { x: hinge, y: 1, z: 0 }),
    ],
  };
}
