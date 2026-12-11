import type {
  IAutoMovieHumanBodyFrame,
  IAutoMovieHumanBodyLane,
  IAutoMovieHumanBodyLaneInterim,
  IAutoMovieHumanBodyMeasures,
  IAutoMovieHumanLegWalk,
  IAutoMovieHumanLimbSources,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieHumanTrunkLaws,
  IAutoMovieHumanTrunkSolution,
  IAutoMovieHumanTrunkViewLaws,
  IAutoMovieLoftContract,
} from "@automovie/interface";

import { humanFootToeSourcesNames } from "../../digit/foot-toe-sources/humanFootToeSourcesNames";
import { humanTrunkInterimFoldRadius } from "../../trunk/trunk-interim/humanTrunkInterimFoldRadius";
import { humanTrunkInterimUpperSites } from "../../trunk/trunk-interim/humanTrunkInterimUpperSites";
import { humanTrunkLawsOf } from "../../trunk/trunk-laws/humanTrunkLawsOf";
import { HUMAN_TRUNK_ROWS_MAX_GAP } from "../../trunk/trunk-rows/HUMAN_TRUNK_ROWS_MAX_GAP";
import { humanTrunkViewsOf } from "../../trunk/trunk-views/humanTrunkViewsOf";
import { humanBodyAnatomyResolve } from "../body-anatomy/humanBodyAnatomyResolve";
import { humanLimbSourcesNames } from "../limb-sources/humanLimbSourcesNames";
import { humanMassInterimBreast } from "../mass-interim/humanMassInterimBreast";
import { humanMassInterimBreastAmplitude } from "../mass-interim/humanMassInterimBreastAmplitude";
import { humanMassInterimGluteal } from "../mass-interim/humanMassInterimGluteal";
import { humanMassInterimGlutealAmplitude } from "../mass-interim/humanMassInterimGlutealAmplitude";

/**
 * The lane's input.
 *
 * @param input The person, the old constructions and the skeleton.
 * @returns The body lane's input.
 */
export function humanBodyLaneInterimOf(
  input: IAutoMovieHumanBodyLaneInterim.IInput,
): IAutoMovieHumanBodyLane.IInput {
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [];
  const measures: IAutoMovieHumanBodyMeasures =
    humanBodyAnatomyResolve(input.params);
  const solution: IAutoMovieHumanTrunkSolution = input.solution;
  const radius: number = humanTrunkInterimFoldRadius(solution);

  // The same input-derived frame places head/S00 and the remaining legacy
  // trunk. A skeletal ankle offset must not be added to its skin priors again.
  const placed: IAutoMovieHumanBodyFrame.IOutput = input.frame;
  function pending(
    upper: IAutoMovieHumanTrunkViewLaws.ILaws["upper"],
  ): IAutoMovieHumanTrunkLaws.IPending {
    return {
      chest: solution.landmarks.bustPoint[1],
      cervicale: placed.cervicale,
      perineum: placed.perineum,
      upper,
    };
  }
  const laws: IAutoMovieHumanTrunkViewLaws.ILaws = humanTrunkLawsOf(
    measures,
    input.scale,
    input.crotch,
    pending(
      humanTrunkInterimUpperSites(
        solution,
        measures,
        input.scale,
        input.crotch,
        input.stature,
        placed.cervicale,
      ),
    ),
  );

  function side(name: "left" | "right"): IAutoMovieHumanBodyLane.ISide {
    function fold(from: number, to: number): IAutoMovieHumanBodyLane.IFold {
      return {
        search: { phi: 0, from, to },
        radius,
      };
    }
    return {
      get leg(): IAutoMovieHumanBodyLane.ISide["leg"] {
        const own: ReturnType<IAutoMovieHumanLimbSources.IOutput["leg"]> =
          input.sources.leg(name);
        return {
          bones: own.bones,
          law: own.law,
          get definition(): IAutoMovieHumanLegWalk.IDefinition {
            return own.leg.current();
          },
          bind: own.leg.bind,
          trunk: fold(0, 0.5),
          foot: fold(1, 0.85),
        };
      },
      get arm(): IAutoMovieHumanBodyLane.ISide["arm"] {
        const source: ReturnType<IAutoMovieHumanLimbSources.IOutput["arm"]> = input.sources.arm(name);
        return source.success
          ? { ...source, value: { ...source.value.arm(), trunk: fold(0, 0.4) } }
          : source;
      },
      get foot(): IAutoMovieHumanBodyLane.ISide["foot"] {
        return input.sources.leg(name).foot();
      },
      get footDefinition(): IAutoMovieHumanSourceDefinition {
        return input.sources.leg(name).definition();
      },
      get fingers(): IAutoMovieHumanBodyLane.ISide["fingers"] {
        const source = input.sources.arm(name);
        return source.success ? { success: true, value: source.value.fingers() } : source;
      },
      digitNames: humanLimbSourcesNames().filter(
        (key: string): boolean =>
          key === "thumb." + name || key.startsWith("finger." + name + "."),
      ),
      digit(key: string): ReturnType<IAutoMovieHumanBodyLane.ISide["digit"]> {
        const source = input.sources.arm(name);
        return source.success ? { success: true, value: source.value.digit(key) } : source;
      },
      get toes(): IAutoMovieHumanBodyLane.IToe[] {
        return input.sources.leg(name).toes();
      },
      toeNames: humanFootToeSourcesNames(name),
    };
  }

  const sides: Record<"left" | "right", IAutoMovieHumanBodyLane.ISide> = {
    left: side("left"),
    right: side("right"),
  };
  return {
    diagnostics,
    trunk: {
      get legs(): NonNullable<
        IAutoMovieHumanBodyLane.IInput["trunk"]["legs"]
      > {
        return {
          left: sides.left.leg.definition,
          right: sides.right.leg.definition,
        };
      },
      bindLeg(
        side: "left" | "right",
        parent: IAutoMovieHumanSourceDefinition,
        station: number,
      ): IAutoMovieHumanLegWalk.IDefinition {
        return sides[side].leg.bind(parent, station);
      },
      views: humanTrunkViewsOf(
        measures,
        input.crotch,
        input.scale,
        laws,
        {
          breast: humanMassInterimBreastAmplitude(
            measures,
            input.scale,
          ),
          gluteal: humanMassInterimGlutealAmplitude(
            measures,
            input.scale,
          ),
        },
        input.neckConnection,
      ),
      tapes: {
        chest: measures.chestCircumference * input.scale,
        hip: measures.hipCircumference * input.scale,
      },
      breast: humanMassInterimBreast(
        measures,
        input.scale,
        laws,
        radius,
      ),
      gluteal: humanMassInterimGluteal(
        solution,
        measures,
        input.scale,
        laws,
        radius,
      ),
    },
    sides,
    gap: HUMAN_TRUNK_ROWS_MAX_GAP,
  };
}
