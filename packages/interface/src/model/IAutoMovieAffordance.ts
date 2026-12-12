import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieAffordanceKind } from "./AutoMovieAffordanceKind";
import type { AutoMovieGripKind } from "./AutoMovieGripKind";
import type { IAutoMovieAffordanceCoupling } from "./IAutoMovieAffordanceCoupling";

/**
 * A semantic contact point an object declares in its model-local frame, where
 * another body may rest, grab, plug or hang, independent of any bone.
 *
 * Bone attachments couple to a posed skeleton; an affordance marks a
 * model-local contact for prop anchoring and support. Human action laws read
 * the optional dimensions named below, and each field names the kinds that read
 * it. Engine admission checks dimension positivity and resolves references.
 */
export interface IAutoMovieAffordance<Id extends string = string> {
  /** Stable id, unique within the model; action targets cite it by this. */
  id: Id;

  /** What the point is for. Drives which fields apply (see `extent`). */
  kind: AutoMovieAffordanceKind;

  /**
   * The contact frame in model-local space: `translation` is the contact point,
   * `rotation` orients it with `+Y` out of a stack-top face or socket mouth.
   * Seating aligns two frames coincident.
   *
   * A `surface` showing a picture, sign or label lies on the outer surface; a
   * reader on its `+Y` side sees local `+X` to the right and local `-Z` toward
   * the top.
   */
  frame: IAutoMovieTransform;

  /**
   * Stack-top support points in the affordance-local XZ plane: at least three
   * noncollinear finite points; `y` is ignored. `propSupportFace` takes their
   * convex hull. Other kinds require `null`. No toppling judgment is wired.
   */
  extent: IAutoMovieVector3[] | null;

  /**
   * How a hand holds a `handle`, `bar`, `slider`, `knob`, `wheel` or `rein`;
   * the power grip when absent. Other kinds ignore it.
   */
  grip?: AutoMovieGripKind;

  /**
   * The object's width across the grip, in metres, positive: the diameter a
   * power or hook grip wraps, or the thickness a precision or lateral grip
   * pinches. The hand pre-shapes to it plus a safety margin during the reach
   * (Jeannerod 1984). Absent, a grasping law reads the object's collider.
   *
   * @exclusiveMinimum 0
   */
  aperture?: number;

  /**
   * Positive depth in metres. For a `seat`, runs from the front edge back along
   * `-Z`; for a `surface`, `pedal` or `stirrup`, the extent along `+Z` centred
   * on the frame; for a `socket`, inward against `+Y`. Other kinds ignore it.
   *
   * @exclusiveMinimum 0
   */
  depth?: number;

  /**
   * Id of the model part carrying this material site; its frame and dimensions
   * locate the site on that part throughout its motion. Absent for contacts
   * without a declared material owner.
   */
  materialPart?: string;

  /**
   * A `seat`'s backrest height above the sitting surface, in metres, positive;
   * absent for a backless seat.
   *
   * @exclusiveMinimum 0
   */
  back?: number;

  /**
   * Whether the seat serves fixed task geometry, such as a thwart whose height
   * the oarlocks set. The sitting law then uses the actor's joint reach rather
   * than an ergonomic height range.
   */
  workingSeat?: boolean;

  /**
   * Whether a `seat` is sat astride, a leg on either side, as a saddle. Absent
   * or `false`, both legs go ahead of the seat. The sitting law reads it to
   * choose how the body mounts and where the legs hang.
   */
  astride?: boolean;

  /**
   * The seat's side the sitter mounts from, its own left or right; absent or
   * `either` serves both sides. A horse is mounted from its left by convention.
   */
  mount?: "left" | "right" | "either";

  /**
   * The affordance each foot of a `seat`'s sitter rests on, keyed by side; each
   * id names an affordance of the same object. A side with no entry rests on
   * nothing of the object; an id the object lacks is refused.
   */
  footrests?: Partial<Record<"left" | "right", string>>;

  /**
   * The affordance each hand of a `seat`'s sitter holds while mounting and
   * sitting, keyed by side; each id names an affordance of the same object. A
   * side with no entry holds nothing; an unknown id is refused.
   */
  handholds?: Partial<Record<"left" | "right", string>>;

