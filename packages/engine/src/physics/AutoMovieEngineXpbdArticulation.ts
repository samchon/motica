import type { IAutoMovieVector3 } from "@automovie/interface";

import { commitXpbdArticulationSupport } from "../internal/xpbd-articulation/commitXpbdArticulationSupport";
import { prepareXpbdArticulationImpulse } from "../internal/xpbd-articulation/prepareXpbdArticulationImpulse";
import { prepareXpbdSupportRoom } from "../internal/xpbd-articulation/prepareXpbdSupportRoom";
import { readXpbdSpatialImpulse } from "../internal/xpbd-articulation/readXpbdSpatialImpulse";
import { readXpbdSupportObjectiveRow } from "../internal/xpbd-articulation/readXpbdSupportObjectiveRow";
import type { AutoMovieEngineXpbdBody } from "./AutoMovieEngineXpbdBody";
import type { AutoMovieEngineXpbdJoint } from "./AutoMovieEngineXpbdJoint";
import type { AutoMovieEngineXpbdWorld } from "./AutoMovieEngineXpbdWorld";

/**
 * An articulation's impulse response by the articulated-body algorithm.
 *
 * After Featherstone 2008, chapter 7, in spatial coordinates (angular,
 * linear) about the tree's origin. The factor holds the inward sweep's matrix
 * part, `U = I^A S`, `D = Sᵀ I^A S + diag(h c)` with backward-Euler motor
 * damping, and `I^A = I - U D⁻¹ Uᵀ`. A propagation then costs one inward and
 * one outward vector sweep (Mirtich 1996, chapter 6).
 */
export namespace AutoMovieEngineXpbdArticulation {
  /** An articulation's bodies, joints and spatial origin. */
  export interface ITree {
    /** The root body's centre, metres. */
    origin: IAutoMovieVector3;

    /** Whether the root is dynamic; a kinematic root is the fixed base. */
    free: boolean;

    /** The tree's bodies, the root first. */
    states: IState[];

    /** The joints, each after its parent's, carrying the next place's body. */
    edges: IEdge[];

    /** Each body's place in `states`, by its handle. */
    places: (number | undefined)[];
  }

  /** One body of a tree. */
  export interface IState {
    /** The world's body. */
    body: AutoMovieEngineXpbdBody;

    /** Its own spatial inertia about the origin, row-major 6x6. */
    own: number[];
  }

  /** One joint of a tree. */
  export interface IEdge {
    /** The parent's index in the tree's states. */
    parent: number;

    /** The child's index in the tree's states. */
    child: number;

    /** The joint the edge is. */
    joint: AutoMovieEngineXpbdJoint;

    /** The joint's free axes, in the profile's order. */
    axes: IAxis[];
  }

  /** One free axis of an edge. */
  export interface IAxis {
    /** Spatial motion column: unit rotation about the anchor. */
    column: number[];

    /** The axis's active motor; absent when none drives it. */
    motor?: AutoMovieEngineXpbdJoint.IMotor;

    /** Present relative angular velocity about the axis, radians per second. */
    present: number;

    /** The impulse once its cap holds the motor; absent while free. */
    fixed?: number;

    /**
     * Whether the axis is held at its limit, its relative rate zero.
     *
     * A prescribed joint motion (Featherstone 2008, 7.3), unlike `fixed`,
     * which holds a motor's impulse at its cap.
     */
    locked?: boolean;
  }

  /** The matrix part of the inward sweep. */
  export interface IFactor {
    /** Each edge's factor, in the tree's edge order. */
    edges: IEdgeFactor[];

    /** The root's articulated inertia solve; absent for a kinematic root. */
    root?: Solve;
  }

  /** One edge's factor. */
  export interface IEdgeFactor {
    /** `U = I^A S` per free axis; zero for a locked one. */
    u: number[][];

    /** `I^A s` per locked axis, per unit prescribed rate; zero when free. */
    held: number[][];

    /** Rows of `D^-1 U^T` per axis. */
    gain: number[][];

    /** Applies `D^-1`. */
    solve: Solve;

