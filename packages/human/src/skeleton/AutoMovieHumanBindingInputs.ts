import type {
  IAutoMovieHumanBindingInputs,
  IAutoMovieHumanBodyCalibration,
} from "@automovie/interface";

import { HUMAN_BINDING_INPUTS_PHASES } from "../internal/joint/binding-inputs/HUMAN_BINDING_INPUTS_PHASES";
import { HUMAN_BINDING_INPUTS_SAMPLE_PHASES } from "../internal/joint/binding-inputs/HUMAN_BINDING_INPUTS_SAMPLE_PHASES";
import { humanBindingInputsDerive } from "../internal/joint/binding-inputs/humanBindingInputsDerive";
import { humanBindingInputsRings } from "../internal/joint/binding-inputs/humanBindingInputsRings";
import { humanBindingInputsSamples } from "../internal/joint/binding-inputs/humanBindingInputsSamples";

/**
 * Everything the skin's binding reads from a body, as one fixed record.
 *
 * The binding needs a body's joints, the skin's depth round them, the
 * neutral posture's turns and each joint's range of turn. Those come from the
 * calibration, which takes a whole person to generate; this record is all of
 * them in plain data, so a region of the binding is estimated and checked on
 * its own, from a record saved once, in seconds. The record holds no weights:
 * a weight is a function of a place and this record alone.
 */
export namespace AutoMovieHumanBindingInputs {
  /**
   * Phases per ring of a body's skin (convention: 48, 7.5 degrees apart, fine
   * enough to find the widest skin of a section for the resting arm and the
   * thighs, and holding the rings of 24, 12, 8 and 4 phases as subsets).
   */
  export const PHASES = HUMAN_BINDING_INPUTS_PHASES;

  /** Phases per ring the joints' skin depth and ramp widths are read at: every fourth of {@link PHASES}. */
  export const SAMPLE_PHASES = HUMAN_BINDING_INPUTS_SAMPLE_PHASES;

  /**
   * Derive a body's binding inputs.
   *
   * @param calibration The body.
   * @param scale Metres per calibration millimetre.
   * @returns The inputs.
   */
  export function derive(
    calibration: IAutoMovieHumanBodyCalibration,
    scale: number,
  ): ReturnType<typeof humanBindingInputsDerive> {
    return humanBindingInputsDerive(calibration, scale);
  }

  /**
   * Sample the skin of a body's chains as rings.
   *
   * @param calibration The body.
   * @param names Chains to sample by name, or null for every chain.
   * @returns One record per chain, in the calibration's order.
   */
  export function rings(
    calibration: IAutoMovieHumanBodyCalibration,
    names: RegExp | null,
  ): ReturnType<typeof humanBindingInputsRings> {
    return humanBindingInputsRings(calibration, names);
  }

  /**
   * The skin samples the binding measures depths and ramps on.
   *
   * @param inputs The inputs.
   * @returns Every chain's rings at {@link SAMPLE_PHASES} phases, metres, three numbers each.
   */
  export function samples(
    inputs: IAutoMovieHumanBindingInputs.IInputs,
  ): Float64Array {
    return humanBindingInputsSamples(inputs);
  }
}
