import type {
  IAutoMovieConstraintError,
  IAutoMovieFramingGoal,
  IAutoMovieResolveFraming,
  IAutoMovieResolveMutualGoal,
  IAutoMovieResolveRelationalGoal,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareFitPhysicalWholeBodyTarget } from "../internal/physical-contact-tracking/prepareFitPhysicalWholeBodyTarget";
import { AutoMovieEngineMath } from "../math/AutoMovieEngineMath";
import { AutoMovieEngineQuaternion } from "../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../math/AutoMovieEngineVector3";

type MutualGoalReader = (
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
) => IAutoMovieResult<IAutoMovieResolveMutualGoal.IGoal, IAutoMovieConstraintError, null>;

/** Public operations for Auto Movie Engine Composition Pose. */
export namespace AutoMovieEngineCompositionPose {
  /**
   * Prepare the point where two people's hands meet when both reach for it: a
   * handshake's clasp, a handover's exchange, a high five.
   *
   * Neither person's goal is the other's hand, which moves; both aim at one
   * shared point both can reach comfortably, the way joint-action studies find
   * people converge on it. Each person has a comfortable reach, the
   * shoulder-to-hand distance of the family's working elbow flexion, and the
   * point is where both arms are at it at once: in the vertical plane through
   * the two acting shoulders, the lower of the two points that lie one
   * comfortable reach from each shoulder, so the hands meet below the line
   * between the shoulders. For two equal people that is the midpoint between
   * them, where human-human handovers take place (Hansen et al. 2017,
   * Human-human handover tasks and how distance and object mass matter,
   * Perceptual and Motor Skills 124(1), reviewed by Kopnarski et al. 2023,
   * Front. Psychol. 14:1147296), `sqrt(reach^2 - h^2)` below the shoulders at
   * the horizontal half gap `h`. Between people of unequal stature the same
   * rule moves the point up and toward the taller one, who reaches down more
   * steeply and less far forward while the shorter one reaches forward: the
   * exchange height rises with stature (Sutiphotinun et al. 2020, reviewed by
   * Kopnarski 2023). The rule for unequal partners is provisional, as no study
   * of the clasp point of partners of unequal stature or arm length was
   * located; it replaces a horizontal division with a mean height that left the
   * taller partner's arm straight at the end of its reach.
   *
   * Shoulders farther apart than the two comfortable reaches leave no such
   * point, so both arms extend by one common factor of their comfortable
   * reaches and the hands meet on the line between the shoulders; shoulders
   * nearer than the difference of the reaches shorten both the same way. An
   * action that has its own preferred contact height (`height`, as an object is
   * handed over at chest height) passes it: the point then lies at that height
   * where both arms are the same fraction of their comfortable reaches (by a
   * bracketed crossing along the horizontal line between the shoulders, on
   * which one distance grows as the other shrinks), and the height is moved to
   * the nearest one inside the band both straight arms reach there.
   *
   * A meeting is refused, not stretched, when it lies beyond a straight arm:
   * the error gives both limits and the widest horizontal shoulder gap the pair
   * can close, so the author moves the people instead of receiving an arm torn
   * off its shoulder.
   *
   * @param input Both sides' reaches and the preferred height.
   * @returns The admitted shoulder reader or the reach finding. The
   *   reader returns the shared point and both distances or refuses the gap.
   */
  export function prepareMutualGoal(
    input: IMutualFixed,
  ): IAutoMovieResult<MutualGoalReader, IAutoMovieConstraintError, null> {
    const a: IMutualFixed["a"] = input.a;
    const b: IMutualFixed["b"] = input.b;
    for (const [name, side] of [["a", a], ["b", b]] as const)
      if (side.reach <= 0 || side.limit < side.reach)
        return fail({
          kind: "range",
          path: `$input.${name}.reach`,
          value: side,
          expected: "0 < reach <= limit, in metres",
          reason: `A mutual goal needs 0 < reach <= limit, but had reach ${side.reach} and limit ${side.limit}`,
          fix: "give the side a positive comfortable reach within its straight arm's reach",
        });
    const reaches: number = a.reach + b.reach;
    const apartness: number = Math.abs(a.reach - b.reach);
    const most: number = Math.min(a.limit / a.reach, b.limit / b.reach);
    const equalFraction: IEqualFraction = prepareEqualFraction(
      a.reach,
      b.reach,
    );
    const read: MutualGoalReader = (
      from: IAutoMovieVector3,
      to: IAutoMovieVector3,
    ) => {
      const span: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(to, from);
      const apart: number = AutoMovieEngineVector3.length(span);
      if (apart <= 1e-9)
        return fail({
          kind: "range", path: "$input.shoulders", value: { from, to, apart },
          expected: "two shoulder positions at different places",
          reason: "A mutual goal needs two shoulders at different places",
          fix: "place both shoulders at finite, distinct positions",
        });
      const gap: number = Math.hypot(span.x, span.z);
      function refuse(closable: number): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
        return fail({
          kind: "range",
          path: "$input.shoulders.gap",
          value: { gap, vertical: span.y, limits: [a.limit, b.limit], height: input.height },
          expected: `a shoulder gap no wider than ${closable.toFixed(3)} m`,
          feasible: { kind: "range", minimum: 0, maximum: closable, unit: "m" },
          reason: `The hands cannot meet: no point lies within both arms' reach of ${a.limit.toFixed(3)} m and ${b.limit.toFixed(3)} m at a shoulder gap of ${gap.toFixed(3)} m`,
          fix: `bring the shoulders within about ${closable.toFixed(3)} m of each other`,
          location: { point: AutoMovieEngineVector3.mean([from, to]) },
        });
      }
      function done(point: IAutoMovieVector3): IAutoMovieResult.ISuccess<IAutoMovieResolveMutualGoal.IGoal, IAutoMovieConstraintError> {
        return {
          success: true,
          value: { point, distance: [
            AutoMovieEngineVector3.length(
              AutoMovieEngineVector3.subtract(point, from),
            ),
            AutoMovieEngineVector3.length(
              AutoMovieEngineVector3.subtract(point, to),
            ),
          ] },
        };
      }

      if (input.height === undefined) {
      // The common factor both comfortable reaches are scaled by: 1 while the
      // two spheres intersect, else the nearest factor at which they touch.
        const factor: number = Math.min(
          Math.max(1, apart / reaches),
          apart / apartness,
        );
        if (factor > most) {
          const widest: number = most * reaches;
          return refuse(
            Math.sqrt(Math.max(0, widest * widest - span.y * span.y)),
          );
        }
        const axis: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
          span,
          1 / apart,
        );
        const reach: number = factor * a.reach;
        const along: number =
        (reach * reach - factor * factor * b.reach * b.reach + apart * apart) /
        (2 * apart);
        const off: number = Math.sqrt(
          Math.max(0, reach * reach - along * along),
        );
      // Downward across the line between the shoulders; one shoulder straight
      // above the other leaves no such direction and no offset to place.
        const down: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
          { x: 0, y: -1, z: 0 },
          AutoMovieEngineVector3.scale(axis, -axis.y),
        );
        const length: number = AutoMovieEngineVector3.length(down);
        return done(
          AutoMovieEngineVector3.add(
            AutoMovieEngineVector3.add(
              from,
              AutoMovieEngineVector3.scale(axis, along),
            ),
            length > 1e-9
              ? AutoMovieEngineVector3.scale(down, off / length)
              : { x: 0, y: 0, z: 0 },
          ),
        );
      }

    // A preferred height: along the horizontal line between the shoulders, the
    // place where both arms are the same fraction of their comfortable reaches.
      const preferred: number = input.height;
      const below: number = preferred - from.y;
      const beneath: number = preferred - to.y;
      function meet(g: number): IResolveMutualGoalMeetResult {
        function excess(along: number): number {
          return (
          Math.hypot(along, below) * b.reach -
          Math.hypot(g - along, beneath) * a.reach
        );
        }
        const near: number = excess(0);
      // The excess rises strictly along the line, so where it changes sign its
      // crossing is the one root in (0, g) of the squared condition
      // `b.reach^2 (t^2 + ha^2) = a.reach^2 ((g - t)^2 + hb^2)`, an Apollonius
      // condition quadratic in t, read in closed form instead of by search.
        const d: number =
        near >= 0 ? 0 : excess(g) <= 0 ? g : equalFraction(g, below, beneath);
      // The heights each straight arm reaches at its horizontal distance.
        const reachA: number = Math.sqrt(
          Math.max(0, a.limit * a.limit - d * d),
        );
        const reachB: number = Math.sqrt(
          Math.max(0, b.limit * b.limit - (g - d) * (g - d)),
        );
        const beyond: boolean = d > a.limit || g - d > b.limit;
        return {
          share: g > 1e-9 ? d / g : 0,
          low: beyond ? Infinity : Math.max(from.y - reachA, to.y - reachB),
          high: beyond ? -Infinity : Math.min(from.y + reachA, to.y + reachB),
        };
      }
      const { share, low, high } = meet(gap);
      if (low > high) {
      // The widest closable gap, by bisection: the shared band only narrows as
      // the gap widens.
      // The band's width is not finite beyond a straight arm, where the
      // crossing search halves instead (`bracketedCrossing`).
        const widest: number = a.limit + b.limit;
        return refuse(
        AutoMovieEngineMath.bracketedCrossing({
          f: (mid: number): number => {
            const band: IResolveMutualGoalBand = meet(mid);
            return band.low - band.high;
          },
          past: (short: number): boolean => short > 0,
          low: 0,
          high: widest,
          tolerance: widest * 2 ** -HALVINGS,
        }).low,
      );
      }
      return done({
        x: from.x + share * span.x,
        y: Math.min(high, Math.max(low, preferred)),
        z: from.z + share * span.z,
      });
    };
    return { success: true, value: read };

    function fail(
      error: Omit<IAutoMovieConstraintError, "domain" | "severity">,
    ): IAutoMovieResult.IFailure<null, IAutoMovieConstraintError> {
      return { success: false, value: null, errors: [{ ...error, domain: "constraint", severity: "error" }] };
    }
  }

  /** What a meeting is fixed to: both sides' reaches and the preferred height. */
  export interface IMutualFixed extends Omit<
    IAutoMovieResolveMutualGoal.IInput,
    "a" | "b"
  > {
    /** One side, without its shoulder. */
    a: Omit<IAutoMovieResolveMutualGoal.ISide, "shoulder">;

    /** The other side, without its shoulder. */
    b: Omit<IAutoMovieResolveMutualGoal.ISide, "shoulder">;
  }

  /**
   * Prepare a relational goal at one time: read the target subject's region
   * from its actual pose (at the window's start for `freeze`, at the time
   * for `track`), then bend the performer's prior pose toward it by the
   * whole-body fit ({@link prepareFitPhysicalWholeBodyTarget}) from its held support,
   * inside every declared ROM, with an optional approach for the effector.
   * Outside the window the prior is returned unchanged with no residual.
   *
   * Bodies are engine-level: a physical profile, a pose at any instant (the
   * production's shape prior, such as an authored or keyed pose) and named
   * regions; no figure package is needed.
   *
   * @param input The performer, the goal and the bodies.
   * @returns A time reader when the performer is available. In its active
   *   window an unavailable target or region gives a finding and the actual
   *   prior, with no measured point or residual.
   */
  export function prepareRelationalGoal(
    input: Omit<IAutoMovieResolveRelationalGoal.IInput, "time">,
  ): IAutoMovieResult<
    (t: number) => IAutoMovieResolveRelationalGoal.Outcome,
    IAutoMovieConstraintError,
    null
  > {
    const performer: IAutoMovieResolveRelationalGoal.IBody | undefined =
      Object.hasOwn(input.bodies, input.performer) ? input.bodies[input.performer] : undefined;
    if (performer === undefined)
      return {
        success: false,
        value: null,
        errors: [compositionError({
          kind: "type",
          path: "$relationalGoal.performer",
          value: input.performer,
          location: { subject: input.performer },
          expected: "The bodies contain the performing subject.",
          reason: `Unknown relational performer "${input.performer}"`,
          fix: "Supply the performer body or select a supplied performer.",
        })],
      };
    const { subject, region: name } = input.goal.target;
    const target = Object.hasOwn(input.bodies, subject) ? input.bodies[subject] : undefined;
    const { start, end } = input.goal.window;
    const region: IAutoMovieResolveRelationalGoal.IRegion | undefined =
      target !== undefined && Object.hasOwn(target.regions, name)
        ? target.regions[name]
        : undefined;
    const iterations: number = input.iterations ?? 32;
    const tolerance: number = input.tolerance ?? 1e-4;
    const weight: number = input.approachWeight ?? 0.05;
    const approach =
      input.goal.approach && input.goal.surface.localDirection
        ? {
            localDirection: input.goal.surface.localDirection,
            direction: input.goal.approach,
            weight,
          }
        : undefined;
    let frozenPoint: IAutoMovieVector3 | undefined;
    let preparedSupport: Pick<IAutoMovieResolveRelationalGoal.ISupport, "bone" | "minimum" | "maximum"> | undefined;
    let preparedFit: ReturnType<typeof prepareFitPhysicalWholeBodyTarget> | undefined;
    const value = (t: number): IAutoMovieResolveRelationalGoal.Outcome => {
      const prior: Record<string, IAutoMovieRigidTransform> = performer.pose(t);
      if (t < start || t >= end)
        return {
          success: true,
          value: {
            targets: prior,
            point: null,
            active: false,
            residual: 0,
            position: 0,
            approach: 0,
          },
        };
      if (target === undefined || region === undefined)
        return {
          success: false,
          value: { targets: prior, point: null, active: true },
          errors: [compositionError(
            target === undefined
              ? {
                  kind: "type",
                  path: "$relationalGoal.goal.target.subject",
                  value: subject,
                  location: { subject, filmTime: t },
                  expected: "The bodies contain the relational target subject.",
                  reason: `Unknown relational target "${subject}"`,
                  fix: "Supply the target body or select an available one.",
                }
              : {
                  kind: "type",
                  path: "$relationalGoal.goal.target.region",
                  value: name,
                  location: { subject, filmTime: t },
                  expected: "The target body defines the selected region.",
                  reason: `Unknown region ${subject}.${name}`,
                  fix: "Use a region declared on the target body.",
                },
          )],
        };
      const point: IAutoMovieVector3 = input.goal.lock === "freeze"
        ? (frozenPoint ??= readRegion(target, region, start))
        : readRegion(target, region, t);
      const support: IAutoMovieResolveRelationalGoal.ISupport =
        performer.support(t);
      const held: IAutoMovieRigidTransform = prior[support.bone]!;
      if (
        preparedFit === undefined ||
        preparedSupport === undefined ||
        preparedSupport.bone !== support.bone ||
        preparedSupport.minimum !== support.minimum ||
        preparedSupport.maximum !== support.maximum
      ) {
        preparedSupport = {
          bone: support.bone,
          minimum: support.minimum,
          maximum: support.maximum,
        };
        preparedFit = prepareFitPhysicalWholeBodyTarget({
          profile: performer.profile,
          bones: performer.bones,
          iterations,
          tolerance,
          support: preparedSupport,
        });
      }
      const fit = preparedFit({
        targets: prior,
        support: {
          point: AutoMovieEngineVector3.add(
            held.position,
            AutoMovieEngineQuaternion.rotateVector(held.rotation, support.localPoint),
          ),
          normal: support.normal,
        },
        goal: {
          bone: input.goal.surface.bone,
          localPoint: input.goal.surface.localPoint,
          point,
          ...(approach === undefined ? {} : { approach }),
        },
      });
      const published: IAutoMovieVector3 = { ...point };
      if (!fit.success)
        return {
          ...fit,
          value: fit.value === null
            ? { targets: prior, point: published, active: true }
            : { ...fit.value, point: published, active: true },
        };
      return { ...fit, value: { ...fit.value, point: published, active: true } };
    };
    return { success: true, value };
  }

  function readRegion(
    target: IAutoMovieResolveRelationalGoal.IBody,
    region: IAutoMovieResolveRelationalGoal.IRegion,
    time: number,
  ): IAutoMovieVector3 {
    const pose: IAutoMovieRigidTransform = target.pose(time)[region.bone]!;
    return AutoMovieEngineVector3.add(
      pose.position,
      AutoMovieEngineQuaternion.rotateVector(pose.rotation, region.localPoint),
    );
  }
  /**
   * Prepare a camera pose that meets a framing goal.
   *
   * @param goal The framing goal.
   * @returns A reader for an admitted goal. The reader reports missing
   *   subjects and retains a camera when some bounds resolve.
   */
  export function prepareResolveFraming(
    goal: IAutoMovieFramingGoal,
  ): IAutoMovieResult<
    (state: IAutoMovieResolveFraming.State) => IAutoMovieResolveFraming.IResult,
    IAutoMovieConstraintError,
    null
  > {
    const errors: IAutoMovieConstraintError[] = [];
    if (goal.subjects.length === 0)
      errors.push(compositionError({
        kind: "range",
        path: "$framing.goal.subjects",
        value: goal.subjects,
        expected: "At least one framed subject.",
        reason: "The framing goal has no subjects.",
        fix: "List a subject the camera should frame.",
      }));
    range("fill", goal.fill <= 0 || goal.fill > 1, "greater than 0 and at most 1");
    range("fieldOfView", goal.fieldOfView <= 0 || goal.fieldOfView >= Math.PI, "between 0 and π radians");
    range("elevation", Math.abs(goal.elevation) >= Math.PI / 2, "between −π/2 and π/2 radians");
    if (errors.length > 0) return { success: false, value: null, errors };

    const subjects: readonly string[] = [...goal.subjects];
    const fieldOfView: number = goal.fieldOfView;
    const fitted: number = goal.fill * Math.tan(fieldOfView / 2);
    const level: number = Math.cos(goal.elevation);
    const raised: number = Math.sin(goal.elevation);
    const east: number = Math.sin(goal.bearing);
    const north: number = Math.cos(goal.bearing);
    return {
      success: true,
      value: (state) => {
        const bounds: IAutoMovieResolveFraming.ISubjectBounds[] = [];
        const refused: IAutoMovieConstraintError[] = [];
        subjects.forEach((id, index) => {
          const sphere = Object.hasOwn(state, id) ? state[id] : undefined;
          if (sphere !== undefined) bounds.push(sphere);
          else
            refused.push(compositionError({
              kind: "type",
              path: `$framing.goal.subjects[${index}]`,
              value: id,
              location: { subject: id },
              expected: "The state contains the selected subject's bounds.",
              reason: `Unknown framed subject ${id}`,
              fix: "Supply this subject's bounds or reference a subject in the scene.",
            }));
        });
        if (bounds.length === 0) return { success: false, value: null, errors: refused };

        const target: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
        for (const sphere of bounds) {
          target.x += sphere.center.x;
          target.y += sphere.center.y;
          target.z += sphere.center.z;
        }
        target.x /= bounds.length;
        target.y /= bounds.length;
        target.z /= bounds.length;
        let radius: number = -Infinity;
        for (const sphere of bounds)
          radius = Math.max(
            radius,
            Math.hypot(
              sphere.center.x - target.x,
              sphere.center.y - target.y,
              sphere.center.z - target.z,
            ) + sphere.radius,
          );
        const distance: number = radius / fitted;
        const horizontal: number = distance * level;
        const value: IAutoMovieResolveFraming.ICamera = {
          position: {
            x: target.x + horizontal * east,
            y: target.y + distance * raised,
            z: target.z + horizontal * north,
          },
          target,
          fieldOfView,
          radius,
        };
        return refused.length === 0
          ? { success: true, value }
          : { success: false, value, errors: refused };
      },
    };

    function range(
      field: "fill" | "fieldOfView" | "elevation",
      outside: boolean,
      condition: string,
    ): void {
      if (outside)
        errors.push(compositionError({
          kind: "range",
          path: `$framing.goal.${field}`,
          value: goal[field],
          expected: condition,
          reason: `The framing goal's ${field} must be ${condition}.`,
          fix: `Set the framing goal's ${field} to a value satisfying this range.`,
        }));
    }
  }

  function compositionError(
    error: Omit<IAutoMovieConstraintError, "domain" | "severity">,
  ): IAutoMovieConstraintError {
    return { ...error, domain: "constraint", severity: "error" };
  }

  /*
   * The bisections whose final bracket width the widest-gap search closes to: a
   * bracket of metres to the last digits of a double.
   */
  const HALVINGS: number = 50;

  /*
   * Where along a line of length `g` between two shoulders, at heights `ha` and
   * `hb` below or above a preferred height, both arms are the same fraction of
   * their reaches `ra` and `rb`: the root in [0, g] of `(rb^2 - ra^2) t^2 +
   * 2 ra^2 g t + rb^2 ha^2 - ra^2 (g^2 + hb^2) = 0`, by the cancellation-free
   * form of the quadratic formula (Press et al., Numerical Recipes, 5.6). The
   * caller has seen the excess change sign on (0, g), so exactly one root lies
   * there.
   */
  function prepareEqualFraction(ra: number, rb: number): IEqualFraction {
    const A: number = rb * rb - ra * ra;
    return (g: number, ha: number, hb: number): number => {
      const B: number = 2 * ra * ra * g;
      const C: number = rb * rb * ha * ha - ra * ra * (g * g + hb * hb);
      if (A === 0) return Math.min(g, Math.max(0, -C / B));
      const q: number =
      -(B + Math.sign(B) * Math.sqrt(Math.max(0, B * B - 4 * A * C))) / 2;
      const roots: number[] = [q / A, q !== 0 ? C / q : q / A];
      let best: number = roots[0]!;
      let miss: number = Infinity;
      for (const root of roots) {
        const outside: number = Math.max(0, -root, root - g);
        if (outside < miss) {
          miss = outside;
          best = root;
        }
      }
      return Math.min(g, Math.max(0, best));
    };
  }

  /*
   * The place on a line of one length, between shoulders at two heights below or
   * above the preferred one.
   */
  type IEqualFraction = (g: number, ha: number, hb: number) => number;

  interface IResolveMutualGoalMeetResult {
    share: number;
    low: number;
    high: number;
  }

  interface IResolveMutualGoalBand {
    low: number;
    high: number;
  }
}