    /** Each axis's implicit damping term `h c`; zero without a free motor. */
    damping: number[];

    /** Each axis's joint impulse: `h c (s - qd)`, a held motor's cap, or 0. */
    impulse: number[];
  }

  /** A linear solve with one factored matrix. */
  export type Solve = (right: readonly number[]) => number[];

  /** An external spatial impulse on one body of a tree. */
  export interface IExternal {
    /** The body's index in the tree's states. */
    state: number;

    /** Spatial impulse about the origin (moment, force). */
    impulse: number[];
  }

  /** A joint impulse on one free axis, between the edge's parent and child. */
  export interface IJointImpulse {
    /** The edge's index in the tree's edges. */
    edge: number;

    /** The axis's index in the edge's axes. */
    axis: number;

    /** The impulse, newton metre seconds. */
    impulse: number;
  }

  /** The velocity changes of one propagation. */
  export interface IResponse {
    /** Each body's spatial velocity change. */
    change: number[][];

    /** Each edge's axes' relative angular velocity changes. */
    rates: number[][];
  }

  /** Every jointed body's node and the joints outside the articulated forest. */
  export interface IForest {
    /** Every jointed body's node. */
    nodes: readonly INode[];
    /** Root nodes in body discovery order. */
    roots: readonly INode[];

    /** The root of each jointed body, by its handle. */
    rootsByHandle: readonly (INode | undefined)[];
    /** The joints outside the forest, in creation order. */
    loops: readonly AutoMovieEngineXpbdJoint[];
  }

  /** One body's position in the articulated forest. */
  export interface INode {
    /** The world's body. */
    body: AutoMovieEngineXpbdBody;
    /** The joint to its parent; absent at a root. */
    edge?: AutoMovieEngineXpbdJoint;
    /** Its parent node; absent at a root. */
    parent?: INode;
    /** Its child nodes, in joint creation order. */
    children: INode[];
    /** The prepared tree at live poses, present on roots. */
    readTree?: () => ITree;
  }

  /** Inputs for the support impulse room left by contact passes. */
  export interface IRoomInput {
    /** The support force bound, newtons. */
    force: number;
    /** The impulse already given by contact passes, newton seconds. */
    given: number;
  }

  /** An actuated axis between a pressed support and the root, an unknown. */
  export interface IActuator {
    /** The edge's index in the tree's edges. */
    edge: number;

    /** The axis's index in the edge's axes. */
    axis: number;

    /** The motor's positive cap over the substep, newton metre seconds. */
    cap: number;

    /** The motor's negative cap over the substep, newton metre seconds. */
    reverse: number;
  }

  /** A support solve's combined response and impulses to record. */
  export interface IHeld {
    /** The motors' response with the supports' impulses added. */
    response: AutoMovieEngineXpbdArticulation.IResponse;

    /** The supports' impulses to record on their contacts. */
    records: IRecord[];
  }

  /** One support impulse to record. */
  export interface IRecord {
    /** The contact recorded on. */
    contact: AutoMovieEngineXpbdWorld.IContact;

    /** Whether it is a normal row's, else a patch's tangential magnitude. */
    normal: boolean;

    /** The impulse, newton seconds. */
    impulse: number;
  }

  /** A contact row: a unit force along a direction at a tree body's point. */
  export interface IRow {
    /** The body's index in the tree's states. */
    state: number;

    /** The point relative to the tree's origin, metres. */
    point: IAutoMovieVector3;

    /** Unit world direction of the force on the tree body. */
    direction: IAutoMovieVector3;

    /** A normal row's least impulse, newton seconds; absent otherwise. */
    lower?: number;

    /** Whether the row is a torsional unit moment about the direction. */
    moment?: boolean;

    /** The present velocity along the direction relative to the other side. */
    velocity: number;

    /** The contact recorded on: a normal row's own, else its patch's first. */
    contact: AutoMovieEngineXpbdWorld.IContact;
  }

  /** One taking-part patch's rows and friction. */
  export interface IPatch {
    /** The patch's Coulomb coefficient. */
    friction: number;

