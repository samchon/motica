import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieResolvedBones } from "../pose/IAutoMovieResolvedBones";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { IAutoMovieMotionFrameTargetSite } from "./IAutoMovieMotionFrameTargetSite";
import type { IAutoMovieMotionFrameTargetWorld } from "./IAutoMovieMotionFrameTargetWorld";
import type { IAutoMovieMotionHumanActionContext } from "./IAutoMovieMotionHumanActionContext";
import type { IAutoMovieMotionHumanArmWrestle } from "./IAutoMovieMotionHumanArmWrestle";
import type { IAutoMovieMotionHumanBody } from "./IAutoMovieMotionHumanBody";
import type { IAutoMovieMotionHumanEffector } from "./IAutoMovieMotionHumanEffector";
import type { IAutoMovieMotionHumanGrasp } from "./IAutoMovieMotionHumanGrasp";
import type { IAutoMovieMotionHumanMeetingKindHand } from "./IAutoMovieMotionHumanMeetingKindHand";
import type { IAutoMovieMotionHumanMeetingKindSite } from "./IAutoMovieMotionHumanMeetingKindSite";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";
import type { IAutoMovieMotionHumanVariation } from "./IAutoMovieMotionHumanVariation";
import type { IAutoMovieMotionMeeting } from "./IAutoMovieMotionMeeting";

/**
 * The props and records of `AutoMovieMotionHumanMeeting`: what performers of a
 * meeting read in common.
 */
export namespace IAutoMovieMotionHumanMeeting {
  /** One role of a shared meeting: who plays it, with which hand. */
  export interface IShareRole {
    /** The role's name. */
    name: string;
    /** The performer. */
    subject: string;
    /** The hand that makes the contact. */
    side: AutoMovieHumanSide;
  }

  /** A meeting to share between its roles (`AutoMovieMotionHumanMeeting.share`). */
  export type IShare = IShareOrdinary | IShareArmWrestle;

  /** A meeting whose contacts use the kind's placement rule. */
  export interface IShareOrdinary extends IShareTiming {
    /** The entry in `AutoMovieMotionHumanMeeting.KINDS`. */
    kind: Exclude<Kind, "armWrestle">;
    /** The prop the meeting passes or touches, when applicable. */
    prop?: string;

    /** The authored contact second and, when both bounds are given, its dwell. */
    window?: IAutoMovieMotionMeeting.IWindow;
  }

  /** A fixed clasp on two seated entries with separately authored elbow seats. */
  export interface IShareArmWrestle extends IShareTiming {
    /** The fixed tabletop contact. */
    kind: "armWrestle";
    /**
     * The finite receiving faces, by role. Each face's origin is the point
     * where that role's displayed elbow already rests at its seated entry.
     * Both props must stay at rest through the contact.
     */
    elbows: Readonly<
      Record<"first" | "second", IAutoMovieMotionHumanArmWrestle.IParamsPad>
    >;
    /**
     * The common palm surface frame. Its +Y points out of the first role's
     * palm, its +Z runs along both roles' fingers, and the second role's
     * palm faces the opposite way.
     */
    clasp: IAutoMovieMotionFrameTargetWorld;
  }

  /** Roles and scheduling shared by meetings. */
  export interface IShareTiming {
    /**
     * Its roles, each a role the kind's entry declares; every role's law gives
     * the same list.
     */
    roles: readonly IShareRole[];
    /**
     * The film second the contact falls at, given; computed from the roles'
     * reaches when absent.
     */
    time?: number;
    /**
     * Seconds the contact is held or lasts before the hands part, given; the
     * entry's dwell read at the roles' skills when absent.
     */
    hold?: number;
  }

  /** One shared contact for every role of a meeting. */
  export interface IShared {
    /** The meeting record. */
    meeting: IAutoMovieMotionMeeting;
    /**
     * Each role's contact frame, world, by role name. It sits at the contact
     * point facing the meeting's heading, its +Y on the outward normal of that
     * role's contacting surface. For a fitted clasp its +Z follows the fingers.
     */
    frames: Readonly<Record<string, IAutoMovieRigidTransform>>;
    /** The contact's second, since the action's start. */
    time: number;
    /**
     * Each hand role's turn of its palm about the contact's normal, degrees,
     * by role name. A solid handshake fits the turns together against both
     * forearms, from the fingers level toward the partner. The fitted frames
     * include these turns. Absent when the meeting fits no turn.
     */
    turns?: Readonly<Record<string, number>>;
    /** The kind's maximum displacement of the held contact, metres. */
    amplitude?: number;
    /**
     * Each declared elbow support frame, world, by role name, for a fitted
     * tabletop clasp. Its origin is the material point on the face.
     */
    elbows?: Readonly<Record<string, IAutoMovieRigidTransform>>;
  }

