import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineConstruction,
  AutoMovieEngineLoftSectionNative,
  AutoMovieEngineLoftViewRead,
  AutoMovieEngineLoftViewSource,
} from "@automovie/engine";
import type {
  IAutoMovieLoftSectionPhase,
  AutoMovieVector3Tuple,
  IAutoMovieHumanHeadLipContact,
  IAutoMovieLoftSectionFrame,
  IAutoMovieLoftViewSource,
  IAutoMovieViewPart,
} from "@automovie/interface";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * Admit one original level field, retaining the actual source and axis.
 * Queries reject unsupported charts and domains instead of moving a point.
 */
export function humanHeadLipContactCreate(
  parent: IAutoMovieViewPart,
  height: number,
): IAutoMovieHumanHeadLipContact.IContact {
  const admitted: IAutoMovieLoftViewSource.IResult | null =
    AutoMovieEngineLoftViewSource.create(parent);
  if (admitted === null || !admitted.success)
    throw new Error(
      "Lip material parent has no admitted original direct field",
    );
  const source: IAutoMovieLoftViewSource.ISource = admitted.value;
  const frame: IAutoMovieLoftSectionFrame = parent.axis.at(height);

  /**
   * Read X=F(Y,Z) from the original forward branch, preserving its available
   * total2.
   */
  function field(y: number, z: number): IField {
    const inputsResult = AutoMovieEngineLoftViewRead.values(source, y);
    if (!inputsResult.success)
      throw new Error(`Lip parent field: ${humanResultReason(inputsResult)}`);
    const inputs = inputsResult.value;
    const plane: IAutoMovieLoftSectionFrame = parent.axis.at(y);
    if (
      Math.hypot(
        plane.u[0] - 1,
        plane.u[1],
        plane.u[2],
        plane.v[0],
        plane.v[1],
        plane.v[2] - 1,
        plane.origin[1] - y,
      ) > 1e-9
    )
      throw new Error(
        "Lip material parent requires its declared world-level X/Z chart",
      );
    const point: (phase: number) => [number, number] =
      humanCalibratedSection(AutoMovieEngineLoftSectionNative.point(inputs));
    const target: number = z - plane.origin[2];
    const lower: number = point(-Math.PI / 2)[1];
    const upper: number = point(Math.PI / 2)[1];
    if (target < lower || target > upper)
      throw new Error(
        `Lip lateral ${z} is outside the original parent at ${y}`,
      );
    let low: number = -Math.PI / 2;
    let high: number = Math.PI / 2;
    for (let i: number = 0; i < 56; i++) {
      const middle: number = (low + high) / 2;
      if (point(middle)[1] < target) low = middle;
      else high = middle;
    }
    const phase: number =
      target === lower
        ? -Math.PI / 2
        : target === upper
          ? Math.PI / 2
          : (low + high) / 2;
    const local: IAutoMovieLoftSectionPhase = humanCalibratedSection(AutoMovieEngineLoftSectionNative.phase(inputs))(phase);
    const first: number = local.t[0] / local.t[1];
    const second: number =
      (local.tt[0] * local.t[1] - local.t[0] * local.tt[1]) / local.t[1] ** 3;
    const result =
      AutoMovieEngineConstruction.loftViewWorldJet(
        source,
        parent.axis,
        y,
        phase,
      );
    let derivatives: IField["derivatives"] = null;
    if (result.success && result.value.v[2] !== 0) {
      const world = result.value;
      const q: number = -world.u[2] / world.v[2];
      const qy: number =
        -(world.uu[2] + 2 * world.uv[2] * q + world.vv[2] * q * q) /
        world.v[2];
      const qz: number = -(world.uv[2] + world.vv[2] * q) / world.v[2] ** 2;
      const values: [number, number, number, number, number] = [
        world.u[0] + world.v[0] * q,
        world.v[0] / world.v[2],
        world.uu[0] +
          2 * world.uv[0] * q +
          world.vv[0] * q * q +
          world.v[0] * qy,
        (world.uv[0] + world.vv[0] * q) / world.v[2] + world.v[0] * qz,
        (world.vv[0] * world.v[2] - world.v[0] * world.vv[2]) /
          world.v[2] ** 3,
      ];
      if (values.every((value: number): boolean => Math.abs(value) !== Infinity))
        derivatives = values;
    }
    return {
      point: [plane.origin[0] + local.p[0], y, z],
      forwardJet:
        Math.abs(first) !== Infinity && Math.abs(second) !== Infinity
          ? [first, second]
          : null,
      derivatives,
    };
  }

  return {
    parent,
    source,
    frame,
    at: (lateral: number): IAutoMovieHumanHeadLipContact.IReading =>
      field(height, lateral),
    section: (
      z: number,
      h: number,
      sign: number,
      hjet: readonly [number, number] | null,
    ): IAutoMovieHumanHeadLipContact.ISection => {
      if (h < 0 || (sign !== 1 && sign !== -1))
        throw new Error(
          "Lip chord needs a nonnegative height and signed direction",
        );
      const rest: IField = field(height, z);
      if (h === 0) {
        if (rest.derivatives === null)
          throw new Error("Lip corner has no original forward tangent");
        const slope: number = rest.derivatives[0];
        const norm: number = Math.hypot(slope, 1);
        return {
          frame: {
            origin: [...rest.point],
            u: [slope / norm, 1 / norm, 0],
            v: [1 / norm, -slope / norm, 0],
          },
          jet: null,
          resting: rest.point,
          border: [...rest.point],
        };
      }

      // Vertical separation alone brackets a chord of length h. The actual
      // parent must own this interval; a failed field read is never clamped.
      let lo: number = 0;
      let hi: number = h;
      let distance: number = h;
      let border: IField = field(height + sign * h, z);
      for (let i: number = 0; i < 48; i++) {
        const dx: number = border.point[0] - rest.point[0];
        const dy: number = border.point[1] - height;
        const residual: number = Math.hypot(dx, dy) - h;
        if (Math.abs(residual) <= 2e-12) break;
        if (residual > 0) hi = distance;
        else lo = distance;
        const derivative: number | null =
          border.derivatives === null
            ? null
            : (sign * (dx * border.derivatives[0] + dy)) / Math.hypot(dx, dy);
        // No Newton step without a nonzero derivative; the bracket bisects.
        const trial: number | null =
          derivative === null || derivative === 0
            ? null
            : distance - residual / derivative;
        distance =
          trial !== null && trial > lo && trial < hi
            ? trial
            : (lo + hi) / 2;
        border = field(height + sign * distance, z);
        if (i === 47)
          throw new Error("Lip native chord inverse did not converge");
      }
      const delta: AutoMovieVector3Tuple = [
        border.point[0] - rest.point[0],
        border.point[1] - height,
        0,
      ];
      const u: AutoMovieVector3Tuple = [
        (sign * delta[0]) / h,
        (sign * delta[1]) / h,
        0,
      ];
      const value: IAutoMovieLoftSectionFrame = {
        origin: [
          (rest.point[0] + border.point[0]) / 2,
          (height + border.point[1]) / 2,
          z,
        ],
        u,
        v: [u[1], -u[0], 0],
      };
      return {
        frame: value,
        resting: rest.point,
        border: border.point,
        jet: differentiate(rest, border, delta, value, h, sign, hjet),
      };
    },
  };
}

