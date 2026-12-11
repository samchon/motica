import type {
  IAutoMovieEnvironmentItem,
  IAutoMovieEnvironment,
  IAutoMovieEnvironmentModel,
  IAutoMovieEnvironmentModule,
  IAutoMovieEnvironmentRecipe,
  IAutoMovieError,
  IAutoMovieMotionHumanSupportTransfer,
  IAutoMovieResult,
  IAutoMovieTerrainRecipe,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDoor } from "../architecture/AutoMovieArchetypeDoor";
import type { AutoMovieArchetypeElevator } from "../architecture/AutoMovieArchetypeElevator";
import { createBuilding } from "../internal/building-construction/createBuilding";
import { createPassage } from "../internal/building-construction/createPassage";
import { createEnvironment } from "../internal/environment-assembly/createEnvironment";
import { environmentModel } from "../internal/environment-assembly/environmentModel";
import { createLift } from "../internal/lift-construction/createLift";
import { terrainEnvironmentArchetype } from "../internal/terrain-grading/terrainEnvironmentArchetype";
import type { IAutoMovieArchetypeEnvironmentBuildingFootprint } from "./IAutoMovieArchetypeEnvironmentBuildingFootprint";
import type { IAutoMovieArchetypeEnvironmentBuildingPoint } from "./IAutoMovieArchetypeEnvironmentBuildingPoint";

/** Public operations for Auto Movie Environment. */
export namespace AutoMovieArchetypeEnvironment {
  /** The room pair joined by an opening; `to` is null for outdoors. */
  export interface IBuildingOpeningBetween {
    /** First room, whose positive Z faces toward the second room or outdoors. */
    readonly from: string;
    /** Second room, or null when the opening leads outdoors. */
    readonly to: string | null;
  }

  /** Exact XZ wall segment for openings where the room pair is ambiguous. */
  export interface IBuildingOpeningEdge {
    /** First endpoint of the authored segment. */
    readonly from: IAutoMovieArchetypeEnvironmentBuildingPoint;
    /** Second endpoint of the authored segment. */
    readonly to: IAutoMovieArchetypeEnvironmentBuildingPoint;
  }

  /** Shared fields for an opening between rooms or to the outdoors. */
  export interface IBuildingOpeningBase {
    /** Unique within this level and distinct from its room IDs. */
    readonly id: string;
    /** Room relationship selected by this opening. */
    readonly between: IBuildingOpeningBetween;
    /** Exact XZ wall segment when the room pair identifies multiple walls. */
    readonly edge?: IBuildingOpeningEdge;
    /**
     * Signed offset in metres from the selected wall's centre along its local
     * +X; omitted means centred.
     */
    readonly offset?: number;
  }

  /** Hinged leaf and frame from the existing door producer. */
  export interface IBuildingDoorOpening extends IBuildingOpeningBase {
    /** Selects the hinged-door opening variant. */
    readonly kind: "door";
    /** Not admitted: the door's leaf sets the opening's width. */
    readonly width?: never;
    /** Not admitted: the door's leaf sets the opening's height. */
    readonly height?: never;
    /** Not admitted: a doorway's sill is at floor level. */
    readonly sill?: never;
    /**
     * Nominal leaf and hardware choices; this producer owns placement identity
     * and hinge kind.
     */
    readonly door?: IBuildingDoorOptions;
    /**
     * Optional swing, in seconds on the compiled shot clock and positive
     * degrees about the door's own hinge.
     *
     * A swing of at least 90 degrees opens the doorway when the leaf passes 90
     * degrees: from that second its threshold is walkable and, between two
     * rooms, its passage connector is open. A door without such a swing stays
     * closed, with neither.
     *
     * Every door's opening also states its leaf's travel as an `operation`: one
     * revolute panel `leaf` on the leaf element, turning from 0 to the hinge's
     * travel toward the side the door opens to, with states `closed` (0) and
     * `open` (this swing, or the hinge's travel without one), standing
     * `closed`. The swept volume and the environment's `clearance` findings
     * read it, while this swing's clip drives the leaf on screen.
     */
    readonly swing?: IBuildingDoorOpeningSwing;
  }

  /**
   * The hinged door's leaf and hardware variants a doorway accepts. The
   * building assigns its ID and kind, so a sliding door is not accepted.
   */
  export type IBuildingDoorOptions =
    | Omit<AutoMovieArchetypeDoor.ILeverParams, "id" | "kind">
    | Omit<AutoMovieArchetypeDoor.IKnobParams, "id" | "kind">
    | Omit<AutoMovieArchetypeDoor.IPlateParams, "id" | "kind">;