  /** One hand and its body at an authored palm-to-palm contact. */
  export interface IClaspHand {
    /** The performer, ordered by id when choosing the turns and closing fingers. */
    subject: string;
    /** The hand's rig and colliders. */
    body: IAutoMovieMotionHumanBody;
    /** The posture on which the hand reaches the contact. */
    posture: IAutoMovieMotionHumanPosture;
    /** The palm's outward unit normal in world space. */
    palm: IAutoMovieVector3;
    /** The fingers' initial direction in the palm plane, a world unit vector. */
    fingers: IAutoMovieVector3;
  }

  /** A fixed palm contact and the two hands fitted to it. */
  export interface IClasp {
    /** The same side on both performers. */
    side: AutoMovieHumanSide;
    /** Both palms' contact point, world metres. */
    point: IAutoMovieVector3;
    /** The vertical reach reserve above and below the point, metres. */
    amplitude: number;
    /** Two different performers. The result is for the first hand. */
    hands: readonly [IClaspHand, IClaspHand];
    /** Whether to close the digits around the other hand. */
    close: boolean;
    /** Keep the authored finger directions when the shared meeting has fitted them. */
    fixedAttitude?: boolean;
  }

  /** The first hand's fitted wrist and fingers, with its pair's clearance. */
  export interface IClasped extends Pick<
    IAutoMovieMotionHumanGrasp.IReach,
    "wrist" | "reference" | "turn"
  > {
    /** The signed minimum open-digit to partner forearm distance, metres. */
    clearance: number;
    /** The first hand's open digit angles, clinical degrees. */
    offered: IAutoMovieMotionHumanPosture["joints"];
    /** The first hand's contact digit angles, clinical degrees. */
    fingers: IAutoMovieMotionHumanPosture["joints"];
  }

  /**
   * The name of a meeting kind in `AutoMovieMotionHumanMeeting.KINDS`, the one
   * closed table of contacts made together. It grows additively, each entry
   * with its sources.
   */
  export type Kind =
    | "handshake"
    | "highFive"
    | "lowFive"
    | "fistBump"
    | "kissHand"
    | "toast"
    | "handover"
    | "relayPass"
    | "backToBack"
    | "armWrestle";

  /**
   * A meeting kind as data: its roles, each role's contact, and the timing of
   * the approach and the contact. `AutoMovieMotionHumanMeeting.share` reads
   * it, so an act states only who plays each role with which hand, the prop,
   * and a given second or hold.
   *
   * The contact lies on the line between the roles, at the mean of the hand
   * contacts' heights and the same share of each hand role's reach. A role
   * whose contact is a site of its own body turns about its hips to bring it.
   */
  export interface IKind {
    /**
     * The roles, at least two, each named once; the law names its role among
     * these.
     */
    roles: readonly IKindRole[];

    /** The approach and the contact's dwell. */
    timing: IKindTiming;

    /** Where the entry's contacts and timing come from. */
    source: string;

    /**
     * Maximum displacement of the held contact, in metres, such as a
     * handshake's pump. When both roles are present, shared placement
     * reserves this much from each hand role's estimated reach. The fitted
     * arm goals check the actual wrist reach and hand attitude. Defaults to 0.
     */
    amplitude?: number;
  }

  /** One role of a meeting kind and the contact it makes. */
  export interface IKindRole {
    /** The role's name, unique within the kind (`giver`, `presenter`). */
    name: string;

    /** The contact the role makes. */
    contact: IKindContact;
  }

  /**
   * A role's contact: a surface of its acting hand at a height band, or a site
   * of its own body brought to the meeting.
   */
  export type IKindContact =
    | IAutoMovieMotionHumanMeetingKindHand
    | IAutoMovieMotionHumanMeetingKindSite;

  /**
   * Which way a contacting hand surface faces: toward the partner along the
   * floor, up, down, or across toward the body's midline (a handshake's palm,
   * turned toward the side opposite the acting hand).
   */
  export type KindFacing = "partner" | "up" | "down" | "medial";

  /** The timing of a meeting kind. */
  export interface IKindTiming {
    /**
     * The width of the contact, metres, as an aimed movement's goal. Each
     * role's approach is a Fitts reach onto it at the role's own skill
     * (`AutoMovieMotionHumanVariation.accuracy`).
     */
    width: number;

    /** What follows the contact and for how long. */
    dwell: IKindDwell;
  }

  /**
   * The contact's dwell: held (a handshake, a toast) or a rebound that parts
   * as it lands (a high five), with its cited seconds across skill. The longest
   * role's reading is the meeting's.
   */
  export interface IKindDwell {
    /** Whether the contact is held or rebounds. */
    type: "hold" | "rebound";

    /** The dwell's seconds across skill. */
    seconds: IAutoMovieMotionHumanVariation.IRange;
  }

