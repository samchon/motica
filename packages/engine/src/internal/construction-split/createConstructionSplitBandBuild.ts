import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  AutoMovieVector3Tuple,
  IAutoMovieBlendCrossJet,
  IAutoMovieConstructionSplitBand,
  IAutoMovieConstructionSplitBandTrace,
  IAutoMovieConstructionSplitSeam,
  IAutoMovieSolidSurface,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { solidRibbonFromJet } from "../solid-join/solidRibbonOf";
import { AutoMovieEngineSolidVector } from "../../geometry/AutoMovieEngineSolidVector";
import { stripConstructionSplitBand } from "./stripConstructionSplitBand";

/** Build one band on exactly `input.count` columns. */
export function createConstructionSplitBandBuild(
  input: IAutoMovieConstructionSplitBand.IInput,
  trace?: IAutoMovieConstructionSplitBandTrace.Sink,
): IAutoMovieResult<IAutoMovieConstructionSplitBand.IBand, IAutoMovieGeometryError, null> {
  const n: number = input.count;
  const m: number = n / 2;
  const [alpha, beta]: [number, number] = input.arc;
  const hostPhases: number[] = Array.from(
    { length: m + 1 },
    (_: unknown, k: number): number => alpha + ((beta - alpha) * k) / m,
  );
  const ring: IAutoMovieSolidSurface.IJet[] = [];
  for (const phase of hostPhases) {
    const sampled = input.host.surface.jet(input.host.station, phase);
    if (!sampled.success) return sampled;
    ring.push(sampled.value);
  }
  const start: AutoMovieVector3Tuple = ring[0]!.p;
  const finish: AutoMovieVector3Tuple = ring[m]!.p;
  // A curved seam: chord column k stands at the share `(k - m) / m` of the
  // seam's length from `finish`; the seam's own share runs from its first
  // end, which is this band's `start` for the band whose arc leaves it
  // (child 0) and its `finish` for the other, so both bands read the same
  // points (band 0's column k is band 1's `3 m - k`).
  const seam: IAutoMovieConstructionSplitBand.IInput["seam"] = input.seam;
  const reversed: boolean =
    seam !== undefined &&
    AutoMovieEngineSolidVector.norm(AutoMovieEngineSolidVector.sub(seam.curve.ends[0], finish)) >
      AutoMovieEngineSolidVector.norm(AutoMovieEngineSolidVector.sub(seam.curve.ends[0], start));
  const seamAt: (IAutoMovieConstructionSplitSeam.IPoint | null)[] =
    Array.from(
      { length: n },
      (
        _: unknown,
        k: number,
      ): IAutoMovieConstructionSplitSeam.IPoint | null =>
        seam === undefined || k <= m
          ? null
          : seam.curve.at(reversed ? 1 - (k - m) / m : (k - m) / m),
    );
  const loop: AutoMovieVector3Tuple[] = Array.from(
    { length: n },
    (_: unknown, k: number): AutoMovieVector3Tuple =>
      k <= m
        ? [...ring[k]!.p]
        : (seamAt[k]?.point ??
          AutoMovieEngineSolidVector.add(finish, AutoMovieEngineSolidVector.scale(AutoMovieEngineSolidVector.sub(start, finish), (k - m) / m))),
  );
  // The start ribbon: the host's 2-jet leaving its end on the arc; on the
  // chord the declared ruling in the end section's plane, square to the
  // chord, toward this band's own arc. The two bands then leave their
  // shared chord in opposite directions with the end plane as their common
  // tangent plane, G1 across the seam (the crotch's underside a saddle
  // facing out along the end normal). A ruling along the end normal would
  // send both bands off the chord in the same direction: two sheets
  // tangent back to back, a tent along the seam.
  const along: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.sub(start, finish),
  );
  const toward: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.sub(
    ring[Math.floor(m / 2)]!.p,
    AutoMovieEngineSolidVector.scale(
      AutoMovieEngineSolidVector.add(start, finish),
      0.5,
    ),
  );
  // A curved seam's ruling: the seam plane's normal toward this band's arc.
  const lateral: AutoMovieVector3Tuple | null =
    seam !== undefined
      ? AutoMovieEngineSolidVector.dot(seam.curve.normal, toward) === 0
        ? null
        : AutoMovieEngineSolidVector.scale(
            seam.curve.normal,
            Math.sign(
              AutoMovieEngineSolidVector.dot(seam.curve.normal, toward),
            ),
          )
      : along === null
        ? null
        : AutoMovieEngineSolidVector.unit(
            AutoMovieEngineSolidVector.sub(
              AutoMovieEngineSolidVector.sub(
                toward,
                AutoMovieEngineSolidVector.scale(
                  along,
                  AutoMovieEngineSolidVector.dot(toward, along),
                ),
              ),
              AutoMovieEngineSolidVector.scale(
                input.normal,
                AutoMovieEngineSolidVector.dot(toward, input.normal),
              ),
            ),
          );
  if (lateral === null)
    return refuseGeometry("construction", seam === undefined
          ? "the chord gives no direction square to it in the end plane toward the arc"
          : "the seam plane holds the direction toward the band's arc");
  // Bound after the refusal, so the hoisted reader below sees a present
  // ruling.
  const ruling: AutoMovieVector3Tuple = lateral;
  // The ribbons' turn at the forks (`IAutoMovieConstructionSplit.IProfile`):
  // `pi / 4` at a fork, falling by the quintic smoothstep to 0 at `corner`
  // of clock from it, so the ribbon fields stay C2 along the loop.
  const step: number = (2 * Math.PI) / n;
  /** Fade a fork's share by clock distance: 1 at the fork, 0 by `corner`. */
  function share(d: number): number {
    if (seam === undefined || d >= seam.corner) return 0;
    const x: number = d / seam.corner;
    return 1 - x * x * x * (10 - 15 * x + 6 * x * x);
  }
  /** Read column `k`'s near cross jet, on the seam past column `m`. */
  function near(
    k: number,
    L: number,
  ): IAutoMovieResult<IAutoMovieBlendCrossJet, IAutoMovieGeometryError, null> {
    if (k > m) {
      const reading: IAutoMovieConstructionSplitSeam.IPoint | null =
        seamAt[k] ?? null;
      if (reading === null)
        return {
          success: true,
          value: {
            point: loop[k]!,
            first: AutoMovieEngineSolidVector.scale(ruling, L),
            second: [0, 0, 0],
          },
        };
      // On the seam: from the ruling toward the seam's direction away from
      // the nearer fork. Rising share from `finish` is the seam's tangent
      // unless the seam runs the other way.
      const fromFinish: number = (k - m) * step;
      const fromStart: number = (n - k) * step;
      const angle: number =
        (Math.PI / 4) * share(Math.min(fromFinish, fromStart));
      const away: AutoMovieVector3Tuple = AutoMovieEngineSolidVector.scale(
        reading.tangent,
        (fromFinish <= fromStart ? 1 : -1) * (reversed ? -1 : 1),
      );
      return {
        success: true,
        value: {
          point: loop[k]!,
          first: AutoMovieEngineSolidVector.scale(
            AutoMovieEngineSolidVector.add(
              AutoMovieEngineSolidVector.scale(ruling, Math.cos(angle)),
              AutoMovieEngineSolidVector.scale(away, Math.sin(angle)),
            ),
            L,
          ),
          second: [0, 0, 0],
        },
      };
    }
    const hostSpeed: number = AutoMovieEngineSolidVector.norm(ring[k]!.u);
    if (hostSpeed <= 0)
      return refuseGeometry("construction", `column ${k}: the host's station speed vanishes at its end`);
    const own: IAutoMovieBlendCrossJet = solidRibbonFromJet(
      ring[k]!,
      input.host.into,
      0,
      L / hostSpeed,
    );
    const w: number = share(Math.min(k, m - k) * step);
    if (w === 0) return { success: true, value: own };
    // On the arc: from the host's own ribbon toward the ruling, inside the
    // host's tangent plane (the ruling's part square to the host normal and
    // to the ribbon). Read the second derivative in that turned direction
    // on the same host surface.
    const ahead: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      own.first,
    );
    const normal: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.cross(ring[k]!.u, ring[k]!.v),
    );
    if (ahead === null || normal === null)
      return refuseGeometry("construction", `column ${k}: the host's tangent plane is degenerate`);
    const side: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
      AutoMovieEngineSolidVector.sub(
        AutoMovieEngineSolidVector.sub(
          ruling,
          AutoMovieEngineSolidVector.scale(
            normal,
            AutoMovieEngineSolidVector.dot(ruling, normal),
          ),
        ),
        AutoMovieEngineSolidVector.scale(
          ahead,
          AutoMovieEngineSolidVector.dot(ruling, ahead),
        ),
      ),
    );
    if (side === null)
      return refuseGeometry("construction", `column ${k}: the seam's ruling has no direction in the host's tangent plane square to its ribbon`);
    const angle: number = (Math.PI / 4) * w;
    const V = AutoMovieEngineSolidVector;
    const first: AutoMovieVector3Tuple = V.scale(
      V.add(V.scale(ahead, Math.cos(angle)), V.scale(side, Math.sin(angle))),
      L,
    );
    const { u, v, uu, uv, vv } = ring[k]!;
    const area: number = V.dot(V.cross(u, v), normal);
    const du: number = V.dot(V.cross(first, v), normal) / area;
    const dv: number = V.dot(V.cross(u, first), normal) / area;
    return {
      success: true,
      value: {
        point: own.point,
        first,
        second: V.combine([
          [du * du, uu],
          [2 * du * dv, uv],
          [dv * dv, vv],
        ]),
      },
    };
  }
  // The outward side: the host's outward normal at column 0.
  const outward: AutoMovieVector3Tuple | null = AutoMovieEngineSolidVector.unit(
    AutoMovieEngineSolidVector.scale(
      AutoMovieEngineSolidVector.cross(ring[0]!.u, ring[0]!.v),
      input.host.surface.orientation,
    ),
  );
  if (outward === null)
    return refuseGeometry("construction", "the host's tangent plane at the arc's start is degenerate");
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
    : { success: true, value: { ...made.value, hostPhases } };
}