  /** The swing object of {@link IBuildingDoorOpening}. */
  export type IBuildingDoorOpeningSwing = {
    /** Shot-local second when the swing starts. */
    readonly from: number;
    /** Shot-local second when the swing reaches its final angle. */
    readonly to: number;
    /**
     * Positive hinge rotation in degrees, below 180 and within travel.
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 180
     */
    readonly degrees: number;
  };

  /** Clear aperture with ground at its sill. */
  export interface IBuildingPassageOpening extends IBuildingOpeningBase {
    /** Selects a clear passage opening with its sill at floor level. */
    readonly kind: "passage";
    /** Not admitted: a passage has no door. */
    readonly door?: never;
    /** Not admitted: a passage has no door to swing. */
    readonly swing?: never;
    /** Not admitted: a passage's sill is at floor level. */
    readonly sill?: never;
    /** Clear opening width in metres. */
    readonly width: number;
    /** Clear opening height in metres. */
    readonly height: number;
  }

  /** Air opening above the floor, with no walking threshold. */
  export interface IBuildingWindowOpening extends IBuildingOpeningBase {
    /** Selects a window opening without a floor threshold. */
    readonly kind: "window";
    /** Not admitted: a window opening has no door. */
    readonly door?: never;
    /** Not admitted: a window opening has no door to swing. */
    readonly swing?: never;
    /** Opening width in metres. */
    readonly width: number;
    /** Opening height in metres. */
    readonly height: number;
    /** Height of the window sill above the finished floor, in metres. */
    readonly sill: number;
  }

  /** A typed door, clear passage or window opening. */
  export type IBuildingOpening =
    | IBuildingDoorOpening
    | IBuildingPassageOpening
    | IBuildingWindowOpening;

  /** One storey with named floor regions and optional wall openings. */
  export interface IBuildingLevel {
    /** Path segment within this building. */
    readonly id: string;

    /**
     * Height of the finished floor above the building origin, in metres.
     * Omission starts at zero or follows the previous level.
     */
    readonly elevation?: number;

    /**
     * Clear height up from the floor, in metres; defaults to 2.8 m for coarse
     * staging.
     */
    readonly height?: number;

    /** Named regions, with at least one room. */
    readonly rooms: Readonly<
      Record<string, IAutoMovieArchetypeEnvironmentBuildingFootprint>
    >;

    /** Authored openings. Omission leaves walls intact. */
    readonly openings?: readonly IBuildingOpening[];
  }

  /** A named room address within one building. */
  export interface IBuildingRoomAddress {
    /** Level id containing the room. */
    readonly level: string;
    /** Room id within that level. */
    readonly room: string;
  }

  /** The stair centreline endpoints in local XZ metres, lower first. */
  export interface IBuildingStairRun {
    /** Lower endpoint of the stair centreline. */
    readonly from: IAutoMovieArchetypeEnvironmentBuildingPoint;
    /** Upper endpoint of the stair centreline. */
    readonly to: IAutoMovieArchetypeEnvironmentBuildingPoint;
  }

  /** One straight interior stair using two adjacent levels and one plan run. */
  export interface IBuildingStair {
    /**
     * Path segment for the stair's named supports and link, unique within the
     * building.
     */
    readonly id: string;

    /** Address of the lower room. */
    readonly from: IBuildingRoomAddress;

    /** The next higher level and its receiving room. */
    readonly to: IBuildingRoomAddress;

    /** Centreline endpoints in the building plan, lower first. */
    readonly run: IBuildingStairRun;

    /** Clear tread width across the run, metres. */
    readonly width: number;

    /** Number of equal risers and treads including the upper tread. */
    readonly steps: number;
  }

  /** Shared appearance for either building geometry source. */
  export interface IBuildingPropsBase {
    /**
     * SRGB exterior and partition swatch, defaulting to a neutral masonry
     * color.
     */
    readonly color?: string;
  }

