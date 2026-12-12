import type {
  IAutoMovieMotionCoupling,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanLoad,
  IAutoMovieResult,
} from "@automovie/interface";

import { lean as humanLoadLean } from "../human-load/lean";
import type { HumanCarriedCouplingLoadBones } from "./HumanCarriedCouplingLoadBones";
import {
  prepareHumanCarriedCouplingLoad,
} from "./prepare-human-carried-coupling-load-bearable/prepareHumanCarriedCouplingLoad";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/*
 * The weight a coupled carry puts on its bearers: the bearing contacts' shares
 * of the borne weight, each bearer's load for a layer's lean
 * (`HumanLoad.lean`), the tip that balances a bearer the borne body rides, and
 * the capacity a bearer's moment balance bounds. `HumanCarriedCoupling` states
 * the coupling these read.
 */

/**
 * Refuse a coupling whose borne mass no lean of the bearer balances.
 * Parameter bearer: The bearer's body.
 * Parameter coupling: The coupling.
 * Parameter role: The bearer's role; the coupling's first bearer when absent.
 * Returns: The check on the actual fitted key bones for this bearer and
 * coupling.
 * A `participant` refusal on `mass` with the feasible
 * mass.
 */
export function prepareHumanCarriedCouplingLoadBearable(
  bearer: IAutoMovieMotionHumanBody,
  coupling: IAutoMovieMotionCoupling,
  role: string = coupling.bearer,
): (bones: HumanCarriedCouplingLoadBones) => IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const load: (
    bones: HumanCarriedCouplingLoadBones,
  ) => IAutoMovieMotionHumanLoad.ILeanProps = prepareHumanCarriedCouplingLoad(
    bearer,
    coupling,
    role,
  );
  return (bones: HumanCarriedCouplingLoadBones): IAutoMovieResult<undefined, IAutoMovieMotionError, null> => {
    const props: IAutoMovieMotionHumanLoad.ILeanProps = load(bones);
    if (humanLoadLean(props) !== null) return { success: true, value: undefined };
    // The bound is on this bearer's share; the feasible borne mass is that
    // bound over the share.
    const share: number = props.load / coupling.mass;
    const feasible: number =
      (props.mass * props.height) / Math.abs(props.ahead) / share;
    return refuseHumanMotion({
      kind: "participant",
      axis: "mass",
      value: coupling.mass,
      feasible: { kind: "range", minimum: 0, maximum: feasible, unit: "kg" },
      reason: `a borne mass of ${coupling.mass.toFixed(1)} kg ${Math.abs(props.ahead).toFixed(2)} m from a bearer of ${props.mass.toFixed(1)} kg with its centre ${props.height.toFixed(2)} m high has a moment no lean balances`,
      fix: `carry at most ${feasible.toFixed(1)} kg in this carry, or choose a carry that holds the body closer`,
    });
  };
}