  /** A cue given to an entity (`AutoMovieMotionHumanMeeting.cue`). */
  export interface ICue {
    /** The act's phases the instant is named on. */
    phases: IAutoMovieMotionHumanPhases<string>;
    /** The cued entity: a horse, a dog, a vehicle. */
    entity: string;
    /** The cue's name in the entity's vocabulary (`legAid`, `whip`, `halt`). */
    name: string;
    /** The instant the cue is given at. */
    at: string;
  }

  /** A partner's event waited on (`AutoMovieMotionHumanMeeting.wait`). */
  export interface IWait {
    /**
     * The partner: another action's anchor, or an entity's id whose plan names
     * the event among its instants.
     */
    partner: string;
    /** The partner's event. */
    event: string;
    /**
     * The reaction delay, seconds; the performer's draw of the generic
     * reaction range (`AutoMovieMotionHumanVariation.reaction`) when absent.
     */
    delay?: number;
  }

  /**
   * A two-person key pose to adapt to the meeting's performers
   * (`AutoMovieMotionHumanMeeting.mesh`): the pose as solved on two reference
   * bodies, placed in the meeting's frame, and the joint pairs it holds in
   * contact.
   */
  export interface IMesh {
    /**
     * The meeting the pose is placed in: its roles name the performers whose
     * bodies the pose is adapted to, and its frame places the result.
     */
    meeting: IAutoMovieMotionMeeting;

    /**
     * The two roles in mesh order: the first role's joints are each contact's
     * `a`, the second's its `b`.
     */
    roles: readonly [string, string];

    /** The key pose of each role, by role name. */
    pose: Readonly<Record<string, IMeshKey>>;

    /**
     * The contacts the pose holds: a joint of the first role on a joint of the
     * second, each kept at the offset the key pose gives it.
     */
    contacts: readonly IMeshContact[];
  }

  /** One role's body at the key pose. */
  export interface IMeshKey {
    /** The reference body the pose was solved on. */
    body: IAutoMovieMotionHumanBody;

    /**
     * Its resolved bones at the key pose, solved with the meeting's frame at
     * the world origin heading +Z, so each `worldPosition` reads as the meeting
     * frame's left, up and forward metres.
     */
    bones: IAutoMovieResolvedBones;
  }

  /**
   * A contact of the key pose: a joint of the first role on a joint of the
   * second.
   */
  export interface IMeshContact {
    /** The first role's joint. */
    a: AutoMovieHumanoidBone;

    /** The second role's joint. */
    b: AutoMovieHumanoidBone;
  }

  /** A shared key pose for three or more performers (`AutoMovieMotionHumanMeeting.mesh`). */
  export interface IGroupMesh extends Pick<IMesh, "meeting" | "pose"> {
    /** Contacts carry the names of both of their roles. */
    type: "group";

    /** The distinct roles whose bodies are adapted together at the key pose. */
    roles: readonly [string, string, string, ...string[]];

    /** Joint offsets to fit together in the shared interaction mesh. */
    contacts: readonly IGroupMeshContact[];

    /** Joints held at fixed points in the key pose's meeting frame. */
    anchors?: readonly IGroupMeshAnchor[];
  }

  /** A key pose contact between joints on different performers. */
  export interface IGroupMeshContact {
    /** The first joint. */
    a: IGroupMeshJoint;

    /** The second joint. */
    b: IGroupMeshJoint;

    /**
     * First joint minus second in meeting-frame metres. Defaults to the key
     * pose's offset.
     */
    offset?: IAutoMovieVector3;
  }

  /** A group key joint held at an authored point, such as a planted ankle. */
  export interface IGroupMeshAnchor extends IGroupMeshJoint {
    /** The fixed point in meeting-frame metres. */
    point: IAutoMovieVector3;
  }

  /** A joint in a group's key pose. */
  export interface IGroupMeshJoint {
    /** The joint's role in the meeting. */
    role: string;

    /** The joint in that role's resolved key pose. */
    bone: AutoMovieHumanoidBone;
  }

  /** The key pose adapted to the meeting's performers. */
  export interface IMeshed {
    /** Each role's adapted pose, by role name. */
    roles: Readonly<Record<string, IMeshRole>>;
  }

  /** One role's adapted pose, in world metres where the meeting stands. */
  export interface IMeshRole {
    /** Its adapted joints, world metres. */
    joints: readonly (IAutoMovieVector3 | undefined)[];

    /** How far its hips moved from the key pose, world metres. */
    shift: IAutoMovieVector3;

    /**
     * Its limb goals: each wrist and ankle on its adapted joint, bent toward
     * its adapted elbow or knee, world metres.
     */
    limbs: IAutoMovieMotionHumanPosture["limbs"];
  }

