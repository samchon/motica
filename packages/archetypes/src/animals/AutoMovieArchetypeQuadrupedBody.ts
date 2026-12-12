import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeBuilder } from "../core/AutoMovieArchetypeBuilder";
import type { AutoMovieArchetypeFriction } from "../core/AutoMovieArchetypeFriction";
import type { IQuadrupedBarrelSection } from "../internal/quadruped-anatomy/IQuadrupedBarrelSection";
import type { IQuadrupedProportionsBodyMass } from "../internal/quadruped-anatomy/IQuadrupedProportionsBodyMass";
import type { IQuadrupedProportionsColors } from "../internal/quadruped-anatomy/IQuadrupedProportionsColors";
import type { IQuadrupedProportionsHead } from "../internal/quadruped-anatomy/IQuadrupedProportionsHead";
import type { IQuadrupedProportionsLengths } from "../internal/quadruped-anatomy/IQuadrupedProportionsLengths";
import type { IQuadrupedProportionsNeck } from "../internal/quadruped-anatomy/IQuadrupedProportionsNeck";
import type { IQuadrupedProportionsStance } from "../internal/quadruped-anatomy/IQuadrupedProportionsStance";
import type { IQuadrupedProportionsTail } from "../internal/quadruped-anatomy/IQuadrupedProportionsTail";
import type { QuadrupedScapulaBone } from "../internal/quadruped-anatomy/QuadrupedScapulaBone";
import { barrelQuadrupedBodyArchetype } from "../internal/quadruped-anatomy/barrelQuadrupedBodyArchetype";
import { layQuadrupedBodyArchetype } from "../internal/quadruped-anatomy/layQuadrupedBodyArchetype";
import { rigQuadrupedBodyArchetype } from "../internal/quadruped-anatomy/rigQuadrupedBodyArchetype";

/**
 * A four-legged animal's body as one bar per bone, built from its species'
 * proportions: the bone vocabulary every quadruped shares, the joints at rest,
 * and the bars laid on a model under construction.
 *
 * The animal stands square on level ground, facing `+Z`, with the middle of its
 * trunk over the origin. Its bones are a trunk, the hindquarters behind it, a
 * neck, a head, a tail of three caudal bars, and four bones down each limb;
 * each is a bar from joint to joint, so the animal is posed by moving joints.
 * The trunk and the hindquarters are the barrel, an oval capsule whose
 * section's perimeter is the heart girth. A species differs from another only
 * by its `IBody`: bone lengths and standing angles as fractions of the height
 * at the withers and degrees, mass shares as percentages, and the few shapes
 * of the head, neck and tail.
 */
export namespace AutoMovieArchetypeQuadrupedBody {
  /** The four limbs. */
  export type Limb = "leftFore" | "rightFore" | "leftHind" | "rightHind";

  /** Every limb, in a fixed order. */
  export const LIMBS: readonly Limb[] = [
    "leftFore",
    "rightFore",
    "leftHind",
    "rightHind",
  ];

  /**
   * The bones, each also the id of the part that draws it: the trunk (with the
   * shoulder blades and the pelvis's front), the hindquarters (the pelvis
   * behind the hip joints and the buttock's muscles, out to the point of
   * buttock), the neck, the head, the head's optional jaw, lip and ears
   * (`FACE`) and the tail's three caudal bars (`TAIL`); down a fore limb the
   * humerus, the radius, the cannon and the pastern (with the hoof or the paw);
   * down a hind limb the femur, the tibia, the cannon and the pastern. The cannon is
   * the metacarpus or metatarsus and the pastern the digit, under the names a
   * horse's carry. Every limb bone hangs from the one above it; a fore limb's
   * uppermost hangs from its shoulder blade, which hangs from the trunk, and a
   * hind limb's from the hindquarters.
   */
  export type Bone =
    | "trunk"
    | "hindquarters"
    | "neck"
    | "head"
    | "tail"
    | "tailMiddle"
    | "tailTip"
    | FaceBone
    | QuadrupedScapulaBone
    | LimbBone;

  /**
   * A bar of the head that only some species lay, hung from the head: the
   * lower jaw, the upper lip and the ears.
   */
  export type FaceBone = "jaw" | "lip" | "leftEar" | "rightEar";

  /** A bone down a limb, from the humerus or the femur to the pastern. */
  export type LimbBone =
    | `${"leftFore" | "rightFore"}${"Humerus" | "Radius" | "Cannon" | "Pastern"}`
    | `${"leftHind" | "rightHind"}${"Femur" | "Tibia" | "Cannon" | "Pastern"}`;

  /**
   * The tail's caudal bars from the dock out, each a third of the tail and
   * hanging from the one before; the first hangs from the hindquarters. They
   * are also the ids of the parts that draw them.
   */
  export const TAIL: readonly ["tail", "tailMiddle", "tailTip"] = [
    "tail",
    "tailMiddle",
    "tailTip",
  ];

