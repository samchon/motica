import type {
  IAutoMovieHingedArmSpan,
  IAutoMovieResult,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHingedArmSpan } from "../../internal/hinged-arm-fit/readHingedArmSpan";
import { softenTwoBoneDistance } from "../../internal/kinematics/softenTwoBoneDistance";
import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { AutoMovieEngineMotionTwoBone } from "../../motion/AutoMovieEngineMotionTwoBone";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { ROUNDING } from "./prepare-two-bone-placement/ROUNDING";
import { lengthRefusal } from "./prepare-two-bone-placement/lengthRefusal";
import { weighted } from "./prepare-two-bone-placement/weighted";

/**
 * Adapt ozz-animation's ComputeMidJoint, ComputeStartJoint and WeightOutput
 * (744eb9d, src/animation/runtime/ik_two_bone_job.cc, MIT) to rigid frames.
 * The shared hinge span replaces the planar triangle coefficients for a skew
 * axis. The positive opening convention selects the same branch.
 */
export function prepareTwoBonePlacement(
  job: AutoMovieEngineMotionTwoBone.IJob,
):
  | IAutoMovieResult.ISuccess<AutoMovieEngineMotionTwoBone.IPrepared, never>
  | IKernelRefusal<AutoMovieEngineMotionTwoBone.RefusalKind> {
  const upper: IAutoMovieVector3 = { ...job.mid };
  const lower: IAutoMovieVector3 = { ...job.end };
  const upperLength: number = AutoMovieEngineVector3.length(upper);
  const lowerLength: number = AutoMovieEngineVector3.length(lower);
  if (upperLength <= 0) return lengthRefusal("mid", upperLength);
  if (lowerLength <= 0) return lengthRefusal("end", lowerLength);

  const baseRoot: IAutoMovieQuaternion = { ...job.base.root };
  const baseMid: IAutoMovieQuaternion = { ...job.base.mid };
  const scale: number = Math.max(upperLength, lowerLength);
  const geometry: IAutoMovieHingedArmSpan.IGeometry | null = readHingedArmSpan({
    midOffset: { x: upper.x / scale, y: upper.y / scale, z: upper.z / scale },
    endOffset: { x: lower.x / scale, y: lower.y / scale, z: lower.z / scale },
    midRest: baseMid,
    hinge: job.hinge,
  });
  if (geometry === null)
    return {
      success: false,
      type: "hinge",
      axis: "hinge",
      value: 0,
      feasible: null,
      fix: "Give the mid joint a nonzero hinge axis across both bones.",
    };

  const { hinge, k, phase, span }: IAutoMovieHingedArmSpan.IGeometry = geometry;
  const minimum: number = Math.sqrt(Math.max(0, k - span));
  const maximum: number = Math.sqrt(k + span);
  const turnHinge: (degrees: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle(hinge);
  const inverseBaseRoot: IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.inverse(baseRoot);
  const hingeInRoot: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    baseMid,
    hinge,
  );
  const upperDirection: IAutoMovieVector3 =
    AutoMovieEngineVector3.normalize(upper);
  const baseEnd: IAutoMovieVector3 = tip(baseMid);

  function tip(mid: IAutoMovieQuaternion): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      upper,
      AutoMovieEngineQuaternion.rotateVector(mid, lower),
    );
  }

  function at(
    target: AutoMovieEngineMotionTwoBone.ITarget,
  ): AutoMovieEngineMotionTwoBone.IPlaced {
    const weight: number = AutoMovieEngineMath.clampUnitInterval(
      target.weight ?? 1,
    );
    const toLocal: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      inverseBaseRoot,
      AutoMovieEngineQuaternion.inverse(target.parent.rotation),
    );
    const displacement: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      target.target,
      target.parent.position,
    );
    const goal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      toLocal,
      displacement,
    );
    if (weight === 0)
      return {
        root: { ...baseRoot },
        mid: { ...baseMid },
        reached: false,
        residual: AutoMovieEngineVector3.distance(baseEnd, goal),
      };

    const distance: number = AutoMovieEngineVector3.length(displacement) / scale;
    const onset: number =
      maximum * AutoMovieEngineMath.clampUnitInterval(target.soften ?? 1);
    const softened: number =
      distance > onset && maximum > onset
        ? softenTwoBoneDistance(distance, onset, maximum - onset)
        : distance;
    // A rounded endpoint radius can map to a cosine just inside [-1, 1].
    // Select the endpoint in distance space before acos amplifies that error.
    const angleFromExtension: number =
      softened >= maximum
        ? 0
        : softened <= minimum
          ? Math.PI
          : Math.acos(
              AutoMovieEngineMath.clamp(
                (softened * softened - k) / span,
                -1,
                1,
              ),
            );
    const bend: IAutoMovieQuaternion = turnHinge(
      ((phase - angleFromExtension) * 180) / Math.PI,
    );
    const fullMid: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
      baseMid,
      bend,
    );
    const fullEnd: IAutoMovieVector3 = tip(fullMid);
    const aim: IAutoMovieQuaternion = AutoMovieEngineMath.rotationBetween(
      fullEnd,
      goal,
    );
    let root: IAutoMovieQuaternion = aim;
    if (distance > 0) {
      const axis: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(goal);
      const pole: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        toLocal,
        AutoMovieEngineVector3.normalize(target.pole),
      );
      const reference: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
        axis,
        pole,
      );
      let swivel: number = target.twist ?? 0;
      if (AutoMovieEngineVector3.length(reference) > ROUNDING) {
        const normal: IAutoMovieVector3 = AutoMovieEngineVector3.cross(
          AutoMovieEngineVector3.normalize(fullEnd),
          upperDirection,
        );
        const aimed: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          aim,
          AutoMovieEngineVector3.length(normal) > ROUNDING
            ? normal
            : hingeInRoot,
        );
        swivel +=
          (Math.atan2(
            AutoMovieEngineVector3.dot(
              axis,
              AutoMovieEngineVector3.cross(aimed, reference),
            ),
            AutoMovieEngineVector3.dot(aimed, reference),
          ) * 180) /
          Math.PI;
      }
      if (swivel !== 0)
        root = AutoMovieEngineQuaternion.multiply(
          AutoMovieEngineQuaternion.prepareAxisAngle(axis)(swivel),
          aim,
        );
    }
    const rootCorrection: IAutoMovieQuaternion = weighted(root, weight);
    const placedMid: IAutoMovieQuaternion =
      weight === 1
        ? fullMid
        : AutoMovieEngineQuaternion.multiply(baseMid, weighted(bend, weight));
    const placedEnd: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      rootCorrection,
      weight === 1 ? fullEnd : tip(placedMid),
    );
    return {
      root: AutoMovieEngineQuaternion.multiply(baseRoot, rootCorrection),
      mid: placedMid,
      reached: weight === 1 && distance > minimum && distance <= onset,
      residual: AutoMovieEngineVector3.distance(placedEnd, goal),
    };
  }

  return { success: true, value: { at } };
}

/*
 * ozz-animation, copyright (c) Guillaume Blanc.
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