  /** A building defined by levels, rooms and optional interior stair runs. */
  export interface IBuildingLevelPlanProps extends IBuildingPropsBase {
    /** Selects the level-plan building variant. */
    readonly type: "levels";
    /** Not admitted: the levels' rooms set the footprint. */
    readonly footprint?: never;
    /** Not admitted: the levels set the height. */
    readonly height?: never;
    /** Levels in bottom-to-top order with nonoverlapping vertical interiors. */
    readonly levels: readonly IBuildingLevel[];
    /** Wall thickness in metres; defaults to 0.15 m, centred on each plan edge. */
    readonly wallThickness?: number;
    /** Floor and top-slab thickness in metres; defaults to 0.18 m. */
    readonly slabThickness?: number;
    /** Interior stair runs; their footprints are cut into the adjoining slabs. */
    readonly stairs?: readonly IBuildingStair[];
  }

  /** An exterior-only building mass. */
  export interface IBuildingExteriorProps extends IBuildingPropsBase {
    /** Selects the exterior-only building variant. */
    readonly type: "exterior";
    /** Not admitted: an exterior-only mass has no levels. */
    readonly levels?: never;
    /** Not admitted: an exterior-only mass has no stairs. */
    readonly stairs?: never;
    /** Not admitted: an exterior-only mass has no slabs. */
    readonly slabThickness?: never;
    /** Not admitted: an exterior-only mass has no interior walls. */
    readonly wallThickness?: never;
    /** Footprint of an exterior-only mass. */
    readonly footprint: IAutoMovieArchetypeEnvironmentBuildingFootprint;
    /** Exterior height in metres. */
    readonly height: number;
  }

  /** Building geometry source: level plans or an exterior-only mass. */
  export type IBuildingProps = IBuildingLevelPlanProps | IBuildingExteriorProps;

  /**
   * A stop aligned to a named world sill. The sill must lie on the shaft axis
   * with the same upright orientation and landing direction.
   */
  export interface ILiftAnchorStop {
    /** Selects an anchored stop; optional, since `anchor` alone implies it. */
    type?: "anchor";
    /** Existing placed anchor whose upright sill the shaft must align to. */
    anchor: string;
    /** Not admitted: the anchor sets the stop's height. */
    height?: never;
  }

  /** A tagged stop at a lift-local floor height. */
  export interface ILiftHeightStop {
    /** Selects a stop at a local height. */
    type: "height";
    /** Finite floor height above the lift placement, in metres. */
    height: number;
    /** Not admitted: the height places the stop. */
    anchor?: never;
  }

  /** A local metre height or a named world sill constraint. */
  export type ILiftStop = number | ILiftHeightStop | ILiftAnchorStop;

  /**
   * One commanded stopped position at a full door state, on the shot clock. The
   * doors stay closed while the cab travels between stops. At one stop the cab
   * stays still and the doors interpolate between the keyed states.
   */
  export interface ILiftKey {
    /** Finite shot-local second, strictly increasing from zero. */
    seconds: number;

    /** Key of the sill the cab reaches at this second. */
    stop: string;

    /** The two door layers' state at this second. */
    doors: "closed" | "open";
  }

  /**
   * Authorable shaft and schedule settings. The stock car determines the
   * aperture for both door layers. Adjacent sills must be farther apart than
   * the door height for their openings to fit.
   */
  export interface ILiftProps {
    /**
     * At least two named local-height or anchor constraints on one vertical
     * shaft.
     */
    stops: Readonly<Record<string, ILiftStop>>;

    /** At least two keys from time zero, in strictly increasing seconds. */
    schedule: readonly ILiftKey[];

    /**
     * Metres between the cab floor edge and the fixed landing edge, greater
     * than the cab leaf depth.
     */
    gap: number;

    /**
     * Positive landing floor depth beyond its edge, metres along local +Z.
     *
     * @exclusiveMinimum 0
     */
    landingDepth: number;

    /** The catalogue car choices. The composer owns the instance id. */
    car?: Omit<AutoMovieArchetypeElevator.IParams, "id">;
  }

  /**
   * A prop surface selector of the support-transfer grammar: a prop subject id
   * and its surface affordance id.
   */
  export type ILiftSurface = IAutoMovieMotionHumanSupportTransfer.ISurface;

  /**
   * The foot, duration and destination station a crossing hands to the
   * support-transfer grammar unchanged.
   */
  export type ILiftTiming = Pick<
    IAutoMovieMotionHumanSupportTransfer,
    "lead" | "duration" | "landing"
  >;

  /**
   * The support-transfer input `transfer` returns: both surfaces plus the
   * crossing's foot, duration and station. Docking is left at its stationary
   * default.
   */
  export type ILiftTransfer = Pick<
    IAutoMovieMotionHumanSupportTransfer,
    "from" | "to" | "lead" | "duration" | "landing"
  >;

