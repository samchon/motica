import type {
  IAutoMovieHumanArmFrame,
  IAutoMovieHumanArmHandControls,
  IAutoMovieHumanArmSources,
  IAutoMovieHumanArmWalk,
  IAutoMovieHumanBodyLane,
  IAutoMovieHumanBodyMeasures,
  IAutoMovieHumanDigitWalk,
  IAutoMovieHumanHandBones,
  IAutoMovieHumanHandParent,
  IAutoMovieHumanSourceDefinition,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieHumanSiteViewPart } from "../../../generation/AutoMovieHumanSiteViewPart";
import { humanSiteDefinitionPublish } from "../../calibration/site-definition/humanSiteDefinitionPublish";
import { humanDigitInterimFinger } from "../../digit/digit-interim/humanDigitInterimFinger";
import { humanDigitWalkDefine } from "../../digit/digit-walk/humanDigitWalkDefine";
import { humanHandAttachmentAttach } from "../../hand/hand-attachment/humanHandAttachmentAttach";
import { humanHandParentFromControls } from "../../hand/hand-parent/humanHandParentFromControls";
import { HUMAN_TRUNK_ROWS_MAX_GAP } from "../../trunk/trunk-rows/HUMAN_TRUNK_ROWS_MAX_GAP";
import { humanArmFrameCreate } from "../arm-frame/humanArmFrameCreate";
import { humanArmHandControlsCreate } from "../arm-hand-controls/humanArmHandControlsCreate";
import { humanArmInterimSites } from "../arm-interim/humanArmInterimSites";
import { HUMAN_ARM_WALK_ORDER } from "../arm-walk/HUMAN_ARM_WALK_ORDER";
import { humanArmWalkPrepare } from "../arm-walk/humanArmWalkPrepare";
import { HUMAN_ARM_SOURCES_FINGERS } from "./HUMAN_ARM_SOURCES_FINGERS";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Prepare this side's actual arm laws once; no leg, foot, trunk or opposite
 * arm is evaluated.
 */
