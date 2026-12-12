import type {
  AutoMovieHumanSex,
  IAutoMovieGeometryError,
  IAutoMovieHumanBodyFrame,
  IAutoMovieHumanBodySources,
  IAutoMovieHumanHeadLane,
  IAutoMovieHumanLimbRest,
  IAutoMovieHumanLimbSources,
  IAutoMovieHumanNeckBoundary,
  IAutoMovieHumanNeckConstruction,
  IAutoMovieHumanNeckSource,
  IAutoMovieHumanSkeletonLaw,
  IAutoMovieHumanTrunkSolution,
  IAutoMovieLoftContract,
  IAutoMovieResult,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanShoulderDatumCreate } from "../../arm/shoulder-datum/humanShoulderDatumCreate";
import { humanNeckBoundaryCreate } from "../../body-surface/neck-boundary/humanNeckBoundaryCreate";
import { humanHeadLanePrepare } from "../../head/head-lane/humanHeadLanePrepare";
import { humanHeadNeckScalarsAxis } from "../../head/head-neck-scalars/humanHeadNeckScalarsAxis";
import { humanHeadPoseCreate } from "../../head/head-pose/humanHeadPoseCreate";
import { humanHeadSourceAxisOf } from "../../head/head-source-axis/humanHeadSourceAxisOf";
import { humanBodyFrameCreate } from "../../kinematics/body-frame/humanBodyFrameCreate";
import { humanLimbRestCreate } from "../../kinematics/limb-rest/humanLimbRestCreate";
import { humanSkeletonLawBody } from "../../kinematics/skeleton-law/humanSkeletonLawBody";
import { humanNeckSourceOf } from "../../neck/neck-source/humanNeckSourceOf";
import { humanResultFailure } from "../../result/humanResultFailure";
import { humanTrunkSolverSolve } from "../../trunk/trunk-solver/humanTrunkSolverSolve";
import { humanBodyAnatomyResolve } from "../body-anatomy/humanBodyAnatomyResolve";
import { humanBodyAnatomySexOf } from "../body-anatomy/humanBodyAnatomySexOf";
import { humanBodyBoxDiagnose } from "../body-box/humanBodyBoxDiagnose";
import { humanLimbSourcesCreate } from "../limb-sources/humanLimbSourcesCreate";

/**
 * Resolve source invocation inputs and expose explicit common/original requests.
 * The same local boundary is prepared only when an actual consumer needs it. No source/property/metadata getter constructs
 * a head, trunk tree or raw chain.
 *
 * @evidence contracts/common.md#principled-implementation Anatomical inputs produce shared neck scalar/section/frame2 before either part; body bones use only their actual common attachment datum, and requested factories consume these same original definitions.
 * @evidence contracts/common.md#clear-and-simple-design Keeps common definition, head originals, trunk constraints, body anatomy, selected original factories and explicit raw requests at distinct calls.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Neither HeadLane.prepare nor lower/lowerSource runs to obtain the boundary. No fake head, empty completed skeleton, alternate coordinate, fitted endpoint or hidden Point0 inverse replaces a dependency.
 * @evidence contracts/common.md#meaningful-documentation Local native supports and world frame2 are separate; null intervals are unrequested, body bones are a subset, and raw is an explicit method rather than an observable getter.
 * @evidence contracts/performance.md#efficient-algorithms Performs required common scalar constraints once at explicit demand; a requested family owns its actual remaining arithmetic and no unrequested head/body sibling or raw geometry is generated.
 * @evidence contracts/performance.md#reuse-equivalent-work Call-owned closures retain identical actual head, solution, body anatomy and raw results; full production completes this same source context.
 * @evidence contracts/performance.md#bound-retention-and-release-resources Retains only this invocation's generating definitions and explicitly requested sources; no global cache, watcher, renderer or process is introduced.
 */