  /**
   * The head's optional bars, each a bone hung from the head where the species
   * lays its part, and the id of that part.
   */
  export const FACE: readonly FaceBone[] = ["jaw", "lip", "leftEar", "rightEar"];

  /**
   * Each limb's four bones from the top down, which are also the ids of the
   * parts that draw them.
   */
  export const BONES: Readonly<
    Record<Limb, readonly [LimbBone, LimbBone, LimbBone, LimbBone]>
  > = {
    leftFore: [
      "leftForeHumerus",
      "leftForeRadius",
      "leftForeCannon",
      "leftForePastern",
    ],
    rightFore: [
      "rightForeHumerus",
      "rightForeRadius",
      "rightForeCannon",
      "rightForePastern",
    ],
    leftHind: [
      "leftHindFemur",
      "leftHindTibia",
      "leftHindCannon",
      "leftHindPastern",
    ],
    rightHind: [
      "rightHindFemur",
      "rightHindTibia",
      "rightHindCannon",
      "rightHindPastern",
    ],
  };

  /**
   * The dimensions every quadruped draws, metres unless stated:
   *
   * - `withersHeight`: the withers above the ground, which scales every bone.
   * - `mass`: body mass, kilograms.
   * - `girth`: the heart girth's circumference, which sizes the barrel.
   * - `tempo`: how far this animal's stride time lies from the mean, in standard
   *   deviations.
   */
  export type Dimension = "withersHeight" | "mass" | "girth" | "tempo";

  /** Radii of each limb segment's bar, relative to withers height. */
  export interface IBoneRadii {
    /** Radius of the upper limb bar (humerus or femur), / withers height. */
    readonly upperLimb: number;

    /** Radius of the lower limb bar (radius or tibia), / withers height. */
    readonly lowerLimb: number;

    /** Radius of the cannon bar, / withers height. */
    readonly cannon: number;

    /** Radius of the pastern bar, / withers height. */
    readonly pastern: number;
  }

  /** A species' body: the proportions the rig and the bars are built from. */
  export interface IBody {
    /**
     * Bone lengths as fractions of withers height, from the top of each limb
     * down, and the torso's axial control span.
     */
    lengths: Readonly<IQuadrupedProportionsLengths>;

    /**
     * Initial neutral directions, degrees from down toward the front. Shared
     * grounding and parent-solid construction may articulate the first two
     * links, preserving all lengths, footprint and distal directions.
     */
    stance: Readonly<IQuadrupedProportionsStance>;

    /** The back's height as a fraction of the height at the withers. */
    back: number;

    /**
     * The point of buttock behind the point of shoulder, as a fraction of the
     * height at the withers.
     */
    buttock: number;

    /**
     * Optional measured mass shares, percent of body mass as printed;
     * normalized by their sum. Without shares the builder distributes the
     * authored total mass by solid volume, an explicit coarse uniform-density
     * approximation.
     */
    mass?: Readonly<IQuadrupedProportionsBodyMass>;

    /**
     * The withers' ball's radius as a fraction of the height at the withers;
     * its top stands at the withers height, just behind the neck's root.
     */
    withers: number;

    /**
     * The neck's root below the back and the neck bar's radius, fractions of
     * the height at the withers.
     */
    neck: Readonly<IQuadrupedProportionsNeck>;

    /**
     * The head, fractions of the height at the withers: the poll above the back
     * and ahead of the shoulder joints, the nose below and ahead of the poll,
     * the head bar's radius, and the mouth's corners above and behind the
     * nose.
     */
    head: Readonly<IQuadrupedProportionsHead>;

    /**
     * The tail: its bar's radius and its tip below and behind its root,
     * fractions of the height at the withers, and its root up and back from the
     * hindquarters' rounded end's centre, a fraction of the barrel's
     * half-depth.
     */
    tail: Readonly<IQuadrupedProportionsTail>;

    /**
     * Each limb bone's radius, from the top down, as a fraction of the height
     * at the withers.
     */
    bones: Readonly<IBoneRadii>;

    /**
     * The barrel's width over its depth at the heart girth, where the girth is
     * the section's perimeter; 1 is a round barrel.
     */
    section: number;

    /** Where the limbs' sagittal planes stand from the median plane. */
    track: ITrack;

    /** The coat's colour, and the tail's. */
    colors: Readonly<IQuadrupedProportionsColors>;

    /**
     * Known foot contact material; absent means unknown friction, never an
     * assumed hoof or rubber paw.
     */
    foot?: AutoMovieArchetypeFriction.Material;
  }

  /**
   * Where the limbs' sagittal planes stand: through the shoulder joints'
   * centres measured across the chest, or an authored inset from the barrel's
   * side.
   */
  export type ITrack = ITrackShoulders | ITrackInset;

  /**
   * Every limb's plane through the shoulder joints' centres, measured across
   * the chest. The hind limbs share it because a sound horse's hind and fore
   * hooves on one side print in one line: at the walk their average lateral
   * offset is 1.7 cm slow and 3.1 cm fast over 15 horses (Vincelette 2021,
   * Fossil Record 24:151, Sect. 3.1).
   */
  export interface ITrackShoulders {
    /**
     * The planes from the median plane, as a fraction of the height at the
     * withers.
     */
    shoulders: number;
  }