export function humanArmSourcesCreate(
  input: IAutoMovieHumanArmSources.IInput,
): IAutoMovieHumanArmSources.IOutput {
  const side: IAutoMovieHumanArmSources.IInput["side"] = input.side;
  const measures: IAutoMovieHumanBodyMeasures = input.measures;
  const {
    shoulder,
    elbow,
    wrist,
  }: IAutoMovieHumanArmSources.IInput["rest"]["bones"] = input.rest.bones;
  const hand: IAutoMovieHumanHandBones.IOutput = input.rest.hand;
  const knuckle: Vec3 = hand.knuckle;
  const crease: Vec3 = hand.crease;

  // The arm and palm's sites from the person's tapes.
  const humerus: number = Math.hypot(
    ...shoulder.map((value: number, c: number): number => value - elbow[c]!),
  );
  const arm: IAutoMovieHumanArmWalk.ISiteLaw[] =
    humanArmInterimSites(
      side,
      input.arms,
      elbow,
      wrist,
      {
        projection: input.rest.projection,
        humerus,
      },
      true,
      hand.radialCenter,
    );
  function depth(site: string): number {
    const s: IAutoMovieHumanArmWalk.ISiteLaw | undefined = arm.find(
      (l: IAutoMovieHumanArmWalk.ISiteLaw): boolean => l.site === site,
    );
    if (s === undefined)
      throw new Error(`The ${side} arm lacks its sided ${site} source law`);
    return s.edges[0] - s.edges[2];
  }
  const palm: IAutoMovieHumanArmWalk.ISiteLaw = arm.find(
    (site: IAutoMovieHumanArmWalk.ISiteLaw): boolean =>
      site.site === "knuckles",
  )!;
  const palmDepth: number = palm.edges[1] - palm.edges[3];

  // The common chart is skeletal geometry only. Its local palm controls
  // close no upper-arm tape or bideltoid constraint for a digit request.
  const frame: () => IAutoMovieHumanArmFrame.IOutput =
    AutoMovieHumanSiteViewPart.lazy((): IAutoMovieHumanArmFrame.IOutput => {
      const value: IAutoMovieResult<IAutoMovieHumanArmFrame.IOutput, IAutoMovieGeometryError, null> =
        humanArmFrameCreate({
          name: `arm.${side}`,
          bones: { shoulder, elbow, wrist },
          knuckle,
          reach: palmDepth / 2,
          sites: arm,
          joints: { elbow: depth("elbow"), wrist: depth("wrist") },
          gap: HUMAN_TRUNK_ROWS_MAX_GAP,
          crease,
          radial: hand.frame.across,
          order: HUMAN_ARM_WALK_ORDER,
        });
      if (!value.success) throw new Error(humanResultReason(value));
      return value.value;
    });
  const shared: () => IAutoMovieHumanArmHandControls.IOutput =
    AutoMovieHumanSiteViewPart.lazy(
      (): IAutoMovieHumanArmHandControls.IOutput =>
        humanArmHandControlsCreate(frame()),
    );

  const armControls: () => IAutoMovieHumanArmWalk.IPrepared =
    AutoMovieHumanSiteViewPart.lazy((): IAutoMovieHumanArmWalk.IPrepared =>
      humanArmWalkPrepare(
        `arm.${side}`,
        { shoulder, elbow, wrist },
        knuckle,
        palmDepth / 2,
        arm,
        { elbow: depth("elbow"), wrist: depth("wrist") },
        HUMAN_TRUNK_ROWS_MAX_GAP,
        crease,
        hand.frame.across,
        {
          breadth: input.arms.bideltoid,
          lateral: Math.abs(shoulder[2]),
          humerus,
        },
        { frame: frame(), hand: shared() },
      ),
    );
  const armDefinition: () => IAutoMovieHumanSourceDefinition =
    AutoMovieHumanSiteViewPart.lazy((): IAutoMovieHumanSourceDefinition =>
      humanSiteDefinitionPublish(armControls()),
    );
  const handParent: () => IAutoMovieHumanHandParent.IOutput =
    AutoMovieHumanSiteViewPart.lazy((): IAutoMovieHumanHandParent.IOutput =>
      humanHandParentFromControls(shared().hand),
    );
  function branch(
    walk: IAutoMovieHumanDigitWalk.IInput,
  ): IAutoMovieHumanBodyLane.IDigit {
    const digit: IAutoMovieHumanDigitWalk.IInput =
      humanHandAttachmentAttach(handParent(), walk);
    return {
      type: "digit",
      digit,
      definition: humanDigitWalkDefine(digit),
      fold: {
        search: { phi: 0, from: 0, to: 0.5 },
        radius: walk.law("base").breadth / 2,
      },
    };
  }

  // The source hand owns these material directions. A cross product of
  // unequal metacarpals and an already flexed middle phalanx would
  // reconstruct a different frame and then lend it to every digit.
  const handLength: number =
    (side === "left" ? input.arms.left : input.arms.right).length /
    input.scale;
  function finger(
    f: "Index" | "Middle" | "Ring" | "Little",
    digit: 2 | 3 | 4 | 5,
  ): IAutoMovieHumanBodyLane.IDigit {
    const source: IAutoMovieHumanHandBones.IDigit = hand.fingers[f];
    return branch(
      humanDigitInterimFinger(
        `finger.${side}.${f.toLowerCase()}`,
        source.centres,
        source.dorsal,
        measures.sex,
        handLength,
        digit,
        input.scale,
      ),
    );
  }
  const digits: Map<string, () => IAutoMovieHumanBodyLane.IDigit> = new Map(
    HUMAN_ARM_SOURCES_FINGERS.map(
      (
        f: "Index" | "Middle" | "Ring" | "Little",
        k: number,
      ): [string, () => IAutoMovieHumanBodyLane.IDigit] => [
        `finger.${side}.${f.toLowerCase()}`,
        AutoMovieHumanSiteViewPart.lazy(
          (): IAutoMovieHumanBodyLane.IDigit =>
            finger(f, (k + 2) as 2 | 3 | 4 | 5),
        ),
      ],
    ),
  );
  digits.set(
    `thumb.${side}`,
    AutoMovieHumanSiteViewPart.lazy((): IAutoMovieHumanBodyLane.IDigit =>
      branch(
        humanDigitInterimFinger(
          `thumb.${side}`,
          hand.thumb.centres,
          hand.thumb.dorsal,
          measures.sex,
          handLength,
          1,
          input.scale,
        ),
      ),
    ),
  );

  return {
    definition: armDefinition,
    arm: (): Omit<IAutoMovieHumanBodyLane.ISideArm, "trunk"> => ({
      definition: armDefinition(),
      bones: { shoulder, elbow, wrist },
      knuckle,
      crease,
      radial: hand.frame.across,
      reach: palmDepth / 2,
      measuring: {
        breadth: input.arms.bideltoid,
        lateral: Math.abs(shoulder[2]),
        humerus,
      },
      sites: arm,
      joints: { elbow: depth("elbow"), wrist: depth("wrist") },
    }),
    digitNames: [...digits.keys()],
    digit(part: string): IAutoMovieHumanBodyLane.IDigit | undefined {
      return digits.get(part)?.();
    },
    fingers: (): IAutoMovieHumanBodyLane.IDigit[] =>
      [...digits.values()].map(
        (
          read: () => IAutoMovieHumanBodyLane.IDigit,
        ): IAutoMovieHumanBodyLane.IDigit => read(),
      ),
  };
}

/**
 * Original calibration-mm vector.
 */
type Vec3 = [number, number, number];