  /**
   * Positive length in metres. For a `handle`'s grip, a `bar`, a `ledge` or a
   * `rein`'s held run, along `+X` centred on the frame; for a `stirrup`, the
   * strap length along `+Y`. Other kinds ignore it.
   *
   * @exclusiveMinimum 0
   */
  length?: number;

  /**
   * Positive extent in metres along `+X`, centred on the frame, for a `seat`,
   * `surface`, `pedal` plate, `stirrup` tread or `aperture` opening. Other
   * kinds ignore it.
   *
   * @exclusiveMinimum 0
   */
  width?: number;

  /**
   * Drawable outline of a graphic-bearing `surface` in its frame's XZ plane, in
   * metres; `y` ignored. A simple polygon of at least three points within the
   * `width` by `depth` rectangle; surface graphics are clipped to it. Absent,
   * the outline is the whole rectangle. Other kinds leave it absent.
   */
  outline?: IAutoMovieVector3[];

  /**
   * `aperture` clear height along `+Y` from the frame, in metres, positive;
   * other kinds ignore it.
   *
   * @exclusiveMinimum 0
   */
  height?: number;

  /**
   * Positive radius in metres; other kinds ignore it. For a `crank`, the arm
   * length from axle to site along `+X`; for a `wheel`, the rim radius in the
   * XZ plane; for a `bar`, the cross-section radius about `+X` (absent:
   * hand-sized); for a tool `socket`, the contact radius (absent: a point).
   *
   * @exclusiveMinimum 0
   */
  radius?: number;

  /**
   * Most weight a `bar`, `ledge`, `seat` or `surface` bears at its frame before
   * failing, in newtons, positive; absent, the contact bears any load. A
   * support law refuses a stance that exceeds it.
   */
  load?: number;

  /**
   * Positive largest movement of an articulated part. Degrees for a `hinge`
   * opening, a `knob` turn, a `wheel` turn to either side and a `crank` turn
   * (unlimited when absent). Metres for a `slider` travel along `+X` and a
   * `button`, `pedal` or `trigger` press or pull along `-Y`. Absent on any
   * articulation but a `crank`, the articulation stays at rest. Other kinds
   * ignore it.
   *
   * @exclusiveMinimum 0
   */
  travel?: number;

  /**
   * Positive largest movement of a `hinge`, `knob` or `slider` the other way
   * from rest, reached by a negative travel: degrees for a turn, such as a
   * double-acting door's swing, metres for a slider's run along `-X`. Absent,
   * travel runs from 0 to `travel`. Other kinds ignore it.
   *
   * @exclusiveMinimum 0
   */
  reverse?: number;

  /**
   * Ids of the model's parts that move rigidly with this articulation's travel,
   * such as a door leaf on its hinge. Applies to `hinge`, `slider`, `knob`,
   * `button`, `trigger`, `crank`, `wheel` and `pedal`. Each id belongs to at
   * most one affordance. Absent or empty, the articulation moves no geometry.
   */
  parts?: string[];

  /**
   * What the frame's `+Y` is on a working affordance. `along` is the direction
   * the object runs toward this point out of its end, such as a muzzle's bore
   * or a torch's beam; `normal` is the outward normal of a working face, such
   * as a bat's strike face or a shield's face. Every working affordance
   * declares it; other contacts leave it absent.
   */
  direction?: "along" | "normal";

  /**
   * How a `handle`'s, `bar`'s or `rein`'s grip repeats as the hand turns about
   * `+X`: `round` at any turn (bottle, rung, rope); `half` after half a turn,
   * with two equal faces (flat handle); `none` at one turn only (pistol grip,
   * mug handle). Every `handle`, `bar` and `rein` declares it; other kinds
   * leave it absent.
   */
  symmetry?: "round" | "half" | "none";

  /**
   * Id of the articulation affordance of this model that carries this
   * affordance; its frame moves rigidly with that travel, as a door's handle
   * rides its hinge. Its `parts` move with both when it is an articulation. The
   * `rides` chain must not cycle. Absent, the affordance is fixed in the model.
   */
  rides?: string;

  /**
   * Another articulation of the same model whose travel sets this one's, such
   * as a car's road wheels steering with its steering wheel. This travel is
   * `ratio` times the leader's, or the piecewise-linear `table` function of it.
   * A state names the leader, or a follower whose coupling permits `reversible`
   * driving. Absent, the articulation is set on its own.
   */
  follows?: IAutoMovieAffordanceCoupling;
}
