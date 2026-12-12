import { refuseGeometry } from "../../geometry-result/refuseGeometry";
import type {
  IAutoMovieResult,
  IAutoMovieConicFieldJet,
  IAutoMovieViewChain,
  IAutoMovieGeometryError,
} from "@automovie/interface";

import { AD } from "../engineConicFieldJet/AD";
import type { IJetsPiece } from "./IJetsPiece";
import { crossJet } from "./crossJet";
import { of } from "./of";
import { phaseJet } from "./phaseJet";
import { primal } from "./primal";
import { read } from "./read";

/**
 * Prepare the native jets of a chain at one station.
 *
 * Each phase reads its ray and the radius Hessian over station and phase. The
 * reader returns `null` where `read` has none or the phase speed vanishes.
 * Returns the chain's fault instead of a reader.
 */
export function jets(
  input: IAutoMovieViewChain.IFieldInput,
): IAutoMovieResult<(phi: number) => IAutoMovieViewChain.IReading | null, IAutoMovieGeometryError, null> {
  const section: IAutoMovieViewChain.ISection = of(primal(input));
  if (section.fault !== null) return refuseGeometry("surface", section.fault);
  const K: number = input.points.length;

  // Station-only jets of every arc: its ends, its control point and its weight.
  const pieces: IJetsPiece[] = section.arcs.map(
    (_: IAutoMovieViewChain.IArc, j: number): IJetsPiece => {
      const k: number = (j + 1) % K;
      const [P0, T0, P2, T2] = [
        input.points[j]!,
        input.tangents[j]!,
        input.points[k]!,
        input.tangents[k]!,
      ];
      const d: [IAutoMovieConicFieldJet.IJet, IAutoMovieConicFieldJet.IJet] =
        [AD.subtract(P2[0], P0[0]), AD.subtract(P2[1], P0[1])];
      const a: IAutoMovieConicFieldJet.IJet = AD.divide(
        crossJet(d, T2),
        crossJet(T0, T2),
      );
      const A: [IAutoMovieConicFieldJet.IJet, IAutoMovieConicFieldJet.IJet] =
        [
          AD.add(P0[0], AD.multiply(a, T0[0])),
          AD.add(P0[1], AD.multiply(a, T0[1])),
        ];
      const w: IAutoMovieConicFieldJet.IJet = AD.divide(
        input.shoulders[j]!,
        AD.subtract(AD.constant(1), input.shoulders[j]!),
      );
      return { P0, A, P2, w };
    },
  );
  const value: (phi: number) => IAutoMovieViewChain.IReading | null = (
    phi: number,
  ): IAutoMovieViewChain.IReading | null => {
    const at: IAutoMovieViewChain.IRead | null = read(section, phi);
    if (at === null) return null;
    const { P0, A, P2, w }: IJetsPiece = pieces[at.index]!;

    // B(s, t) with t the second coordinate.
    const t: IAutoMovieConicFieldJet.IJet = [at.t, 0, 1, 0, 0, 0];
    const u: IAutoMovieConicFieldJet.IJet = AD.subtract(AD.constant(1), t);
    const b0: IAutoMovieConicFieldJet.IJet = AD.multiply(u, u);
    const b1: IAutoMovieConicFieldJet.IJet = AD.multiply(
      AD.constant(2),
      AD.multiply(w, AD.multiply(u, t)),
    );
    const b2: IAutoMovieConicFieldJet.IJet = AD.multiply(t, t);
    const den: IAutoMovieConicFieldJet.IJet = AD.add(AD.add(b0, b1), b2);
    const B: [IAutoMovieConicFieldJet.IJet, IAutoMovieConicFieldJet.IJet] = [
      0, 1,
    ].map(
      (c: number): IAutoMovieConicFieldJet.IJet =>
        AD.divide(
          AD.add(
            AD.add(AD.multiply(b0, P0[c]!), AD.multiply(b1, A[c]!)),
            AD.multiply(b2, P2[c]!),
          ),
          den,
        ),
    ) as [IAutoMovieConicFieldJet.IJet, IAutoMovieConicFieldJet.IJet];

    // R = |B| and Phi = atan2(B), as (s, t) jets.
    const R: IAutoMovieConicFieldJet.IJet = AD.sqrt(
      AD.add(AD.multiply(B[0], B[0]), AD.multiply(B[1], B[1])),
    );
    const Phi: IAutoMovieConicFieldJet.IJet = phaseJet(B);

    // Invert t(s, phi) and compose R(s, t(s, phi)).
    const pt: number = Phi[2];
    if (pt <= 0) return null;
    const tp: number = 1 / pt;
    const ts: number = -Phi[1] / pt;
    const tpp: number = -Phi[5] * tp * tp * tp;
    const tsp: number = -(Phi[4] + Phi[5] * ts) * tp * tp;
    const tss: number = -(Phi[3] + 2 * Phi[4] * ts + Phi[5] * ts * ts) / pt;
    return {
      point: at.point,
      radial: [
        R[0],
        R[1] + R[2] * ts,
        R[2] * tp,
        R[3] + 2 * R[4] * ts + R[5] * ts * ts + R[2] * tss,
        (R[4] + R[5] * ts) * tp + R[2] * tsp,
        R[5] * tp * tp + R[2] * tpp,
      ],
      sided: at.sided,
    };
  };
  return { success: true, value };
}