  /**
   * Two performers joined while they move (`AutoMovieMotionHumanMeeting.link`).
   *
   * @template Instant The instants the phases name.
   */
  export interface ILink<
    Instant extends string = IAutoMovieMotionHumanPhases.Instant,
  > {
    /** The act's phases. */
    phases: IAutoMovieMotionHumanPhases<Instant>;

    /** The partner's subject. */
    partner: string;

    /** The partner's earlier placed action, required for `follow` and segment bearing. */
    anchor?: string;

    /** Seconds the follower's footfalls lag, or its seeded touch response. */
    delay?: number;

    /** The performer's touches on the partner, at least one. */
    holds: readonly ILinkHold[];

    /**
     * `lead` moves by the act's own base and the holds follow; `follow` keeps
     * a fixed world offset on the leader's straight, grounded walk, stepping
     * after it while keeping the holds on the leader's current frames.
     */
    role: "lead" | "follow";

    /**
     * Spring compliance cannot be supplied to an already placed walk. Pass
     * the compliance to `prepareLinkPair` before placing either role.
     */
    compliance?: ICompliance;

    /** The holds close. */
    start: Instant;

    /** The holds open; held past the act when absent. */
    end?: Instant;
  }

  /** One touch of a link. */
  export interface ILinkHold {
    /**
     * A hand, posterior elbow, forearm midpoint or sternum. Segment bearing
     * can retain opposed surfaces during a shared prepared world translation
     * with both poses fixed. One affine or quadratic cell may cover the hold,
     * or consecutive minimum-jerk cells with the same film stop times and
     * world displacement throughout.
     */
    effector: IAutoMovieMotionHumanEffector;

    /** The partner's region it stays on. A sternum hold uses `upperBack`. */
    on: IAutoMovieMotionFrameTargetSite;

    /** `grip` closes the hand on it; `bear` lays the effector there. */
    kind: "grip" | "bear";
  }

  /** How a follower gives to its leader. */
  export interface ICompliance {
    /** Seconds the follower's steps lag the leader's, 0 or more. */
    delay: number;

    /**
     * The spring's natural frequency, hertz, positive.
     *
     * @exclusiveMinimum 0
     */
    frequency: number;

    /**
     * The spring's damping ratio, positive; 1 is critical.
     *
     * @exclusiveMinimum 0
     */
    damping: number;
  }

  /** Inputs shared by both walks before either role is placed. */
  export interface ILinkPair<Instant extends string> {
    /** The leader's entry and complete native level-ground walk. */
    leader: ILinkLeader;

    /** The follower's entry, contact and clock. */
    follower: ILinkFollower<Instant>;

    /** The damping, frequency and lag of the follower's complete gait. */
    compliance: ICompliance;

    /** Follower minus leader horizontal offset at the spring's opening rest, in world metres. */
    restOffset: IAutoMovieVector3;
  }

  /** The walk and opening posture against which the follower is planned. */
  export interface ILinkLeader {
    /** The leader's action context. */
    context: IAutoMovieMotionHumanActionContext;

    /** The leader's clock, read for its end. */
    phases: Pick<IAutoMovieMotionHumanPhases<string>, "end">;

    /** The leader's complete native level-ground walk. */
    walk: IAutoMovieMotionHumanPreparedPart;
  }

  /** The follower's entry and the period when its hands stay on the leader. */
  export interface ILinkFollower<Instant extends string> extends Pick<
    ILink<Instant>, "phases" | "holds" | "start"
  > {
    /** The follower's action context. */
    context: IAutoMovieMotionHumanActionContext;

    /** The holds open. */
    end: Instant;

    /**
     * The follower's own complete straight walk, fitted to its own entry and
     * placed on its action clock starting at `start`, before the lag is added.
     * Its toe-offs and heel strikes must match the leader's relative gait
     * schedule: plan it with the leader's lead foot and `entrain` set to the
     * leader's walk (`IAutoMovieMotionHumanStep.IMeasureLocomote`). When
     * absent, the follower reuses the walk of the same rig.
     */
    walk?: IAutoMovieMotionHumanPreparedPart;
  }

  /** A prepared walk for each role of one compliant link. */
  export interface IPreparedLinkPair {
    /** The leader's prepared walk. */
    leader: IPreparedLinkRole;

    /** The follower's prepared walk. */
    follower: IPreparedLinkRole;
  }

  /** The context identity and ready-to-compose base of one linked performer. */
  export interface IPreparedLinkRole {
    /** The performer's subject id. */
    subject: string;

    /** The performer's body. */
    body: IAutoMovieMotionHumanBody;

    /** Film second of the performer's action time zero. */
    offset: number;

    /** The performer's ready-to-compose base. */
    part: IAutoMovieMotionHumanPreparedPart;
  }

  /** Select this performer's base from the prepared pair. */
  export interface ILinkPairPart {
    /** The pair prepared for both performers. */
    pair: IPreparedLinkPair;
  }
}
