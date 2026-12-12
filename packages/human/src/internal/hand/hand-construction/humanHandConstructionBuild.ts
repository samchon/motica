import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanArmPrior,
  IAutoMovieHumanDigitCentreLine,
  IAutoMovieHumanHandConstruction,
  IAutoMovieHumanHandDigit,
  IAutoMovieHumanHandFinger,
  IAutoMovieHumanHandForm,
  IAutoMovieHumanHandWrist,
  IAutoMovieHumanNailWindow,
  IAutoMovieHumanSurfacePole,
  IAutoMovieLoftChain,
} from "@automovie/interface";

import { HUMAN_ARM_PRIOR_PRIOR } from "../../arm/arm-prior/HUMAN_ARM_PRIOR_PRIOR";
import { humanHandDigitChainFingerOf } from "../../digit/hand-digit-chain/humanHandDigitChainFingerOf";
import { humanHandFingersDigitsOf } from "../../digit/hand-fingers/humanHandFingersDigitsOf";
import { humanHandForm } from "../hand-form/humanHandForm";
import { humanHandMapHandPoint } from "../hand-map/humanHandMapHandPoint";
import { humanHandPalmPalmOf } from "../hand-palm/humanHandPalmPalmOf";
import { humanHandSideSided } from "../hand-side/humanHandSideSided";
import { humanHandSkinTargets } from "../hand-skin-targets/humanHandSkinTargets";
import { humanHandSolve } from "../hand-solve/humanHandSolve";

/**
 * Build one side's hand.
 *
 * The order is the dependency order: the skin targets steer the solve (the
 * knuckle section read on the meshed skin), the solve gives the scales and
 * the joints, the joints give the digits' bones, and the bones give the
 * chains.
 */
export function humanHandConstructionBuild<A extends IAutoMovieHumanHandWrist>(
  input: Omit<IAutoMovieHumanHandConstruction.IInput<A>, "key">,
  hand: IAutoMovieHumanHandForm = humanHandForm(),
): IAutoMovieHumanHandConstruction.IBuilt<A> {
  // Points of a digit's centre line per point handed to the skeleton.
  const LINE_EVERY: number = 8;
  const prior: IAutoMovieHumanArmPrior.IHandPrior =
    HUMAN_ARM_PRIOR_PRIOR.hand;
  const sign: 1 | -1 = input.side === "left" ? 1 : -1;

  // The knuckle section the solve meets is read on the meshed skin, not on
  // the chains, because the webs' columns carry the hand's border out to the
  // index and little fingers' roots (see the skin targets).
  const targets: ReturnType<typeof humanHandSkinTargets> = humanHandSkinTargets(
    input.calibration,
    hand,
    input.given,
    input.circumference,
    input.wristTape,
    input.makeArm,
  );
  // Level 1 fits the hand landmarks. Retain any measured correction when
  // a later mesh is incomplete, and record the rejected construction.
  if (input.calibration.diagnostics !== undefined)
    for (const finding of [
      ...(targets.warnings ?? []),
      ...(targets.success ? [] : targets.errors),
    ])
      input.calibration.diagnostics.push({
        producer: "hand",
        level: 1,
        contract: "the skin spans the knuckles and border fingers",
        detail: finding.reason,
        findings: [finding],
      });
  const { measures, law, joints }: ReturnType<typeof humanHandSolve<A>> = humanHandSolve(
    hand,
    input.given,
    input.circumference,
    input.wristTape,
    input.makeArm,
    targets.value,
    input.calibration.diagnostics,
  );

  // Every digit stands on its bones: the thumb from its root through its MCP,
  // each finger from its knuckle, the middle one reaching the hand length.
  const fingers: IAutoMovieHumanHandFinger[] =
    humanHandFingersDigitsOf(hand, measures, law, joints);
  const lines: IAutoMovieHumanDigitCentreLine[] = hand.digits.map(
    (
      _: IAutoMovieHumanHandDigit,
      i: number,
    ): IAutoMovieHumanDigitCentreLine => {
      const own: IAutoMovieHumanHandFinger = fingers[i]!;
      return {
        name: prior.digits[i]!.name.replace("{side}", input.side),
        line: own.points
          .filter(
            (_p: AutoMovieVector3Tuple, k: number): boolean =>
              k % LINE_EVERY === 0,
          )
          .map(
            (p: AutoMovieVector3Tuple): AutoMovieVector3Tuple =>
              humanHandSideSided(p, sign),
          ),
        tip: humanHandSideSided(own.pole, sign),
        joint: humanHandSideSided(joints.mcps[i]!, sign),
        joints: [...own.joints, own.pole].map(
          (p: AutoMovieVector3Tuple): AutoMovieVector3Tuple =>
            humanHandSideSided(p, sign),
        ),
      };
    },
  );
  const thumb: IAutoMovieHumanHandConstruction.IBuiltThumb = {
    cmc: humanHandSideSided(joints.cmc, sign),
    mcp: humanHandSideSided(joints.mcps[0]!, sign),
  };
  if (!input.lofted)
    return {
      measures,
      law,
      joints,
      lines,
      thumb,
      palm: null,
      digits: [],
      poles: [],
      nails: [],
    };

  // The chains, from the same bones, in the left frame reflected to the side.
  function map(q: readonly [number, number, number]): AutoMovieVector3Tuple {
    return humanHandMapHandPoint(q, measures, law.wrist);
  }
  return {
    measures,
    law,
    joints,
    lines,
    thumb,
    palm: humanHandPalmPalmOf(hand, map, input.side, sign),
    digits: hand.digits.map(
      (d: IAutoMovieHumanHandDigit, i: number): IAutoMovieLoftChain =>
        humanHandDigitChainFingerOf(
          d,
          i,
          fingers[i]!,
          input.side,
          sign,
        ),
    ),
    poles: hand.digits.map(
      (
        _: IAutoMovieHumanHandDigit,
        i: number,
      ): IAutoMovieHumanSurfacePole => ({
        chain: prior.digits[i]!.name.replace("{side}", input.side),
        end: "bottom",
        critical: true,
        point: humanHandSideSided(fingers[i]!.pole, sign),
      }),
    ),
    // A digit chain's station is the length back from its cap
    // (`AutoMovieHumanHandDigitChain`), along the straight distal line.
    nails: hand.digits.map(
      (_: IAutoMovieHumanHandDigit, i: number): IAutoMovieHumanNailWindow => {
        const own: IAutoMovieHumanHandFinger = fingers[i]!;
        return {
          chain: prior.digits[i]!.name.replace("{side}", input.side),
          root: own.cap - own.nail.root,
          edge: Math.max(0, own.cap - own.nail.edge),
          width: own.nail.width,
          dorsal: humanHandSideSided(own.nail.dorsal, sign),
        };
      },
    ),
  };
}
