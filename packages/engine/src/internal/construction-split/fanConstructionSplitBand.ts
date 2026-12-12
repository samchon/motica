import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieBlendCrossJet,
  IAutoMovieConstructionSplitBand,
  IAutoMovieConstructionSplitBandStretchSeam,
  IAutoMovieConstructionSplitBandTrace,
  IAutoMovieConstructionSplitSeam,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { solidRibbonFromJet } from "../solid-join/solidRibbonOf";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { stripConstructionSplitBand } from "./stripConstructionSplitBand";

export function fanConstructionSplitBand(
  input: IAutoMovieConstructionSplitBand.IFanInput,
  count: number,
  trace?: IAutoMovieConstructionSplitBandTrace.Sink,
): IAutoMovieResult<IAutoMovieConstructionSplitBand.IFan, IAutoMovieGeometryError, null> {
  const stretches: IAutoMovieConstructionSplitBand.IStretch[] =
    input.stretches;
  if (stretches[0]?.kind !== "arc")
    return refuseGeometry("construction", "the loop does not start on an arc");
  if (
    stretches.reduce(
      (sum: number, s: IAutoMovieConstructionSplitBand.IStretch): number =>
        sum + s.columns,
      0,
    ) !== count
  )
    return refuseGeometry("construction", "the stretches' columns do not add up to the band's");
  const n: number = count;
  const step: number = (2 * Math.PI) / n;

  // Each column: its stretch and its index in it; a stretch's first column is a fork.
  const owner: number[] = [];
  const within: number[] = [];
  stretches.forEach(
    (s: IAutoMovieConstructionSplitBand.IStretch, i: number): void => {
      for (let j: number = 0; j < s.columns; ++j) {
        owner.push(i);
        within.push(j);
      }
    },
  );
  /** Read the stretch before stretch `i`, cyclically. */
  function previous(i: number): IAutoMovieConstructionSplitBand.IStretch {
    return stretches[(i - 1 + stretches.length) % stretches.length]!;
  }

  // A seam's first column is the fork ending the arc before it: read as that arc's last phase.
  const phases: (number | null)[] = owner.map(
    (i: number, k: number): number | null => {
      const s: IAutoMovieConstructionSplitBand.IStretch = stretches[i]!;
      if (s.kind === "arc")
        return s.from + ((s.to - s.from) * within[k]!) / s.columns;
      const before: IAutoMovieConstructionSplitBand.IStretch = previous(i);
      return within[k] === 0 && before.kind === "arc" ? before.to : null;
    },
  );
  // A seam column reads no host jet unless it ends the arc before it.
  const jets: (IAutoMovieSolidSurface.IJet | null)[] = [];
  for (const phase of phases) {
    if (phase === null) {
      jets.push(null);
      continue;
    }
    const sampled = input.host.surface.jet(input.host.station, phase);
    if (!sampled.success) return sampled;
    jets.push(sampled.value);
  }
  /** Read a seam column's share along its seam, in seam direction. */
  function share(
    s: IAutoMovieConstructionSplitBandStretchSeam,
    j: number,
  ): number {
    return s.forward ? j / s.columns : 1 - j / s.columns;
  }
  const loop: AutoMovieVector3Tuple[] = owner.map(
    (i: number, k: number): AutoMovieVector3Tuple => {
      const jet: IAutoMovieSolidSurface.IJet | null = jets[k]!;
      if (jet !== null) return [jet.p[0]!, jet.p[1]!, jet.p[2]!];
      // Only a seam's inner column lacks a host jet; an arc column reads one.
      const s: IAutoMovieConstructionSplitBand.IStretch = stretches[i]!;
      if (s.kind !== "seam")
        throw new Error("A fan arc column always reads its host jet");
      return s.curve.at(share(s, within[k]!)).point;
    },
  );
  const centroid: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
    loop.reduce(
      (
        sum: AutoMovieVector3Tuple,
        p: AutoMovieVector3Tuple,
      ): AutoMovieVector3Tuple => AutoMovieEngineSolidVector.add(sum, p),
      [0, 0, 0],
    ),
    1 / n,
  );

  // Each seam's ruling: its plane's normal toward this band's loop.
  const ruling: (AutoMovieVector3Tuple | null)[] = stretches.map(
    (
      s: IAutoMovieConstructionSplitBand.IStretch,
    ): AutoMovieVector3Tuple | null => {
      if (s.kind !== "seam") return null;
      const middle: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
        AutoMovieEngineSolidVector.add(s.curve.ends[0], s.curve.ends[1]),
        0.5,
      );
      const toward: number = AutoMovieEngineSolidVector.dot(s.curve.normal, AutoMovieEngineSolidVector.sub(centroid, middle));
      return toward === 0 ? null : AutoMovieEngineSolidVector.scale(s.curve.normal, Math.sign(toward));
    },
  );
  if (
    stretches.some(
      (s: IAutoMovieConstructionSplitBand.IStretch, i: number): boolean =>
        s.kind === "seam" && ruling[i] === null,
    )
  )
    return refuseGeometry("construction", "a seam plane holds the direction toward the band's loop");
  /** Fade a fork's turn by clock distance: 1 at the fork, 0 by `corner`. */
  function turn(d: number): number {
    if (d >= input.corner) return 0;
    const x: number = d / input.corner;
    return 1 - x * x * x * (10 - 15 * x + 6 * x * x);
  }
  // The ribbons' reach toward each fork (`IAutoMovieConstructionSplit.IProfile.reach`): first derivative by the share, second by its
  // square, so each column only slows across its start and its curvature there, and the band's G2 to the host, are kept.
  const reach: number = input.reach ?? 1;
  /** Read column `k`'s near cross jet, slowed by `reach` at the forks. */
  function near(
    k: number,
    L: number,
  ): IAutoMovieResult<IAutoMovieBlendCrossJet, IAutoMovieGeometryError, null> {
    const made: IAutoMovieResult<IAutoMovieBlendCrossJet, IAutoMovieGeometryError, null> = turned(k, L);
    if (!made.success || reach === 1) return made;
    const lambda: number =
      reach +
      (1 - reach) *
        (1 -
          turn(
            Math.min(within[k]!, stretches[owner[k]!]!.columns - within[k]!) *
              step,
          ));
    return {
      success: true,
      value: {
        point: made.value.point,
        first: AutoMovieEngineSolidVector.scale(made.value.first, lambda),
        second: AutoMovieEngineSolidVector.scale(
          made.value.second,
          lambda * lambda,
        ),
      },
    };
  }
  /** Read column `k`'s cross jet turned toward its neighbouring forks. */
  function turned(
    k: number,
    L: number,
  ): IAutoMovieResult<IAutoMovieBlendCrossJet, IAutoMovieGeometryError, null> {
    const i: number = owner[k]!;
    const s: IAutoMovieConstructionSplitBand.IStretch = stretches[i]!;
    const fromStart: number = within[k]! * step;
    const toEnd: number = (s.columns - within[k]!) * step;
    const jet: IAutoMovieSolidSurface.IJet | null = jets[k]!;
    if (jet === null && s.kind === "seam") {
      const reading: IAutoMovieConstructionSplitSeam.IPoint = s.curve.at(
        share(s, within[k]!),
      );
      const angle: number = (Math.PI / 4) * turn(Math.min(fromStart, toEnd));
      const along: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
        reading.tangent,
        s.forward ? 1 : -1,
      );
      const away: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
        along,
        fromStart <= toEnd ? 1 : -1,
      );
      return {
        success: true,
        value: {
          point: loop[k]!,
          first: AutoMovieEngineSolidVector.scale(
            AutoMovieEngineSolidVector.add(
              AutoMovieEngineSolidVector.scale(ruling[i]!, Math.cos(angle)),
              AutoMovieEngineSolidVector.scale(away, Math.sin(angle)),
            ),
            L,
          ),
          second: [0, 0, 0],
        },
      };
    }
    if (jet === null)
      return refuseGeometry("construction", `column ${k}: neither on an arc nor on a seam`);
    // The chart direction the band leaves along: the station line, or with `square` the line whose image is square to the end ring,
    // `(into, -into (S_u . S_v) / (S_v . S_v))`, so the host's 2-jet along it keeps the band G2 to the host.
    const across: number =
      input.square === true && AutoMovieEngineSolidVector.dot(jet.v, jet.v) > 0
        ? (-input.host.into * AutoMovieEngineSolidVector.dot(jet.u, jet.v)) / AutoMovieEngineSolidVector.dot(jet.v, jet.v)
        : 0;
    const hostSpeed: number = AutoMovieEngineSolidVector.norm(
      AutoMovieEngineSolidVector.add(
        AutoMovieEngineSolidVector.scale(jet.u, input.host.into),
        AutoMovieEngineSolidVector.scale(jet.v, across),
      ),
    );
    if (hostSpeed <= 0)
      return refuseGeometry("construction", `column ${k}: the host's station speed vanishes at its end`);
    const own: IAutoMovieBlendCrossJet = solidRibbonFromJet(
      jet,
      input.host.into,
      across,
      L / hostSpeed,
    );
    // On an arc the nearer fork is its first column or the next seam's; a seam's first column is that seam's own fork.
    const onArc: boolean = s.kind === "arc";
    const d: number = onArc ? Math.min(fromStart, toEnd) : 0;
    const seamIndex: number = onArc
      ? fromStart <= toEnd
        ? (i - 1 + stretches.length) % stretches.length
        : (i + 1) % stretches.length
      : i;
    const w: number = turn(d);
    const lateral: AutoMovieVector3Tuple | null = ruling[seamIndex] ?? null;
    if (w === 0 || lateral === null) return { success: true, value: own };
    const ahead: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      own.first,
    );
    const normal: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.cross(jet.u, jet.v),
    );
    if (ahead === null || normal === null)
      return refuseGeometry("construction", `column ${k}: the host's tangent plane is degenerate`);
    const side: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.sub(
        AutoMovieEngineSolidVector.sub(
          lateral,
          AutoMovieEngineSolidVector.scale(
            normal,
            AutoMovieEngineSolidVector.dot(lateral, normal),
          ),
        ),
        AutoMovieEngineSolidVector.scale(
          ahead,
          AutoMovieEngineSolidVector.dot(lateral, ahead),
        ),
      ),
    );
    if (side === null)
      return refuseGeometry("construction", `column ${k}: the seam's ruling has no direction in the host's tangent plane square to its ribbon`);
    const angle: number = (Math.PI / 4) * w;
    return {
      success: true,
      value: {
        point: own.point,
        first: AutoMovieEngineSolidVector.scale(
          AutoMovieEngineSolidVector.add(
            AutoMovieEngineSolidVector.scale(ahead, Math.cos(angle)),
            AutoMovieEngineSolidVector.scale(side, Math.sin(angle)),
          ),
          L,
        ),
        second: AutoMovieEngineSolidVector.scale(own.second, 1 - w),
      },
    };
  }
  const first: IAutoMovieSolidSurface.IJet = jets[0]!;
  const outward: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.scale(
      AutoMovieEngineSolidVector.cross(first.u, first.v),
      input.host.surface.orientation,
    ),
  );
  if (outward === null)
    return refuseGeometry("construction", "the host's tangent plane at the loop's start is degenerate");
  const made: IAutoMovieResult<IAutoMovieConstructionSplitBand.IStrip, IAutoMovieGeometryError, null> =
    stripConstructionSplitBand(
      input.name,
      loop,
      near,
      outward,
      input.child,
      input.crease,
      input.correspondence ?? "angle",
      "common",
      [],
      trace,
    );
  return !made.success
    ? made
    : { success: true, value: { ...made.value, phases } };
}