    /**
     * The contact passes' normal impulse this substep, newton seconds.
     *
     * `Σ (λ_n / h + velocity impulse)`, the part of the friction bound the
     * rows do not add.
     */
    normal: number;

    /** The contact passes' friction on the tangent rows, newton seconds. */
    prior: ISlip;

    /** Its normal rows' indices. */
    normals: number[];

    /** Its two tangential rows' indices. */
    tangents: number[];

    /** Its torsional row's index, when the set carries one. */
    torsion?: number;
  }

  /** The rows and patches of one tree. */
  export interface ISet {
    /** Every row. */
    rows: IRow[];

    /** Every patch. */
    patches: IPatch[];
  }

  /** A sliding direction or friction impulse on a patch's tangent rows. */
  export interface ISlip {
    /** Along the first tangential row. */
    first: number;

    /** Along the second tangential row. */
    second: number;
  }

  /**
   * Read a point impulse's spatial impulse about the origin, `(r × f, f)`.
   *
   * @param point The point relative to the origin, metres.
   * @param force The linear impulse, newton seconds.
   * @returns Six numbers (moment, force).
   */
  export function spatialImpulse(
    point: IAutoMovieVector3,
    force: IAutoMovieVector3,
  ): number[] {
    return readXpbdSpatialImpulse(point, force);
  }

  /**
   * Prepare the normal impulse a bounded support group may still add.
   *
   * The force bound over the substep less the contact passes' impulse, never
   * negative (Herzog et al. 2016, 5.3). Contact is unilateral, so what the
   * floor gave cannot be taken back through the other supports.
   *
   * @param h The substep, seconds.
   * @returns A reader of the force bound and prior impulse that returns the
   *   impulse left, newton seconds.
   */
  export function prepareRoom(
    h: number,
  ): (input: AutoMovieEngineXpbdArticulation.IRoomInput) => number {
    return prepareXpbdSupportRoom(h);
  }

  /**
   * Read a support row's unit impulse in IHMC's whole-body objective.
   *
   * Its force; its yaw moment about the centre of mass when commanded
   * (`LinearMomentumRateControlModule` l.421); and, when its body's contacts
   * count, its moments about the desired centre of pressure,
   * `x_cop J_fz + J_ty` and `y_cop J_fz - J_tx`
   * (`CoPObjectiveCalculator.computeTask` l.24-46). A torsional row's unit
   * impulse is a moment.
   *
   * @param row The support row.
   * @param point Its point, world metres.
   * @param body The tree body it acts on.
   * @param objective The objective.
   * @returns Its column, the force, the yaw moment if any, then the centre of
   *   pressure's two moments if any.
   */
  export function objectiveRow(
    row: Pick<IRow, "direction" | "moment">,
    point: IAutoMovieVector3,
    body: AutoMovieEngineXpbdBody,
    objective: AutoMovieEngineXpbdWorld.IObjective,
  ): number[] {
    return readXpbdSupportObjectiveRow(row, point, body, objective);
  }

  /**
   * Record the supports' impulses on their contacts' receipts.
   *
   * A normal row's joins its point's velocity impulse, a patch's tangential
   * one its dynamic friction impulse.
   *
   * @param held The solve to record.
   */
  export function commit(held: AutoMovieEngineXpbdArticulation.IHeld): void {
    commitXpbdArticulationSupport(held);
  }

  /**
   * Prepare a point impulse applied through a body's whole articulation.
   *
   * The impulse form of the articulated-body algorithm (Featherstone 2008,
   * 7.5; Mirtich 1996, chapter 4) keeps anchors together and moves joints
   * only along free axes, so a blow on the chest moves the attached body at
   * once. An unjointed body is its own tree.
   *
   * @param forestAt The world's current forest.
   * @returns A reader of the struck body, world point and world linear impulse.
   */
  export function prepareImpulse(
    forestAt: () => IForest,
  ): ReturnType<typeof prepareXpbdArticulationImpulse> {
    return prepareXpbdArticulationImpulse(forestAt);
  }
}