  /** Every limb's plane at an authored construction inset. */
  export interface ITrackInset {
    /** How far each limb stands inside the barrel's side, metres. */
    inset: number;
  }

  /** The joints and landmarks of a quadruped at rest, in the model's space. */
  export interface IRig {
    /** The back's height above the ground, metres. */
    back: number;

    /**
     * The trunk capsule's axial span, metres; connected joints lie in their
     * parent solids.
     */
    trunk: number;

    /**
     * Each connected neutral chain: shoulder/hip, elbow/stifle, carpus/hock,
     * fetlock and terminal endpoint. Four lengths, footprint and distal
     * directions are preserved; endpoint height gives the flat terminal
     * cylinder's sole ground Y=0.
     */
    limbs: Readonly<Record<Limb, readonly IAutoMovieVector3[]>>;

    /**
     * The point of buttock, `IBody.buttock` behind the initial shoulder site,
     * at the initial hind conformation's height. This provisional rump landmark
     * is independent of later neutral joint connection; no measured buttock
     * height is claimed.
     */
    buttock: IAutoMovieVector3;

    /** The neck's root on the trunk, where its bar starts. */
    neck: IAutoMovieVector3;

    /** The neck bar's radius, metres. */
    neckRadius: number;

    /**
     * The top of the neck at its root, just ahead of the withers, where a neck
     * strap crosses it.
     */
    crest: IAutoMovieVector3;

    /** The poll, where the head meets the neck. */
    poll: IAutoMovieVector3;

    /** The head bar's radius, metres. */
    headRadius: number;

    /** The nose, the head's front end. */
    nose: IAutoMovieVector3;

    /** The mouth's corners' middle, where a bit lies across the head. */
    mouth: IAutoMovieVector3;

    /**
     * The barrel's elliptic section, the trunk's and the hindquarters': its
     * perimeter is the heart girth and its semi-axes keep the body's section
     * ratio.
     */
    barrel: IQuadrupedBarrelSection;

    /**
     * The centre of the hindquarters' rounded rear end, a half-ellipsoid whose
     * rearmost point is the point of buttock on a short croup.
     */
    quarters: IAutoMovieVector3;

    /** The short croup's cap along its axis, when shorter than the barrel section. */
    quartersCapDepth?: number;

    /**
     * The tail's root, just inside the hindquarters' rounded rear end, up and
     * back from that end's centre.
     */
    dock: IAutoMovieVector3;
  }

  /**
   * A quadruped's joints and landmarks at rest.
   *
   * @param body The species' body.
   * @param dimensions The animal's dimensions: its withers height and girth are
   *   read.
   * @returns The rest rig.
   */
  export function rig(
    body: IBody,
    dimensions: Readonly<Partial<Record<Dimension, number>>>,
  ): IRig {
    return rigQuadrupedBodyArchetype(body, dimensions);
  }

  /**
   * The barrel the trunk and the hindquarters are generated from: its section
   * and each part's axis between its rounded ends' centres. A producer
   * publishes it with the animal (`AutoMovieArchetypeQuadruped.IRecord`), so a
   * reader takes the barrel from the record its geometry was generated by.
   */
  export interface IBarrel {
    /** The trunk's part of the barrel. */
    trunk: IBarrelPart;

    /** The hindquarters' part of the barrel. */
    hindquarters: IBarrelPart;
  }

  /**
   * One part of the barrel. At rest both parts share the barrel's section; a
   * breath swells only the trunk's.
   */
  export interface IBarrelPart {
    /** The elliptic section, metres. */
    section: IQuadrupedBarrelSection;

    /** The axis between the rounded ends' centres, metres. */
    length: number;

    /** Each cap's axial depth, metres. Defaults to the section's half-depth. */
    capDepth?: number;
  }

  /**
   * The barrel of a rest rig.
   *
   * @param rig The rest rig.
   * @returns The barrel `lay` generates the trunk and the hindquarters from.
   */
  export function barrel(
    rig: Pick<IRig, "back" | "trunk" | "barrel" | "quarters" | "quartersCapDepth">,
  ): IBarrel {
    return barrelQuadrupedBodyArchetype(rig);
  }

  /**
   * Lay the neutral bone bars, withers and explicitly profiled coarse ear
   * plates.
   *
   * @param body The species' body.
   * @param builder The model under construction.
   * @param withers The animal's height at the withers, metres.
   * @param rig The animal's rest rig, from `rig`.
   * @returns The barrel the trunk and the hindquarters were generated from,
   *   which the producer publishes.
   */
  export function lay<Affordance extends string, D extends string>(
    body: IBody,
    builder: AutoMovieArchetypeBuilder<Affordance, D>,
    withers: number,
    rig: IRig,
  ): IBarrel {
    return layQuadrupedBodyArchetype<Affordance, D>(
      body,
      builder,
      withers,
      rig,
    );
  }
}
