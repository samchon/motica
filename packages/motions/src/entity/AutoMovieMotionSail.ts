import type { AutoMovieEngineMotionSail } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import { plane as planeImplementation } from "../internal/nonhuman-propulsion/sail-motion/plane";
import { prepareWake as prepareWakeImplementation } from "../internal/nonhuman-propulsion/sail-motion/prepareWake";
import { steady as steadyImplementation } from "../internal/nonhuman-propulsion/sail-motion/steady";
import { turn as turnImplementation } from "../internal/nonhuman-propulsion/sail-motion/turn";

/** Sailing and calm-water planing plans with a straight-run wake reader. */
export namespace AutoMovieMotionSail {
  /**
   * Prepare the speed, leeway, heel and sail trim on one heading.
   *
   * Use a constant true wind in world metres per second along the direction
   * it blows. The result is a visual equilibrium estimate.
   *
   * @see {@link https://github.com/hrosailing/hrosailing/blob/c5ac7569070663f701f83b9c7d09eafa81a4f541/hrosailing/core/computing.py#L77 | hrosailing, true-to-apparent wind conversion}
   * @returns The equilibrium or a size, luff or capsize refusal. For luff,
   *   choose a heading in the reported range. For capsize, reef or bear away.
   */
  export function steady(
    props: AutoMovieEngineMotionSail.ISail,
  ): ReturnType<typeof AutoMovieEngineMotionSail.steady> {
    return steadyImplementation(props);
  }

  /**
   * Prepare a tack through the wind or a jibe through the downwind heading.
   *
   * The shortest turn must cross the wind at the bow or stern. The plan gives
   * the boom crossing and end in film seconds and reads attitude at any second.
   *
   * @see {@link https://github.com/samchon/automovie/blob/ef3713dcc0c6a54f1dff9d9ba1bf6167c6ca1929/packages/engine/src/motion/AutoMovieEngineMotionSail.ts | Sail turn and film-clock contract}
   * @see {@link https://www.sailing.org/inside-world-sailing/rules-regulations/racingrules | World Sailing Racing Rules 2025–2028, Appendix C rule 13}
   * @returns The turn or a size, luff or capsize refusal. For luff, choose
   *   drawing endpoint headings on opposite sides of the crossing. For a
   *   capsize refusal on `rate`, reduce the turn rate.
   */
  export function turn(
    props: AutoMovieEngineMotionSail.ITurn,
  ): ReturnType<typeof AutoMovieEngineMotionSail.turn> {
    return turnImplementation(props);
  }

  /**
   * Prepare running trim, rise, wetted keel length and resistance.
   *
   * Rise is measured from static draft at the same keel station. Supply that
   * depth in metres, measured at rest or obtained from hydrostatic equilibrium
   * for the hull's loading and water density. The porpoising check covers
   * deadrise up to 20° within the empirical chart.
   *
   * @see {@link https://github.com/elcf/python-openplaning/blob/8c2550ec34d1ff9d2322ff05a65406a53fc940f3/openplaning/openplaning.py | OpenPlaning, PlaningBoat.get_steady_trim}
   * @see {@link https://doi.org/10.5957/mt1.1964.1.4.71 | Savitsky (1964), Hydrodynamic Design of Planing Hulls}
   * @see {@link https://www.ittc.info/media/11780/75-02-02-01.pdf#page=6 | ITTC 7.5-02-02-01 (2021), §3.3.3, static immersion datum}
   * @returns The attitude or a size, speed or porpoising refusal.
   */
  export function plane(
    props: AutoMovieEngineMotionSail.IPlane,
  ): ReturnType<typeof AutoMovieEngineMotionSail.plane> {
    return planeImplementation(props);
  }

  /**
   * Prepare a hull-relative wake elevation at one constant speed.
   *
   * Read points in metres from midships with +Z ahead. The reader gives metres
   * of elevation relative to still water. At or below 0.4 m/s, or with
   * nonpositive length or crest height, it returns zero.
   *
   * @see {@link https://github.com/2600th/web-ocean-3d/blob/9a165f2f980700b00ad2863accb033c28c398ed4/src/physics/Wake.ts | Web Ocean 3D, Wake.createAccumulateMaterial}
   */
  export function prepareWake(
    props: AutoMovieEngineMotionSail.IWake,
  ): (point: IAutoMovieVector3) => number {
    return prepareWakeImplementation(props);
  }
}
