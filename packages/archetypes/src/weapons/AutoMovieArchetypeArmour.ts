import type {
  AutoMovieHumanoidBone,
  IAutoMovieArchetypeError,
  IAutoMovieBodyMeasure,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanProp,
  IAutoMovieResult,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import "../core/index";
import { ARMOUR_BANDS } from "../internal/costume-fittings/ARMOUR_BANDS";
import { ARMOUR_GLANCE } from "../internal/costume-fittings/ARMOUR_GLANCE";
import { ARMOUR_MODELS } from "../internal/costume-fittings/ARMOUR_MODELS";
import { ARMOUR_UNITS } from "../internal/costume-fittings/ARMOUR_UNITS";
import { assembleCostumeArmour as assembleCostumeArmourImplementation } from "../internal/costume-fittings/assembleCostumeArmour";
import { boneArmourArchetype } from "../internal/costume-fittings/boneArmourArchetype";
import { createArmourArchetype } from "../internal/seeded-parameters/createArmourArchetype";
import { AutoMovieArchetypeCostumeCuirass } from "./AutoMovieArchetypeCostumeCuirass";
import { AutoMovieArchetypeCostumeGauntlet } from "./AutoMovieArchetypeCostumeGauntlet";
import { AutoMovieArchetypeCostumeGreave } from "./AutoMovieArchetypeCostumeGreave";
import { AutoMovieArchetypeCostumeHelmet } from "./AutoMovieArchetypeCostumeHelmet";
import { AutoMovieArchetypeCostumeMail } from "./AutoMovieArchetypeCostumeMail";
import { AutoMovieArchetypeCostumeVambrace } from "./AutoMovieArchetypeCostumeVambrace";

/** Creates catalogue armour pieces and binds separate pieces to a wearer. */
export namespace AutoMovieArchetypeArmour {
  /**
   * The piece of armour, which selects its shell, its catalogue models and the
   * body measurements it fits: an `openHelmet`, a `closedHelmet`, a
   * `brimmedHelmet`, a `cuirass`, a `mail` shirt, a `gauntlet`, a `vambrace`
   * (forearm) or a `greave` (lower leg).
   */
  export type Kind =
    | "openHelmet"
    | "closedHelmet"
    | "brimmedHelmet"
    | "cuirass"
    | "mail"
    | "gauntlet"
    | "vambrace"
    | "greave";

  /**
   * The affordance id: `wear`, the centre of the body part the piece covers,
   * `+Y` up the segment, where it rides its bone.
   */
  export type Affordance = "wear";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`, `width`, `depth`: the read piece's, as its record measures it; a
   *   mail shirt's height is its length.
   * - `thickness`: the plate's normal gauge; a minimum on unfitted elliptical
   *   walls.
   * - `pad`: a helmet's padding inside its plate.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "height"
    | "width"
    | "depth"
    | "thickness"
    | "pad"
    | "mass";

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** The open helmets, by Metropolitan Museum object ID. */
    openHelmet: "met26453" | "met25388";

    /** The closed helmets, by Metropolitan Museum object ID. */
    closedHelmet: "met23232" | "met26508";

    /** The brimmed helmets, by Metropolitan Museum object ID. */
    brimmedHelmet: "met26512" | "met21972";

    /** The cuirasses, by Metropolitan Museum object ID. */
    cuirass: "met22359" | "met23084";

    /** The mail pieces, by Metropolitan Museum object ID. */
    mail: "met34324" | "met22415" | "met633538" | "met27635";

    /** The gauntlets, by Metropolitan Museum object ID. */
    gauntlet: "met23255" | "met23256" | "met23199";

    /** The vambraces, by Metropolitan Museum object ID. */
    vambrace: "met24896" | "met35850";

    /** The greaves, by Metropolitan Museum object ID. */
    greave: "met22970" | "met22276";
  }

  /** Identifies a catalogue piece by its Metropolitan Museum object ID. */
  export type Model = IKindModels[Kind];

  /** Selects a piece, its optional fit, and fixed dimensions for its profile. */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** The silhouette and body segment to cover. */
    kind: K;

    /**
     * A catalogue record for this kind. The first record is the unseeded
     * default.
     */
    model?: IKindModels[K];

    /**
     * Measurements in metres used by the selected profile. Leave this unset for
     * the catalogue envelope. Supply finite positive values for the
     * measurements the profile reads. A cuirass needs shoulders above waist.
     * Mail adds its equivalent wall outside the fitted torso. A gauntlet uses
     * the forearm radius for its cuff.
     */
    measure?: Partial<IAutoMovieBodyMeasure>;

    /** Scene model ID. Defaults to `armour`. */
    id?: string;
  }

  /** Bones supported by the existing head, chest, hand and limb costume pieces. */
  export type IAssemblySlot =
    | "head"
    | "chest"
    | "leftHand"
    | "rightHand"
    | "leftLowerArm"
    | "rightLowerArm"
    | "leftLowerLeg"
    | "rightLowerLeg";

  /** An armour model whose `wear` socket aligns it to the covered segment. */
  export type IAssemblyModel = AutoMovieArchetype<Affordance, Dimension>;

  /**
   * The wearer's canonical T-pose rest positions in world metres, its bone
   * hierarchy and the measurements needed by the selected pieces.
   */
  export type IAssemblyWearer = Pick<
    IAutoMovieMotionHumanBody,
    "rest" | "bones" | "measure"
  >;

  /** Scene identity, body and costume pieces to bind without merging models. */
  export interface IAssemblyParams {
    /** The performer's scene identity. */
    subject: string;

    /** The performer's body, read at its rest to find each covered segment. */
    body: IAssemblyWearer;

    /**
     * At most one independent and anatomically corresponding model per bone,
     * each fitted to `body.measure`.
     */
    pieces: Readonly<Partial<Record<IAssemblySlot, IAssemblyModel>>>;
  }

  /**
   * The record a piece publishes with it (`AutoMovieArchetype.record`): the
   * body it was fitted to and its shell's height.
   */
  export interface IRecord {
    /** The record's kind. */
    kind: "armour";

    /**
     * The body measure the piece was fitted to (`IKindParams.measure`), or
     * `null` for a catalogue-sized piece.
     */
    fitted: Readonly<Partial<IAutoMovieBodyMeasure>> | null;

    /**
     * The shell's height along its `+Y`, metres, centred on `wear`: a fitted
     * cuirass's from the waist to the shoulders, a mail shirt's length, an
     * unfitted piece's record height.
     */
    height: number;

    /**
     * The piece split by the bones it rides when worn, each part its own
     * model: a gauntlet's cuff and back of the hand on the hand, its fingers
     * and its thumb on their own bones. Empty for a piece worn whole on one
     * bone.
     */
    segments: readonly ISegment[];
  }

  /**
   * A bone a part of a piece rides apart from the piece's own when worn, on
   * the piece's side: a mitten's fingers, which close together, on the middle
   * finger's proximal phalanx, its thumb on the thumb's.
   */
  export type SegmentBone = "MiddleProximal" | "ThumbProximal";

  /** A part of a piece that rides its own bone when worn (`IRecord.segments`). */
  export interface ISegment {
    /** The bone it rides on the piece's side; `null` for the piece's own bone. */
    bone: SegmentBone | null;

    /**
     * Its model: the piece's parts that ride that bone, in the piece's frame,
     * with the piece's `wear` socket and their share of its mass.
     */
    model: AutoMovieArchetype<Affordance, Dimension>;
  }

  /** A source model and its bone-relative placement for scene composition. */
  export interface IAssemblyPiece {
    /** The original source model with its existing id and geometry. */
    model: IAssemblyModel;

    /** The resolved binding for the performance and renderer. */
    worn: IAutoMovieMotionHumanProp.IWorn;
  }

  /**
   * Creates a catalogue or fitted armour piece with a single `wear` socket.
   *
   * Closed wall cells leave face, neck, arm, hem and limb cavities open. Museum
   * H/W/D and total mass remain the selected record's; fitted body boundaries
   * retain their exact measure, plate and provisional helmet pad. Unfitted
   * elliptical walls use the plate band as a minimum normal gauge; their
   * varying gauge preserves shared inner edges and the record envelope. This
   * coarse construction does not claim a uniform historical plate gauge. A mail
   * shirt covers its torso only, leaving arm openings: one rigid shell on the
   * chest cannot move sleeves with the arms. Fitted mail places its wall
   * outside the body's breadth/depth. Its wall is the recorded mass's
   * equivalent volume over that torso under the existing structural-steel
   * density, not a measurement of wire, weave or historical alloy. A gauntlet's
   * forearm radius sizes its cuff at its wrist end; its back of the hand,
   * mitten fingers and thumb are coarse authored envelopes, not a measured
   * hand, the fingers parting from the back at ANSUR II's palm share of the
   * hand's length, the thumb on the `+Z` side as a hand lies at rest. The
   * selected armet23232 retains its missing visor and arm-defense35850
   * excludes its separate elbow reinforce. Coarse opening fractions distinguish
   * the kinds without claiming calibrated artifact profiles. Each piece rides
   * one bone, +Y up the segment, +Z front, except a gauntlet's fingers and
   * thumb, which ride their own (`IRecord.segments`); wear is its origin. Brim
   * depth and plate metadata retain their existing contracts.
   *
   * @param params The kind, the read piece, the body's measure, and any
   *   dimension the author fixes.
   * @param seed The seed that picks the read piece left free and draws every
   *   dimension left free inside its band; absent, the first piece and the
   *   middle of each band.
   * @returns The piece and its record, or errors for independently invalid
   *   catalogue, dimension and fit inputs. A usable input can also refuse
   *   when its selected shell cannot realize a positive wall and cavity.
   */
  export function create(
    params: AutoMovieArchetypeArmour.IParams,
    seed?: number,
  ): AutoMovieArchetype.IAdmission<IAssemblyModel> {
    return createArmourArchetype(params, seed);
  }

  /**
   * Binds separate costume models to one performer's canonical bones.
   *
   * Each piece remains its own model. Its `wear` socket, the centre of the body
   * part it covers, is placed on that part's centre on the wearer's T-pose rest
   * with `+Y` up the segment and `+Z` toward the body's front. The binding is
   * that placement expressed in the slot bone's rest frame, so the piece rides
   * the bone through every pose:
   *
   * - A forearm or shank piece centres between the slot joint and the next joint
   *   down the limb (elbow and wrist, knee and ankle), `+Y` toward the upper
   *   joint;
   * - A gauntlet centres half the measured hand length from the wrist toward the
   *   middle finger's base, `+Y` toward the wrist; its fingers and its thumb,
   *   each its own model (`IRecord.segments`), ride the middle finger's and the
   *   thumb's proximal bones, so they close with the hand;
   * - A helmet centres midway between the head joint and the vertex at stature;
   * - A cuirass or mail shirt hangs from the shoulder height, its centre half its
   *   shell's height below it, over the chest joint.
   *
   * Every piece must be fitted to the wearer: created with `measure` holding
   * the wearer's own values for the measurements its kind reads, so its shell
   * neither clips into nor floats off the body.
   *
   * @param params The performer id and body, and up to one distinct costume
   *   model per slot.
   * @returns The admitted models and their initial worn bindings. A result can
   *   retain independently fitted pieces when another piece is refused.
   */
  export function assembleCostumeArmour(
    params: AutoMovieArchetypeArmour.IAssemblyParams,
  ): IAutoMovieResult<
    readonly AutoMovieArchetypeArmour.IAssemblyPiece[],
    IAutoMovieArchetypeError,
    readonly AutoMovieArchetypeArmour.IAssemblyPiece[] | null
  > {
    return assembleCostumeArmourImplementation(params);
  }

  /** Resolves the kind-specific public factory when its key is read. */
  export const PRODUCERS = {
    get openHelmet(): typeof AutoMovieArchetypeCostumeHelmet.create {
      return AutoMovieArchetypeCostumeHelmet.create;
    },
    get closedHelmet(): typeof AutoMovieArchetypeCostumeHelmet.create {
      return AutoMovieArchetypeCostumeHelmet.create;
    },
    get brimmedHelmet(): typeof AutoMovieArchetypeCostumeHelmet.create {
      return AutoMovieArchetypeCostumeHelmet.create;
    },
    get cuirass(): typeof AutoMovieArchetypeCostumeCuirass.create {
      return AutoMovieArchetypeCostumeCuirass.create;
    },
    get mail(): typeof AutoMovieArchetypeCostumeMail.create {
      return AutoMovieArchetypeCostumeMail.create;
    },
    get gauntlet(): typeof AutoMovieArchetypeCostumeGauntlet.create {
      return AutoMovieArchetypeCostumeGauntlet.create;
    },
    get vambrace(): typeof AutoMovieArchetypeCostumeVambrace.create {
      return AutoMovieArchetypeCostumeVambrace.create;
    },
    get greave(): typeof AutoMovieArchetypeCostumeGreave.create {
      return AutoMovieArchetypeCostumeGreave.create;
    },
  } satisfies Readonly<Record<Kind, unknown>>;

  /** Lists the kind IDs accepted by `create`, for runtime selection. */
  export const KINDS: readonly Kind[] = [
    "openHelmet",
    "closedHelmet",
    "brimmedHelmet",
    "cuirass",
    "mail",
    "gauntlet",
    "vambrace",
    "greave",
  ];

  /** Uses metres for lengths and kilograms for mass in bands and records. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = ARMOUR_UNITS;

  /**
   * Each kind's read pieces whole, the default first, as the Metropolitan
   * Museum's records give them (H, W, D, Wt.;
   * https://collectionapi.metmuseum.org/public/collection/v1/objects/{id}):
   *
   * - Open helmets: sallets 26453 (24.1, 28.6, 33.7 cm, 2984 g) and 25388 (26.7,
   *   23.5, 39.37 cm, 2769 g);
   * - Closed helmets: armet 23232 (29.2, 21.6, 28.6 cm, 2749 g) and close-helmet
   *   26508 (29.8, 22.2, 33.7 cm, 2656 g);
   * - Brimmed helmets: cabassets 26512 (27, 23.81, 34.3 cm, 1449 g) and 21972
   *   (25.4, 23.2, 33.5 cm, 1701 g);
   * - Cuirasses: 22359, breast and back 35.6 and 36.2 cm high, 30.5 cm wide, 4536
   *   g, its depth not stated, taken as its width; 23084's breastplate 37.5 x
   *   37.5 x 19.5 cm, 3112 g, with its backplate's 2340 g;
   * - Mail shirts: 34324 (91.5 cm long, 143 cm wide, 9071.9 g), 22415 (84, 132,
   *   9869 g), 633538 (86.4, 144.8, 7520.6 g) and 27635 (81, 137, 5562 g),
   *   their depth not stated, taken as their chest's;
   * - Gauntlets: 23255 (29.4, 14.6, 15.9 cm, 793.8 g), 23256 (21, 12.7, 12.4 cm,
   *   300.5 g), 23199 (26.7, 12.7, 11.1 cm, 581.2 g);
   * - Vambraces: 24896 (21, 11.4, 8.9 cm, 351 g) and 35850 (46.1, 16.8, 13.2 cm,
   *   1089 g);
   * - Greaves: 22970 (35.3, 12.7, 11.4 cm, 669 g) and 22276 (38.3, 11.7, 14.3 cm,
   *   854 g).
   */
  export const MODELS: Readonly<{
    [K in Kind]: Readonly<
      Record<IKindModels[K], Readonly<Partial<Record<Dimension, number>>>>
    >;
  }> = ARMOUR_MODELS;

  /**
   * A plate piece's glance angle, degrees from the plate's normal, a
   * provisional value: Peter Jones's long bodkin against 1.5 mm mild steel
   * "penetrated perhaps 2 mm beyond the inner surface of the plate and then
   * broke while the rest of the arrow ricocheted" at 60 degrees and ricocheted
   * at 70 (Hardy, Longbow, as quoted at
   * https://willscommonplacebook.blogspot.com/2007/02/glancing-blows-and-armor-penetration.html,
   * not read at the book), the prototype publishes 60 degrees from this quoted
   * trial, not a universal critical angle. Williams's table of the energy to
   * defeat mild steel at an angle (The Knight and the Blast Furnace, 2003,
   * quoted there), rising to twice the square-on energy at 60 degrees, and
   * Hinsley's 30-degree strikes (The Historian, 2015, pp. 31-32) give no glance
   * angle. Searched for #3500 without a primary figure: Jones 1992 (Materials
   * Characterization 29) and the DTIC report ADA030268 on spheres ricocheting
   * from thin plates (unreadable). Magier et al. 2017, DOI
   * 10.5604/01.3001.0010.5152, uses two specific 96 g arrow types against 2 mm
   * steel in finite-element simulations and reports ricochet near 52 degrees;
   * those specimen-specific outcomes do not establish a universal cutoff
   * (author-hosted primary PDF,
   * https://www.researchgate.net/profile/Pawel-Zochowski/publication/320288999_NUMERICAL_ANALYSIS_OF_ENGLISH_BOWS_USED_IN_BATTLE_OF_CRECY/links/59ef29ae458515ec0c7a1284/NUMERICAL-ANALYSIS-OF-ENGLISH-BOWS-USED-IN-BATTLE-OF-CRECY.pdf).
   */
  export const GLANCE: number = ARMOUR_GLANCE;

  /**
   * The band of each free dimension a piece's record leaves, by kind: the
   * plate's thickness, a breastplate's band applied to the thinner limb plates,
   * provisional for them, and a helmet's padding.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = ARMOUR_BANDS;

  /**
   * Chooses the covered bone by kind, using the left side for omitted limb
   * sides.
   */
  export function bone(
    kind: Kind,
    side: "left" | "right" | undefined = undefined,
  ): AutoMovieHumanoidBone {
    return boneArmourArchetype(kind, side);
  }
}