  /**
   * One shot-local transfer between the named landing and cab surfaces. The
   * stop and time select a docked window. The leading foot and optional
   * destination-surface coordinates use the existing support-transfer grammar.
   */
  export interface ILiftCrossing extends ILiftTiming {
    /** Scoped id of the placed lift module, including the environment name. */
    id: string;

    /** Name of the landing to cross. */
    stop: string;

    /** Whether the landing or cab supplies the entry support. */
    direction: "board" | "exit";

    /** Shot-local second at which this stationary transfer starts. */
    start: number;
  }

  /**
   * A reusable callable lift module with a boarding admission query. The same
   * schedule drives the placed lift and checks timing for a crossing of any
   * occurrence. The support-transfer law checks the actor's motion.
   */
  export interface ILiftDefinition {
    (context: IAutoMovieEnvironmentModule.IContext): IAutoMovieEnvironmentModule.IResult;

    /**
     * Turn an authored crossing into an existing support-transfer input.
     *
     * @param crossing The occurrence, stop, direction and planned interval.
     * @returns The support selectors and transfer parameters, or findings
     *   when the named stop is not docked throughout the interval.
     */
    transfer(crossing: ILiftCrossing): AutoMovieArchetype.IAdmission<ILiftTransfer>;
  }

  /** A generated opening anchor carrying clear section frames. */
  export interface IPassageOpeningEndpoint {
    /** Selects an opening endpoint; optional, since `opening` alone implies it. */
    readonly type?: "opening";
    /** Scoped opening anchor carrying generated clear section frames. */
    readonly opening: string;
    /** Not admitted: the opening places the endpoint. */
    readonly anchor?: never;
  }

  /** A tagged plain scenic anchor, the same mode as a bare anchor path. */
  export interface IPassageAnchorEndpoint {
    /** Selects a plain anchor endpoint. */
    readonly type: "anchor";
    /** Scoped anchor path the passage lands on. */
    readonly anchor: string;
    /** Not admitted: the anchor places the endpoint. */
    readonly opening?: never;
  }

  /** A plain scenic anchor or a generated opening with a clear section. */
  export type IPassageEndpoint =
    | string
    | IPassageAnchorEndpoint
    | IPassageOpeningEndpoint;

  /** Shared connection geometry between two scoped world anchors. */
  export interface IPassagePropsBase {
    /** First world anchor, in centreline position at its landing surface. */
    readonly from: IPassageEndpoint;
    /** Second world anchor, in centreline position at its landing surface. */
    readonly to: IPassageEndpoint;
    /** Full clear deck width, in metres. */
    readonly width: number;
    /** Required headroom in metres at a fitted opening, when stated. */
    readonly clearHeight?: number;
    /** Vertical thickness of suspended spans, in metres. Defaults to 0.18 m. */
    readonly thickness?: number;
    /** SRGB finish swatch, with neutral stone by default. */
    readonly color?: string;
  }

  /** A level bridge span. */
  export interface IPassageBridgeProps extends IPassagePropsBase {
    /** Selects a level bridge span. */
    readonly kind: "bridge";
  }

  /** A ramp span with an optional maximum slope. */
  export interface IPassageRampProps extends IPassagePropsBase {
    /** Selects a ramp span. */
    readonly kind: "ramp";
    /** Optional maximum absolute rise divided by horizontal run. */
    readonly maximumSlope?: number;
  }

  /** A stair span with a fixed number of equal rises and treads. */
  export interface IPassageStairsProps extends IPassagePropsBase {
    /** Selects a stair span. */
    readonly kind: "stairs";
    /** Number of equal rises and treads, including the top tread. */
    readonly steps: number;
  }

  /** Static span construction choices specific to the passage producer. */
  export type IPassageProps =
    | IPassageBridgeProps
    | IPassageRampProps
    | IPassageStairsProps;

  /**
   * Place typed modules and prepare the stage and runtime pieces a shot uses.
   *
   * Item keys are stable within the recipe. References address an item's origin
   * or its named anchors. Each module is evaluated once after its inputs
   * resolve. Emitted arrays keep source item order even when a reference is
   * forward.
   *
   * @param recipe Named items, optional seed and optional rigid world frame.
   * @returns The stage set and space, compile runtime records, architectural
   *   records, named world frames, the support of every set piece, judged
   *   against the merged space, the other pieces, the walls furnishing
   *   relations hung pieces on and each building's own sweep at its placement
   *   height, and the clearance findings where each building opening's moving
   *   leaf meets a staged piece.
   * @throws For malformed identity or placement, missing or cyclic references,
   *   conflicting emitted identities or invalid support or prop declarations.
   */
  export function create(
    recipe: IAutoMovieEnvironmentRecipe,
  ): IAutoMovieResult<IAutoMovieEnvironment, IAutoMovieError, IAutoMovieEnvironment | null> {
    return createEnvironment(recipe);
  }