/**
 * The same native field with optional implicit-coordinate total2.
 */
interface IField extends IAutoMovieHumanHeadLipContact.IReading {
  /**
   * Fy, Fz, Fyy, Fyz, Fzz for world X=F(world Y,world Z).
   */
  derivatives: [number, number, number, number, number] | null;
}

/**
 * Differentiate the same native chord equation and secant, never its sampled
 * values.
 */
function differentiate(
  rest: IField,
  border: IField,
  delta: AutoMovieVector3Tuple,
  value: IAutoMovieLoftSectionFrame,
  h: number,
  sign: number,
  hjet: readonly [number, number] | null,
): IAutoMovieHumanHeadLipContact.FrameJet {
  if (
    rest.derivatives === null ||
    border.derivatives === null ||
    hjet === null
  )
    return null;
  const [fy, fz, fyy, fyz, fzz]: [number, number, number, number, number] =
    border.derivatives;
  const az: number = fz - rest.derivatives[1];
  const azz: number = fzz - rest.derivatives[4];
  const gy: number = 2 * (delta[0] * fy + delta[1]);
  if (gy === 0) return null;
  const dy: number = (-2 * (delta[0] * az - h * hjet[0])) / gy;
  const gzz: number =
    2 * (az * az + delta[0] * azz - hjet[0] ** 2 - h * hjet[1]);
  const gyz: number = 2 * (fy * az + delta[0] * fyz);
  const gyy: number = 2 * (fy * fy + delta[0] * fyy + 1);
  const ddy: number = -(gzz + 2 * gyz * dy + gyy * dy * dy) / gy;
  const dx: number = fy * dy + fz;
  const ddx: number = fyy * dy * dy + 2 * fyz * dy + fzz + fy * ddy;
  const firstDelta: AutoMovieVector3Tuple = [dx - rest.derivatives[1], dy, 0];
  const secondDelta: AutoMovieVector3Tuple = [
    ddx - rest.derivatives[4],
    ddy,
    0,
  ];
  const firstU: AutoMovieVector3Tuple = [0, 0, 0];
  const secondU: AutoMovieVector3Tuple = [0, 0, 0];
  for (let i: number = 0; i < 2; i++) {
    firstU[i] = sign * (firstDelta[i]! / h - (delta[i]! * hjet[0]) / h ** 2);
    secondU[i] =
      sign *
      (secondDelta[i]! / h -
        (2 * firstDelta[i]! * hjet[0]) / h ** 2 -
        (delta[i]! * hjet[1]) / h ** 2 +
        (2 * delta[i]! * hjet[0] ** 2) / h ** 3);
  }
  const first: IAutoMovieLoftSectionFrame = {
    origin: [(dx + rest.derivatives[1]) / 2, dy / 2, 1],
    u: firstU,
    v: [firstU[1], -firstU[0], 0],
  };
  const second: IAutoMovieLoftSectionFrame = {
    origin: [(ddx + rest.derivatives[4]) / 2, ddy / 2, 0],
    u: secondU,
    v: [secondU[1], -secondU[0], 0],
  };
  return [
    ...first.origin,
    ...first.u,
    ...first.v,
    ...second.origin,
    ...second.u,
    ...second.v,
  ].every((value: number): boolean => Math.abs(value) !== Infinity)
    ? { value, first, second }
    : null;
}
