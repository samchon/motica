import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanArmBones,
  IAutoMovieHumanArmBreadth,
  IAutoMovieHumanArmFrame,
  IAutoMovieHumanArmHandControls,
  IAutoMovieHumanArmJointWindows,
  IAutoMovieHumanArmWalk,
  IAutoMovieHumanSectionSite,
  IAutoMovieHumanSectionSource,
  IAutoMovieHumanSiteControls,
  IAutoMovieHumanWalkPart,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSiteControlsPrepare } from "../../calibration/site-controls/humanSiteControlsPrepare";
import { humanArmBreadthFit } from "../arm-breadth/humanArmBreadthFit";
import { humanArmFrameCreate } from "../arm-frame/humanArmFrameCreate";
import { humanArmHandControlsCreate } from "../arm-hand-controls/humanArmHandControlsCreate";
import { HUMAN_ARM_WALK_ORDER } from "./HUMAN_ARM_WALK_ORDER";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Prepare the common scalar/frame laws before either adjoining original is
 * published.
 *
 * @param name The chain's name, `arm.left` or `arm.right`.
 * @param bones The side's arm bones.
 * @param knuckle The third metacarpal's head, the palm's last centre.
 * @param reach The palm's distal cap reach past the final centre, half its
 *   anatomical palmar/dorsal depth rather than its radial breadth, mm.
 * @param sites The sites by rising place, the first standing nearest the
 *   shoulder (its box also fills the run inside the girdle).
 * @param joints The elbow's and the wrist's depths, mm, their turns' lengths.
 * @param gap Widest spacing between layers, mm.
 * @param crease Independent public palm-crease locus, when supplied.
 * @param radial Signed hand-across direction at MCP3; its endpoint
 *   normal-plane projection defines the C2 WJC-to-MCP3 roll, held relative to
 *   the base RMF afterward. Omission retains the base frame throughout.
 * @param measuring Production bideltoid and independently placed GH. The
 *   fixed upper segment is carried rigidly to arms-down; the proximal pole
 *   through the humeral midpoint defines this model's deltoid region. A
 *   standalone limb without torso inputs omits this width solve.
 * @returns The same normalized scalar/section/frame controls consumed
 *   directly by arm publication and hand attachments.
 */
export function humanArmWalkPrepare(
  name: string,
  bones: Pick<IAutoMovieHumanArmBones.IBones, "shoulder" | "elbow" | "wrist">,
  knuckle: AutoMovieVector3Tuple,
  reach: number,
  sites: IAutoMovieHumanArmWalk.ISiteLaw[],
  joints: IAutoMovieHumanArmJointWindows,
  gap: number,
  crease?: AutoMovieVector3Tuple,
  radial?: AutoMovieVector3Tuple,
  measuring?: IAutoMovieHumanArmWalk.IMeasuring,
  connection?: IAutoMovieHumanArmWalk.IShared,
): IAutoMovieHumanArmWalk.IPrepared {
  // A shared frame is one its owner already created successfully.
  const arranged: IAutoMovieResult<IAutoMovieHumanArmFrame.IOutput, IAutoMovieGeometryError, null> =
    connection !== undefined
      ? { success: true, value: connection.frame }
      : humanArmFrameCreate({
          name,
          bones,
          knuckle,
          reach,
          sites,
          joints,
          gap,
          crease,
          radial,
          order: HUMAN_ARM_WALK_ORDER,
        });
  function fail(detail: string): IAutoMovieHumanArmWalk.IPrepared {
    return {
      controls: null,
      diagnostics: [
        {
          producer: `view.${name}`,
          level: 2,
          contract: "shoulder source",
          detail,
        },
      ],
    };
  }
  if (!arranged.success) return fail(humanResultReason(arranged));
  const arrangement: IAutoMovieHumanArmFrame.IOutput = arranged.value;
  const source: IAutoMovieHumanWalkPart.ISource = arrangement.source;
  const run: number = arrangement.run;
  const d: number = arrangement.humerus;
  const handControls: IAutoMovieHumanArmHandControls.IOutput | undefined =
    connection?.hand ??
    (source.input.sites.some(
      (site: IAutoMovieHumanSectionSite): boolean => site.site === "forearm",
    ) &&
    source.input.sites.some(
      (site: IAutoMovieHumanSectionSite): boolean => site.site === "wrist",
    )
      ? humanArmHandControlsCreate(arrangement)
      : undefined);
  if (handControls?.hand.controls === null) return handControls.hand;
  const connected: IAutoMovieHumanSectionSource =
    handControls?.connect(source.input) ?? source.input;

  /**
   * Original callers lacking a hand chart retain their direct whole-source
   * controls.
   */
  function shared(
    input: IAutoMovieHumanSectionSource,
  ): IAutoMovieHumanArmWalk.IPrepared {
    const prepared: IAutoMovieHumanSiteControls.IOutput =
      humanSiteControlsPrepare(input);
    if (prepared.controls === null)
      return { controls: null, diagnostics: prepared.diagnostics };
    const original: IAutoMovieHumanSiteControls.IControls = prepared.controls;
    const wrist: IAutoMovieHumanSectionSite | undefined = input.sites.find(
      (site: IAutoMovieHumanSectionSite): boolean => site.site === "wrist",
    );
    const hand: IAutoMovieHumanArmWalk.IHandChart | null =
      wrist === undefined
        ? null
        : {
            domain: [wrist.station, original.scalars.stations.at(-1)!],
            stations: [
              wrist.station,
              ...original.scalars.stations.filter(
                (station: number): boolean => station > wrist.station,
              ),
            ],
          };
    return {
      controls: { ...original, hand },
      diagnostics: prepared.diagnostics,
    };
  }
  const prepareInput: (
    input: IAutoMovieHumanSectionSource,
  ) => IAutoMovieHumanArmWalk.IPrepared = handControls?.prepare ?? shared;
  if (measuring === undefined) return prepareInput(connected);
  const end: number = source.station(
    0,
    (run + measuring.humerus / 2) / (run + d),
  );
  if (end > source.runs[0]!.end)
    return fail(
      "The selected deltoid measuring domain enters the elbow turn",
    );
  const normalized: IAutoMovieResult<IAutoMovieHumanArmBreadth.IResult, IAutoMovieGeometryError, null> =
    humanArmBreadthFit(
      connected,
      name.endsWith("left") ? "left" : "right",
      [0, end],
      measuring.breadth,
      measuring.lateral,
    );
  return !normalized.success
    ? fail(humanResultReason(normalized))
    : prepareInput(normalized.value.input);
}
