import { AutoMovieEngineViewSection } from "@automovie/engine";
import type {
  IAutoMovieHumanHeadDome,
  IAutoMovieHumanHeadEyeOpening,
  IAutoMovieHumanHeadFeatures,
  IAutoMovieHumanHeadLayout,
  IAutoMovieHumanHeadLipContact,
  IAutoMovieHumanHeadPrior,
  IAutoMovieGeometryError,
  IAutoMovieViewPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";
import { humanHeadDomeAttempt } from "../head-dome/humanHeadDomeAttempt";
import { humanHeadLipContactCreate } from "../head-lip-contact/humanHeadLipContactCreate";
import { humanHeadLipPartOf } from "../head-lip-part/humanHeadLipPartOf";
import { humanHeadMassPartFrontAt } from "../head-mass-part/humanHeadMassPartFrontAt";
import { humanHeadMedianProfileProfileAt } from "../head-median-profile/humanHeadMedianProfileProfileAt";
import { humanHeadNosePartOf } from "../head-nose-part/humanHeadNosePartOf";
import { HUMAN_HEAD_PRIOR_PRIOR } from "../head-prior/HUMAN_HEAD_PRIOR_PRIOR";
import { HUMAN_HEAD_FEATURES_INSET } from "./HUMAN_HEAD_FEATURES_INSET";
import { humanHeadFeaturesNames } from "./humanHeadFeaturesNames";

/**
 * Prepare the five original factories; no host read or regional constructor
 * runs here.
 */
export function humanHeadFeaturesPrepare(
  plan: IAutoMovieHumanHeadLayout,
  mass: IAutoMovieViewPart,
  attempts?: IAutoMovieHumanHeadDome.IAttempt[],
): IAutoMovieHumanHeadFeatures.IPrepared {
  const k: number = plan.scale;
  let contact: IAutoMovieHumanHeadLipContact.IContact | undefined;

  /**
   * The paired lips borrow this same actual original contact at explicit
   * demand.
   */
  function lipContact(): IAutoMovieHumanHeadLipContact.IContact {
    contact ??= humanHeadLipContactCreate(mass, plan.stomion);
    return contact;
  }

  /**
   * Only this requested source reads the original mass's nasal fall.
   */
  function nose(): IAutoMovieHumanHeadFeatures.IFeature[] {
    // The nose's body from its views (`AutoMovieHumanHeadNosePart`), its axis
    // the inset and twice the face's sagitta under its half width behind the
    // profile, so its sides lie inside the face where the face turns back.
    const middle: number = (plan.nasion + plan.tip) / 2;
    const fall: number =
      humanHeadMassPartFrontAt(mass, middle, 0) -
      humanHeadMassPartFrontAt(mass, middle, plan.noseWidth);
    const depth: number = HUMAN_HEAD_FEATURES_INSET + 2 * fall;
    return [
      {
        part: humanHeadNosePartOf(plan, depth),
        join: "merge",
        seed: [humanHeadMedianProfileProfileAt(plan, middle), middle, 0],
        contact: HUMAN_HEAD_FEATURES_INSET,
        size: {
          height: plan.noseLead,
          halfExtent: plan.noseWidth,
        },
        parent: "head.mass",
        material: mass,
        elongated: true,
        search: { phase: 0, from: 0.5, to: 0 },
      },
    ];
  }

  /**
   * Each lip keeps its original source and shares only its contact
   * preparation.
   */
  function lip(upper: boolean): IAutoMovieHumanHeadFeatures.IFeature[] {
    return [
      {
        part: humanHeadLipPartOf(plan, upper, mass, lipContact()),
        join: "merge",
        seed: [plan.landmarks.stomion[0], plan.stomion, 0],
        contact: 0,
        size: {
          height: upper ? plan.upperLip : plan.lowerLip,
          halfExtent: plan.mouthWidth,
        },
        parent: "head.mass",
        material: mass,
        elongated: true,
        search: { phase: Math.PI / 2, from: 0, to: 1 },
      },
    ];
  }

  /**
   * Each orbital cutter owns its actual side input and explicit native host
   * reads.
   */
  function orbit(
    side: "left" | "right",
    sign: 1 | -1,
    eye: IAutoMovieHumanHeadEyeOpening,
  ): IAutoMovieHumanHeadFeatures.IFeature[] {
    const face: IAutoMovieHumanHeadPrior.IFace =
      HUMAN_HEAD_PRIOR_PRIOR.face;
    const z: number = sign * eye.place;
    const front: number = humanHeadMassPartFrontAt(mass, plan.eye, z);

    // The cutter reaches the lid margin, the prior's recess behind the
    // nasion's skin (`face.eyeRecess`): the closed lids over the globe are
    // the floor it leaves, so the head has no lid parts of its own. Lids
    // standing inside the bare head mass met nothing to join, and a cut to
    // the bony socket left a pit the globe is not there to fill.
    const floor: number =
      humanHeadMedianProfileProfileAt(plan, plan.nasion) -
      face.eyeRecess * k;
    const depth: number = Math.max(HUMAN_HEAD_FEATURES_INSET, front - floor);
    return dome(
      `orbit.${side}`,
      "diff",
      [front + HUMAN_HEAD_FEATURES_INSET, plan.eye, z],
      [-1, 0, 0],
      [0, 0, sign],
      [eye.length / 2, eye.height, eye.length / 2, eye.height],
      depth + HUMAN_HEAD_FEATURES_INSET,
      2,
      [front, plan.eye, z],
      mass,
      attempts,
    );
  }
  const builders: readonly (() => IAutoMovieHumanHeadFeatures.IFeature[])[] =
    [
      nose,
      (): IAutoMovieHumanHeadFeatures.IFeature[] => lip(true),
      (): IAutoMovieHumanHeadFeatures.IFeature[] => lip(false),
      (): IAutoMovieHumanHeadFeatures.IFeature[] => orbit("left", 1, plan.left),
      (): IAutoMovieHumanHeadFeatures.IFeature[] =>
        orbit("right", -1, plan.right),
    ];
  const factories: ReadonlyMap<
    string,
    () => IAutoMovieHumanHeadFeatures.IFeature[]
  > = new Map(
    humanHeadFeaturesNames().map(
      (
        name: string,
        i: number,
      ): [string, () => IAutoMovieHumanHeadFeatures.IFeature[]] => [
        name,
        builders[i]!,
      ],
    ),
  );
  const retained: Map<string, IAttempt> = new Map();
  return {
    names: [...factories.keys()],
    read(names?: readonly string[]): IAutoMovieHumanHeadFeatures.IFeature[] {
      const wanted: Set<string> | null =
        names === undefined ? null : new Set(names);
      return [...factories].flatMap(
        ([name, make]: [
          string,
          () => IAutoMovieHumanHeadFeatures.IFeature[],
        ]): IAutoMovieHumanHeadFeatures.IFeature[] => {
          if (wanted !== null && !wanted.has(name)) return [];
          const previous: IAttempt | undefined = retained.get(name);
          if (previous !== undefined) {
            if (!previous.success) throw previous.errors[0]!.value;
            return previous.value;
          }
          try {
            const parts: IAutoMovieHumanHeadFeatures.IFeature[] = make();
            retained.set(name, { success: true, value: parts });
            return parts;
          } catch (error: unknown) {
            retained.set(name, humanResultFailure(
              error instanceof Error ? error.message : String(error),
              `$input.features[${JSON.stringify(name)}]`, error,
              "the original regional feature's admitted geometry", "construction",
            ));
            throw error;
          }
        },
      );
    },
  };
}
/**
 * One factory's actual return or original thrown value, owned by this
 * preparation.
 */
type IAttempt = IAutoMovieResult<IAutoMovieHumanHeadFeatures.IFeature[], IAutoMovieGeometryError, null>;

/**
 * One dome feature.
 */
function dome(
  name: string,
  join: "merge" | "diff",
  origin: [number, number, number],
  outward: [number, number, number],
  along: [number, number, number],
  extents: [number, number, number, number],
  height: number,
  profile: number,
  seed: [number, number, number],
  host?: IAutoMovieViewPart,
  attempts?: IAutoMovieHumanHeadDome.IAttempt[],
): IAutoMovieHumanHeadFeatures.IFeature[] {
  const h: number = Math.max(HUMAN_HEAD_FEATURES_INSET + 0.5, height);
  const source: IAutoMovieHumanHeadDome.IPart | null =
    humanHeadDomeAttempt(
      {
        name,
        origin,
        outward,
        along,
        extents,
        height: h,
        profile,
        shoulder: AutoMovieEngineViewSection.ELLIPSE,
      },
      host,
      seed,
      attempts,
    );
  return source === null
    ? []
    : [
        {
          part: source,
          join,
          seed,
          contact:
            source.attachment === null || source.attachment.parameter === null
              ? HUMAN_HEAD_FEATURES_INSET
              : source.stations.at(-1)! - h + source.attachment.parameter,
          size: {
            height: h - HUMAN_HEAD_FEATURES_INSET,
            halfExtent: Math.min(...extents),
          },
          parent: "head.mass",
          ...(host === undefined ? {} : { material: host }),
          ...(source.attachment === null
            ? {}
            : { attachment: source.attachment }),
          elongated: Math.max(...extents) > 2 * Math.min(...extents),
        },
      ];
}