export function humanBodySourcesCreate(
  input: IAutoMovieHumanBodySources.IInput,
): IAutoMovieHumanBodySources.IOriginal {
  const sex: AutoMovieHumanSex = humanBodyAnatomySexOf(input.params);
  const scale: number = input.limbs.legs.scale;

  // This is HeadLandmarks.layout's public stature arithmetic, before any
  // head layout or neck inverse. It preserves its binary64 operation order.
  const stature: number =
    (input.headInputs.height - input.headInputs.head.height) * scale +
    input.headInputs.head.height * scale;
  const frame: IAutoMovieHumanBodyFrame.IOutput =
    humanBodyFrameCreate(humanBodyAnatomyResolve(input.params), scale);
  const diagnostics: IAutoMovieLoftContract.IDiagnostic[] = [
    ...humanBodyBoxDiagnose(
      humanBodyAnatomyResolve(input.params),
    ),
  ];
  const milliseconds: IAutoMovieHumanBodySources.IOriginal["milliseconds"] = {
    common: null,
    neckBoundary: null,
    headSource: null,
    trunkConstraints: null,
    bodyAnatomy: null,
    neckRaw: null,
  };
  let shared: ReturnType<IAutoMovieHumanBodySources.IOriginal["common"]> | undefined;
  let boundary: IAutoMovieHumanNeckBoundary.IOutput | undefined;
  let boundaryFailed: boolean = false;
  let boundaryError: unknown;
  let commonFailed: boolean = false;
  let commonError: unknown;
  let head: IAutoMovieHumanHeadLane.IPrepared | undefined;
  let solution: IAutoMovieHumanTrunkSolution | undefined;
  let anatomy: IAutoMovieHumanSkeletonLaw.IOutput | undefined;
  let rests: IAutoMovieHumanLimbRest.IOutput | undefined;
  let limbs: IAutoMovieHumanLimbSources.IOutput | undefined;
  let neck: IAutoMovieHumanNeckConstruction.IOutput | undefined;

  /**
   * Required shared constraints are measured here on explicit first demand, including original failures.
   */
  const common: IAutoMovieHumanBodySources.IOriginal["common"] =
    (): ReturnType<IAutoMovieHumanBodySources.IOriginal["common"]> => {
      if (shared !== undefined) return shared;
      if (commonFailed) throw commonError;
      const began: number = performance.now();
      try {
        const neckSource: IAutoMovieHumanNeckSource.IOutput =
          humanNeckSourceOf(input.headInputs, input.limbs.legs.scale);
        const placed = humanHeadPoseCreate(input.headInputs, sex, neckSource);
        if (!placed.success) return (shared = placed);
        const pose = placed.value;
        const controls: typeof pose.neck.layout.neck.curves =
          pose.neck.layout.neck.curves;
        if (controls === undefined)
          throw new Error(
            "The original neck boundary has no shared generating controls",
          );
        if (pose.neck.layout.vertex !== stature)
          throw new Error(
            "Common and head source stature arithmetic disagree",
          );
        const stations: number[] = [neckSource.bottom[1], stature];
        const upperSupport: IAutoMovieHumanBodySources.ICommon["upperSupport"] =
          {
            part: {
              stations,
              axis: humanHeadSourceAxisOf(
                {
                  x: controls.centre,
                  y: {
                    knots: stations.map(
                      (
                        station: number,
                        i: number,
                      ): IAutoMovieViewPart.IKnot => ({
                        site: `common.neck.axis.${i}`,
                        station,
                        value: station,
                      }),
                    ),
                  },
                  z: {
                    knots: stations.map(
                      (
                        station: number,
                        i: number,
                      ): IAutoMovieViewPart.IKnot => ({
                        site: `common.neck.zero.${i}`,
                        station,
                        value: 0,
                      }),
                    ),
                  },
                },
                [1, 0, 0],
                [0, 0, 1],
              ),
            },
            crown: [pose.neck.layout.centre, stature, 0],
          };

        shared = {
          success: true,
          value: {
            parameters: input.params,
            inputs: input.headInputs,
            neckSource,
            upperSupport,
            pose,
          },
        };
        return shared;
      } catch (error: unknown) {
        commonFailed = true;
        commonError = error;
        throw error;
      } finally {
        milliseconds.common = performance.now() - began;
      }
    };

  /**
   * Prepare only the actual legacy receiver cut when that consumer explicitly needs it.
   */
  const neckBoundary: IAutoMovieHumanBodySources.IOriginal["neckBoundary"] =
    (): ReturnType<IAutoMovieHumanBodySources.IOriginal["neckBoundary"]> => {
      if (boundary !== undefined) return { success: true, value: boundary };
      if (boundaryFailed) throw boundaryError;
      const began: number = performance.now();
      try {
        const admitted = common();
        if (!admitted.success) return admitted;
        const actual = admitted.value;
        const controls: typeof actual.pose.neck.layout.neck.curves =
          actual.pose.neck.layout.neck.curves;
        if (controls === undefined)
          throw new Error(
            "The requested neck cut has no closed common scalar family",
          );
        const prepared = humanNeckBoundaryCreate(
          controls,
          actual.neckSource.bottom[1],
        );
        if (prepared.success) boundary = prepared.value;
        return prepared;
      } catch (error: unknown) {
        boundaryFailed = true;
        boundaryError = error;
        throw error;
      } finally {
        milliseconds.neckBoundary = performance.now() - began;
      }
    };

  /**
   * This is the actual head producer, called only by a requested head or explicit raw consumer.
   */
  const headSource: IAutoMovieHumanBodySources.IOriginal["headSource"] =
    (): ReturnType<IAutoMovieHumanBodySources.IOriginal["headSource"]> => {
      if (head !== undefined) return { success: true, value: head };
      const began: number = performance.now();
      try {
        const admitted = common();
        if (!admitted.success) return admitted;
        const actual = admitted.value;
        const prepared = humanHeadLanePrepare(
          input.headInputs,
          sex,
          actual.neckSource,
          actual.pose,
        );
        if (prepared.success) head = prepared.value;
        return prepared;
      } finally {
        milliseconds.headSource = performance.now() - began;
      }
    };

  /**
   * Only the explicit legacy loft consumer calls this supplier.
   */
  const neckRaw: IAutoMovieHumanBodySources.IOriginal["neckRaw"] =
    (): ReturnType<IAutoMovieHumanBodySources.IOriginal["neckRaw"]> => {
      if (neck === undefined) {
        const began: number = performance.now();
        try {
          const admitted = common();
          if (!admitted.success) return admitted;
          const prepared = headSource();
          if (!prepared.success) return prepared;
          neck = prepared.value.source.lower(admitted.value.neckSource);
          diagnostics.push(...neck.loft.diagnostics);
        } finally {
          milliseconds.neckRaw = performance.now() - began;
        }
      }
      if (neck.loft.chain === null)
        return humanResultFailure(
          "The original neck interval could not produce a chain.",
          "neck",
          neck.loft.diagnostics,
          "a neck interval admitting a loft chain",
          "construction",
        );
      return { success: true, value: neck.loft.chain };
    };

  /**
   * The shared numerical placement consumes the original cut, never a manufactured chain.
   */
  const trunkSolution: IAutoMovieHumanBodySources.IOriginal["trunkSolution"] =
    (): ReturnType<IAutoMovieHumanBodySources.IOriginal["trunkSolution"]> => {
      if (solution !== undefined) return { success: true, value: solution };
      const began: number = performance.now();
      try {
        const boundary = neckBoundary();
        if (!boundary.success) return boundary;
        solution = humanTrunkSolverSolve({
          inputs: input.trunkInputs,
          stature,
          crotch: input.limbs.crotch,
          neckBoundary: boundary.value.seat,
          rawNeck: neckRaw,
        });
        diagnostics.push(...solution.diagnostics);
        return { success: true, value: solution };
      } finally {
        milliseconds.trunkConstraints = performance.now() - began;
      }
    };

  /**
   * Keep independent local limb placement before either source or whole bind consumes it.
   */
  const limbRest: IAutoMovieHumanBodySources.IOriginal["limbRest"] =
    (): IAutoMovieHumanLimbRest.IOutput => {
      rests ??= humanLimbRestCreate({
        stature,
        arms: input.limbs.arms,
        feet: input.limbs.feet,
        legs: input.limbs.legs,
        sex,
        diagnostics,
        hipForward: frame.perineum,
        shoulder: (): IAutoMovieResult<IAutoMovieHumanLimbRest.IShoulder, IAutoMovieGeometryError, null> => {
          const boundary = neckBoundary();
          if (!boundary.success) return boundary;
          const value = humanShoulderDatumCreate(
            input.trunkInputs,
            stature,
            boundary.value.seat.side,
          );
          return { success: true, value };
        },
      });
      return rests;
    };

  /**
   * A factory request prepares no whole rest, head, trunk, part or raw geometry.
   */
  const limbSources: IAutoMovieHumanBodySources.IOriginal["limbSources"] =
    (): IAutoMovieHumanLimbSources.IOutput => {
      limbs ??= humanLimbSourcesCreate({
        rest: limbRest(),
        measures: humanBodyAnatomyResolve(input.params),
        arms: input.limbs.arms,
        feet: input.limbs.feet,
        scale,
        crotch: input.limbs.crotch,
        diagnostics,
        completeLeg: input.completeLeg,
      });
      return limbs;
    };

  /**
   * Body-only rest data uses the common neck local/world datum, not eye or head geometry.
   */
  const bodyAnatomy: IAutoMovieHumanBodySources.IOriginal["bodyAnatomy"] =
    (): ReturnType<IAutoMovieHumanBodySources.IOriginal["bodyAnatomy"]> => {
      if (anatomy !== undefined) return { success: true, value: anatomy };
      const placement = trunkSolution();
      if (!placement.success) return placement;
      const placed = placement.value;
      const began: number = performance.now();
      try {
        const admitted = common();
        if (!admitted.success) return admitted;
        const actual = admitted.value;
        const body = humanSkeletonLawBody(
          { stature, diagnostics },
          {
            arms: input.limbs.arms,
            feet: input.limbs.feet,
            legs: input.limbs.legs,
            trunk: placed.landmarks,
            sex,
            limbs: limbRest(),
            neckBase: humanHeadNeckScalarsAxis(
              actual.pose.neck.layout.neck,
            ).point(actual.neckSource.bottom[1]),
            neckRadius: actual.pose.neck.layout.neck.radius,
          },
        );
        if (body.success) anatomy = body.value;
        return body;
      } finally {
        milliseconds.bodyAnatomy = performance.now() - began;
      }
    };
  return {
    ...input,
    stature,
    frame,
    limbRest,
    limbSources,
    diagnostics,
    milliseconds,
    common,
    neckBoundary,
    headSource,
    trunkSolution,
    bodyAnatomy,
    neckRaw,
  };
}
