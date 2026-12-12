import type {
  IAutoMovieConstructionNode,
  IAutoMovieConstructionSplit,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { IAdmitConstructionNames } from "./IAdmitConstructionNames";
import { admitConstructionUnion } from "./admitConstructionUnion";

export function admitConstruction(
  root: IAutoMovieConstructionNode,
): IAutoMovieResult<null, IAutoMovieGeometryError, null> {
  function invalid(
    reason: string,
    value: unknown = root.name,
  ): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
    return refuseGeometry("construction", reason, { path: "$input.root", value });
  }
  const seen: Set<string> = new Set();
  /** Check a node, then return the names produced below it. */
  function check(
    node: IAutoMovieConstructionNode,
  ): IAutoMovieResult<IAdmitConstructionNames, IAutoMovieGeometryError, null> {
    const name: string = node.name;
    if (seen.has(name))
      return invalid(
        `realizeAutoMovieConstruction: the name ${name} is used twice`,
        name,
      );
    seen.add(name);
    /** Require a reference to a face of the operation's declared subtree. */
    function need(
      set: Set<string>,
      face: string,
      what: string,
    ): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null {
      if (!set.has(face))
        return invalid(
          `realizeAutoMovieConstruction: ${name}'s ${what} ${face} is not a face of its subtree`,
          face,
        );
      return null;
    }
    switch (node.type) {
      case "view":
      case "source":
        return { success: true, value: { views: new Set([name]), faces: new Set([name]) } };
      case "profile": {
        const faces: Set<string> = new Set();
        for (const loop of node.loops)
          for (const piece of loop.pieces) {
            const face: string = name + "/" + piece.id;
            if (seen.has(face))
              return invalid(
                "realizeAutoMovieConstruction: the name " +
                  face +
                  " is used twice",
                face,
              );
            seen.add(face);
            faces.add(face);
          }
        return { success: true, value: { views: new Set(), faces } };
      }
      case "join": {
        const checkedHost = check(node.host);
        if (!checkedHost.success) return checkedHost;
        const host = checkedHost.value;
        const checkedPart = check(node.part);
        if (!checkedPart.success) return checkedPart;
        const part = checkedPart.value;
        const missingPartFace = need(part.views, node.seed.partFace, "part face");
        if (missingPartFace !== null) return missingPartFace;
        const missingHostFace = need(host.faces, node.seed.hostFace, "host face");
        if (missingHostFace !== null) return missingHostFace;
        if (node.fair !== undefined && node.fair <= 0)
          return invalid(
            `realizeAutoMovieConstruction: ${name}'s fair ${node.fair} m is not positive`,
          );
        if (node.interiorGuide !== undefined) {
          const { direction, chordShare } = node.interiorGuide;
          const length: number = Math.hypot(...direction);
          if (
            node.kind !== "merge" ||
            node.parameter.type !== "arc" ||
            length <= 0 ||
            length === Infinity ||
            chordShare <= 0
          )
            return invalid(
              `realizeAutoMovieConstruction: ${name}'s interior guide requires an arclength merge, a finite nonzero direction and a positive chord share`,
            );
        }

        if (
          node.contactPort !== undefined &&
          (node.kind !== "merge" ||
            node.parameter.type !== "arc" ||
            node.loop !== undefined ||
            node.contactPort <= 0)
        )
          return invalid(
            `realizeAutoMovieConstruction: ${name}'s contact port requires a traced arclength merge and a positive clearance`,
          );

        // A mixed join's declared loop and each fold's reach (`IAutoMovieConstructionJoin.loop`, `IAutoMovieConstructionFoldWidth.reach`).
        const loop: typeof node.loop = node.loop;
        if (
          loop !== undefined &&
          (loop.semi.stationMetres <= 0 ||
            loop.semi.phaseRadians <= 0 ||
            loop.semi.phaseRadians >= Math.PI ||
            (loop.shape !== undefined &&
              (loop.shape.length !== node.count ||
                loop.shape.some((share: number): boolean => share <= 0))))
        )
          return invalid(
            `realizeAutoMovieConstruction: ${name}'s loop needs a centre, positive semi-axes with the phase one under pi, a sense of 1 or -1 and, when shaped, ${node.count} positive shares`,
          );
        for (const width of [node.partWidth, node.hostWidth])
          if (
            width.type === "fold" &&
            width.reach !== undefined &&
            width.reach <= 0
          )
            return invalid(
              `realizeAutoMovieConstruction: ${name}'s fold reach ${width.reach} m is not positive`,
            );
        return {
          success: true,
          value: {
            views: admitConstructionUnion(host.views, part.views),
            faces: admitConstructionUnion(
              admitConstructionUnion(host.faces, part.faces),
              new Set([name]),
            ),
          },
        };
      }
      case "continue": {
        const checkedHost = check(node.host);
        if (!checkedHost.success) return checkedHost;
        const host = checkedHost.value;
        const checkedPart = check(node.part);
        if (!checkedPart.success) return checkedPart;
        const part = checkedPart.value;
        const missingHostFace = need(host.views, node.hostFace, "host face");
        if (missingHostFace !== null) return missingHostFace;
        const missingPartFace = need(part.views, node.partFace, "part face");
        if (missingPartFace !== null) return missingPartFace;
        const band: typeof node.band = node.band;
        if (
          band !== undefined &&
          (band.rail <= 0 ||
            band.count < 8 ||
            band.count % 4 !== 0 ||
            band.rows < 1)
        )
          return invalid(
            `realizeAutoMovieConstruction: ${name}'s band (rail ${band.rail} m, ${band.count} columns, ${band.rows} rows) is out of range`,
          );
        return {
          success: true,
          value: {
            views: admitConstructionUnion(host.views, part.views),
            faces:
              band === undefined
                ? admitConstructionUnion(host.faces, part.faces)
                : admitConstructionUnion(admitConstructionUnion(host.faces, part.faces), new Set([name])),
          },
        };
      }
      case "split": {
        /** Refuse a split field outside its declared range, naming it. */
        function refuse(what: string): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> {
          return invalid(`realizeAutoMovieConstruction: ${name}'s ${what}`, name);
        }
        const checkedHost = check(node.host);
        if (!checkedHost.success) return checkedHost;
        const host = checkedHost.value;
        const missingHostFace = need(host.views, node.hostFace, "host face");
        if (missingHostFace !== null) return missingHostFace;
        const { startPhaseRad: a, endPhaseRad: b } = node.seam;
        // A composed end derives every seam's phases from its children (`IAutoMovieConstructionSplit.ICompose`), so the authored
        // ones are not read and not admitted; its plane and rounding are.
        const composed: boolean = node.compose !== undefined;
        /** Refuse a declared plane that has no normal, naming its holder. */
        function flat(
          plane: IAutoMovieConstructionSplit.IPlane,
          what: string,
        ): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null {
          if (Math.hypot(...plane.normal) <= 0)
            return refuse(
              `${what} plane (point [${plane.point.join(", ")}] m, normal [${plane.normal.join(", ")}]) has no nonzero normal`,
            );
          return null;
        }
        const hostCut = node.hostCut;
        if (hostCut !== undefined && "plane" in hostCut) {
          const invalidPlane = flat(hostCut.plane, "host cut");
          if (invalidPlane !== null) return invalidPlane;
        } else if (hostCut !== undefined && hostCut.riseMetres <= 0) {
          return refuse(`host arch rise ${hostCut.riseMetres} m is not positive`);
        }
        if (node.compose !== undefined) {
          const invalidPlane = flat(node.compose.plane, "compose");
          if (invalidPlane !== null) return invalidPlane;
          if (node.compose.round !== undefined && node.compose.round <= 0)
            return refuse(`compose round ${node.compose.round} m is not positive`);
        }
        if (!composed && (a >= b || b >= a + 2 * Math.PI))
          return refuse(`seam [${a}, ${b}] is not a < b < a + 2 pi`);
        if (node.count < 8 || node.count % 4 !== 0)
          return refuse(`count ${node.count} is not a multiple of 4 of at least 8`);
        if (node.rows < 1)
          return refuse(`rows ${node.rows} is not a positive integer`);
        // A curved seam is parameterized by its own length, so its knots
        // need not advance along the chord; each stands off the one before
        // (the seam's first end the origin) at no negative `along`. Whether
        // they stay within the chord's length needs the host, so the
        // realization refuses a knot beyond it.
        function admit(
          profile: IAutoMovieConstructionSplit.IProfile | undefined,
        ): IAutoMovieResult.IFailure<null, IAutoMovieGeometryError> | null {
          if (profile === undefined) return null;
          // A composed end derives each seam's valley and plane from its children, so authored knots or a heading would be a second
          // definition of the same curve; the profile then carries only the ribbons' corner, reach, square and fair.
          if (composed && profile.knots.length !== 0)
            return refuse(
              "profile knots conflict with compose, which derives the seam's valley from the children",
            );
          if (composed && profile.heading !== undefined)
            return refuse(
              "profile heading conflicts with compose, which derives the seam's plane from the children",
            );
          if (!composed && profile.knots.length === 0)
            return refuse("profile has no knot");
          let previous: [number, number] = [0, 0];
          for (const { alongM: along, depthM: depth } of profile.knots) {
            if (along < 0 || (along === previous[0] && depth === previous[1]))
              return refuse(
                `profile knot [${along}, ${depth}] m has a negative along or repeats the knot before`,
              );
            previous = [along, depth];
          }
          if (profile.corner <= 0 || profile.corner >= Math.PI / 2)
            return refuse(
              `profile corner ${profile.corner} rad is not in (0, pi / 2)`,
            );
          if (
            profile.reach !== undefined &&
            (profile.reach <= 0 || profile.reach > 1)
          )
            return refuse(`profile reach ${profile.reach} is not in (0, 1]`);
          if (
            profile.fair !== undefined &&
            (
              typeof profile.fair === "number" ? [profile.fair] : profile.fair
            ).some((share: number): boolean => share <= 0 || share > 1)
          )
            return refuse(
              `profile fair ${JSON.stringify(profile.fair)} is not in (0, 1]`,
            );
          const heading: [number, number, number] | undefined =
            profile.heading;
          if (heading !== undefined && Math.hypot(...heading) <= 0)
            return refuse(
              `profile heading [${heading.join(", ")}] is not a nonzero direction`,
            );
          return null;
        }
        const innerProfile = admit(node.profile);
        if (innerProfile !== null) return innerProfile;
        // Further seams each enclose the one before, and the children are one
        // more than the seams.
        let inner: [number, number] = [a, b];
        for (const outer of node.outer ?? []) {
          const { startPhaseRad: oa, endPhaseRad: ob } = outer.seam;
          if (
            !composed &&
            (oa >= inner[0] || ob <= inner[1] || ob >= oa + 2 * Math.PI)
          )
            return refuse(
              `outer seam [${oa}, ${ob}] does not enclose [${inner[0]}, ${inner[1]}] within one turn`,
            );
          const outerProfile = admit(outer.profile);
          if (outerProfile !== null) return outerProfile;
          inner = [oa, ob];
        }
        if (node.children.length !== 2 + (node.outer ?? []).length)
          return refuse(
            `${node.children.length} children for ${1 + (node.outer ?? []).length} seams`,
          );
        let views: Set<string> = host.views;
        let faces: Set<string> = host.faces;
        for (const child of node.children) {
          const checkedPart = check(child.part);
          if (!checkedPart.success) return checkedPart;
          const part = checkedPart.value;
          const missingPartFace = need(part.views, child.partFace, "part face");
          if (missingPartFace !== null) return missingPartFace;
          if (child.rail <= 0)
            return refuse(
              `rail ${child.rail} m of ${child.partFace} is not positive`,
            );
          if (child.cut !== undefined) {
            if (child.cut.planes.length === 0)
              return refuse(`cut of ${child.partFace} has no plane`);
            for (const plane of child.cut.planes) {
              const invalidPlane = flat(plane, `cut of ${child.partFace}'s`);
              if (invalidPlane !== null) return invalidPlane;
            }
            if (child.cut.round !== undefined && child.cut.round <= 0)
              return refuse(
                `cut round ${child.cut.round} m of ${child.partFace} is not positive`,
              );
          }
          const crease: typeof child.crease = child.crease;
          if (
            crease !== undefined &&
            (crease.start > crease.end ||
              crease.end >= crease.start + 2 * Math.PI ||
              crease.transition <= 0)
          )
            return refuse(
              `crease of ${child.band} is not start <= end < start + 2 pi with a positive transition`,
            );
          if (seen.has(child.band))
            return invalid(
              `realizeAutoMovieConstruction: the name ${child.band} is used twice`,
              child.band,
            );
          seen.add(child.band);
          views = admitConstructionUnion(views, part.views);
          faces = admitConstructionUnion(admitConstructionUnion(faces, part.faces), new Set([child.band]));
        }
        return { success: true, value: { views, faces } };
      }
      case "port": {
        const checkedHost = check(node.host);
        if (!checkedHost.success) return checkedHost;
        const host = checkedHost.value;
        const checkedPart = check(node.part);
        if (!checkedPart.success) return checkedPart;
        const part = checkedPart.value;
        const missingHostFace = need(host.views, node.hostFace, "host face");
        if (missingHostFace !== null) return missingHostFace;
        const missingPartFace = need(part.views, node.partFace, "part face");
        if (missingPartFace !== null) return missingPartFace;
        const semi = node.loop.semi;
        if (
          semi.stationMetres <= 0 ||
          semi.phaseRadians <= 0 ||
          semi.phaseRadians >= Math.PI
        )
          return invalid(
            `realizeAutoMovieConstruction: ${name}'s port curve is not a chart ellipse with positive semi-axes, the phase one under pi`,
          );
        if (node.count < 8 || node.count % 4 !== 0)
          return invalid(
            `realizeAutoMovieConstruction: ${name}'s count ${node.count} is not a multiple of 4 of at least 8`,
          );
        if (node.rows < 1)
          return invalid(
            `realizeAutoMovieConstruction: ${name}'s rows ${node.rows} is not a positive integer`,
          );
        if (node.rail <= 0)
          return invalid(
            `realizeAutoMovieConstruction: ${name}'s rail ${node.rail} m is not positive`,
          );
        if (
          node.rails !== undefined &&
          (node.rails.length < 3 ||
            node.rails.some((x: number): boolean => x <= 0))
        )
          return invalid(
            `realizeAutoMovieConstruction: ${name}'s rails are not at least 3 positive distances`,
          );
        for (const profile of node.profiles ?? []) {
          const disordered: boolean =
            profile.knots.length === 0 ||
            profile.knots.some(
              ([t]: [number, number], k: number): boolean =>
                t <= 0 || t >= 1 || (k !== 0 && t <= profile.knots[k - 1]![0]),
            );
          const unwindowed: boolean =
            profile.start > profile.end ||
            profile.end >= profile.start + 2 * Math.PI ||
            profile.transition <= 0;
          if (disordered)
            return invalid(
              `realizeAutoMovieConstruction: ${name}'s profile knots are not increasing shares in (0, 1) with depths`,
            );
          if (unwindowed)
            return invalid(
              `realizeAutoMovieConstruction: ${name}'s profile window is not start <= end < start + 2 pi with a positive transition`,
            );
        }
        const shape: number[] | undefined = node.loop.shape;
        if (
          shape !== undefined &&
          (shape.length !== node.count ||
            shape.some((x: number): boolean => x <= 0))
        )
          return invalid(
            `realizeAutoMovieConstruction: ${name}'s loop shape is not ${node.count} positive shares, one per column`,
          );
        if (seen.has(node.band))
          return invalid(
            `realizeAutoMovieConstruction: the name ${node.band} is used twice`,
            node.band,
          );
        seen.add(node.band);
        return {
          success: true,
          value: {
            views: admitConstructionUnion(host.views, part.views),
            faces: admitConstructionUnion(
              admitConstructionUnion(host.faces, part.faces),
              new Set([node.band]),
            ),
          },
        };
      }
      case "trim": {
        const checkedHost = check(node.host);
        if (!checkedHost.success) return checkedHost;
        const host = checkedHost.value;
        const missingFace = need(host.faces, node.face, "face");
        if (missingFace !== null) return missingFace;
        return checkedHost;
      }
    }
  }
  const admitted = check(root);
  return admitted.success ? { ...admitted, value: null } : admitted;
}