  /**
   * Prepare a placed building from metre floor plans or an exterior footprint.
   *
   * Drafts and checks its levels once. Each module placement constructs a
   * separately identified building in a world-upright frame. Room anchors are
   * named `<level>/<room>` and openings `<level>/<opening>`, with their +Z
   * pointing from the first room toward the second or outdoors.
   *
   * @param props Floor plans or an exterior shell.
   * @returns A reusable environment module.
   * @throws Error for malformed plans, unresolved openings or non-upright
   *   placements.
   */
  export function building(props: IBuildingProps): IAutoMovieEnvironmentItem["use"] {
    return createBuilding(props);
  }

  /**
   * Define a lift whose cab, door panels and stopped landings can be staged
   * together by `AutoMovieArchetypeEnvironment.create`. Local +Y is up and +Z
   * points out of the cab. The module exports `<stop>` at the sill,
   * `<stop>/approach` at the landing's outer edge and `<stop>/call` on the
   * fixed button. The cab and landing are ordinary props with `floor` and
   * aperture-width `sill` affordances. Their existing motion-transfer inputs
   * come from `transfer` for a checked open interval.
   *
   * Each stop's landing door opening states its two leaves' travel as an
   * `operation`: prismatic panels `leftDoor` and `rightDoor`, each sliding out
   * toward its own side by half the clear width, with states `closed` and
   * `open`, standing `open` only at the first key's stop when its doors are
   * open. The swept volume and the environment's `clearance` findings read it,
   * while the lift's clip drives the leaves on screen.
   *
   * @param input Lift geometry, named stops and timeline in shot-local seconds.
   * @returns A reusable definition with a boarding query, or findings on
   *   the dimensions and clock. Placement checks the shaft and its stops.
   */
  export function lift(input: ILiftProps): AutoMovieArchetype.IAdmission<ILiftDefinition> {
    return createLift(input);
  }

  /**
   * Span named landing frames with a bridge, ramp or flight of stairs.
   *
   * The landing locations give the route direction and run. Adjacent flights
   * can join a shared intermediate landing, and a bridge can connect distinct
   * buildings. A constant or planar support patch per slab or step uses the
   * same upper face as its visible geometry.
   *
   * A fitted opening requires a normal approach to its clear section.
   *
   * @param props Named endpoints and the connector's physical dimensions.
   * @returns A placed environment module supplying geometry, support and route.
   * @throws Error for missing anchors, incompatible landing heights, an oblique
   *   fitted opening or invalid flight dimensions.
   */
  export function passage(props: IPassageProps): IAutoMovieEnvironmentItem["use"] {
    return createPassage(props);
  }

  /**
   * Offer a supplied model as a reusable environment module.
   *
   * @param input Model and optional locally authored anchors, support and prop
   *   facts.
   * @returns A definition that places those records in the scope and frame
   *   assigned by the composer.
   */
  export function model(
    input: IAutoMovieEnvironmentModel,
  ): IAutoMovieEnvironmentItem["use"] {
    return environmentModel(input);
  }

  /**
   * Create a world-aligned terrain module with named placement and route
   * frames.
   *
   * The module origin is its southwest plan corner. Resolve building elevations
   * independently before placing pads or paths at those building frames. The
   * returned support surfaces and world pieces use the same heights and area.
   * Material regions replace the parent patch within their footprints. A cut
   * excludes ground in both outputs, and still water uses its own nonwalkable
   * patch. An optional tree disk produces a compact instance recipe, and an
   * optional wood an explicit one whose trees each clear those features.
   *
   * @param recipe Extent, optional relief and features in module-local metres.
   * @returns A definition to place in a composed environment.
   */
  export function terrain(
    recipe: IAutoMovieTerrainRecipe,
  ): IAutoMovieEnvironmentItem["use"] {
    return terrainEnvironmentArchetype(recipe);
  }

  /** Inputs specific to the building producer. */

  /**
   * The lift definition's authorable geometry, stop clock and crossing
   * contracts.
   */

  /** Static span construction choices specific to the passage producer. */
}
