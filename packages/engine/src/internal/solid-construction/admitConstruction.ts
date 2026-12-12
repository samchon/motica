import type {
  IAutoMovieConstructionNode,
  IAutoMovieConstructionSplit,
} from "@automovie/interface";

import type { IAdmitConstructionNames } from "./IAdmitConstructionNames";
import { admitConstructionUnion } from "./admitConstructionUnion";

export function admitConstruction(root: IAutoMovieConstructionNode): void {
  const seen: Set<string> = new Set();
  /** Check a node, then return the names produced below it. */
  function check(node: IAutoMovieConstructionNode): IAdmitConstructionNames {
    const name: string = node.name;
    if (seen.has(name))
      throw new Error(
        `realizeAutoMovieConstruction: the name ${name} is used twice`,
      );
    seen.add(name);
    /** Require a reference to a face of the operation's declared subtree. */
    function need(set: Set<string>, face: string, what: string): void {
      if (!set.has(face))
        throw new Error(
          `realizeAutoMovieConstruction: ${name}'s ${what} ${face} is not a face of its subtree`,
        );
    }
    switch (node.type) {
      case "view":
      case "source":
        return { views: new Set([name]), faces: new Set([name]) };
      case "profile": {
        const faces: Set<string> = new Set();
        for (const loop of node.loops)
          for (const piece of loop.pieces) {
            const face: string = name + "/" + piece.id;
            if (seen.has(face))
              throw new Error(
                "realizeAutoMovieConstruction: the name " +
                  face +
                  " is used twice",
              );
            seen.add(face);
            faces.add(face);
          }
        return { views: new Set(), faces };
      }
      case "join": {
        const host: IAdmitConstructionNames = check(node.host);
        const part: IAdmitConstructionNames = check(node.part);
        need(part.views, node.seed.partFace, "part face");
        need(host.faces, node.seed.hostFace, "host face");
        if (node.fair !== undefined && node.fair <= 0)
          throw new Error(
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
            throw new Error(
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
          throw new Error(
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
          throw new Error(
            `realizeAutoMovieConstruction: ${name}'s loop needs a centre, positive semi-axes with the phase one under pi, a sense of 1 or -1 and, when shaped, ${node.count} positive shares`,
          );
        if (loop?.bend !== undefined)
          throw new Error(
            `realizeAutoMovieConstruction: ${name}'s loop is bent, which only a port admits`,
          );
        for (const width of [node.partWidth, node.hostWidth])
          if (
            width.type === "fold" &&
            width.reach !== undefined &&
            width.reach <= 0
          )
            throw new Error(
              `realizeAutoMovieConstruction: ${name}'s fold reach ${width.reach} m is not positive`,
            );
        return {
          views: admitConstructionUnion(host.views, part.views),
          faces: admitConstructionUnion(
            admitConstructionUnion(host.faces, part.faces),
            new Set([name]),
          ),
        };
      }
      case "continue": {
        const host: IAdmitConstructionNames = check(node.host);
        const part: IAdmitConstructionNames = check(node.part);
        need(host.views, node.hostFace, "host face");
        need(part.views, node.partFace, "part face");
        const band: typeof node.band = node.band;
        if (
          band !== undefined &&
          (band.rail <= 0 ||
            band.count < 8 ||
            band.count % 4 !== 0 ||
            band.rows < 1)
        )
          throw new Error(
            `realizeAutoMovieConstruction: ${name}'s band (rail ${band.rail} m, ${band.count} columns, ${band.rows} rows) is out of range`,
          );
        return {
          views: admitConstructionUnion(host.views, part.views),
          faces:
            band === undefined
              ? admitConstructionUnion(host.faces, part.faces)
              : admitConstructionUnion(admitConstructionUnion(host.faces, part.faces), new Set([name])),
        };
      }
      case "split": {
        /** Refuse a split field outside its declared range, naming it. */
        function refuse(what: string): never {
          throw new Error(`realizeAutoMovieConstruction: ${name}'s ${what}`);
        }
        const host: IAdmitConstructionNames = check(node.host);
        need(host.views, node.hostFace, "host face");
        const { startPhaseRad: a, endPhaseRad: b } = node.seam;
        // A composed end derives every seam's phases from its children (`IAutoMovieConstructionSplit.ICompose`), so the authored
        // ones are not read and not admitted; its plane and rounding are.
        const composed: boolean = node.compose !== undefined;
        /** Refuse a declared plane that has no normal, naming its holder. */
        function flat(
          plane: IAutoMovieConstructionSplit.IPlane,
          what: string,
        ): void {
          if (Math.hypot(...plane.normal) <= 0)
            refuse(
              `${what} plane (point [${plane.point.join(", ")}] m, normal [${plane.normal.join(", ")}]) has no nonzero normal`,
            );
        }
        const hostCut = node.hostCut;
        if (hostCut !== undefined && "plane" in hostCut) {
          flat(hostCut.plane, "host cut");
        } else if (hostCut !== undefined && hostCut.riseMetres <= 0) {
          refuse(`host arch rise ${hostCut.riseMetres} m is not positive`);
        }
        if (node.compose !== undefined) {
          flat(node.compose.plane, "compose");
          if (node.compose.round !== undefined && node.compose.round <= 0)
            refuse(`compose round ${node.compose.round} m is not positive`);
        }
        if (!composed && (a >= b || b >= a + 2 * Math.PI))
          refuse(`seam [${a}, ${b}] is not a < b < a + 2 pi`);
        if (node.count < 8 || node.count % 4 !== 0)
          refuse(`count ${node.count} is not a multiple of 4 of at least 8`);
        if (node.rows < 1)
          refuse(`rows ${node.rows} is not a positive integer`);
        // A curved seam is parameterized by its own length, so its knots
        // need not advance along the chord; each stands off the one before
        // (the seam's first end the origin) at no negative `along`. Whether
        // they stay within the chord's length needs the host, so the
        // realization refuses a knot beyond it.
        function admit(
          profile: IAutoMovieConstructionSplit.IProfile | undefined,
        ): void {
          if (profile === undefined) return;
          // A composed end derives each seam's valley and plane from its children, so authored knots or a heading would be a second
          // definition of the same curve; the profile then carries only the ribbons' corner, reach, square and fair.
          if (composed && profile.knots.length !== 0)
            refuse(
              "profile knots conflict with compose, which derives the seam's valley from the children",
            );
          if (composed && profile.heading !== undefined)
            refuse(
              "profile heading conflicts with compose, which derives the seam's plane from the children",
            );
          if (!composed && profile.knots.length === 0)
            refuse("profile has no knot");
          let previous: [number, number] = [0, 0];
          for (const { alongM: along, depthM: depth } of profile.knots) {
            if (along < 0 || (along === previous[0] && depth === previous[1]))
              refuse(
                `profile knot [${along}, ${depth}] m has a negative along or repeats the knot before`,
              );
            previous = [along, depth];
          }
          if (profile.corner <= 0 || profile.corner >= Math.PI / 2)
            refuse(
              `profile corner ${profile.corner} rad is not in (0, pi / 2)`,
            );
          if (
            profile.reach !== undefined &&
            (profile.reach <= 0 || profile.reach > 1)
          )
            refuse(`profile reach ${profile.reach} is not in (0, 1]`);
          if (
            profile.fair !== undefined &&
            (
              typeof profile.fair === "number" ? [profile.fair] : profile.fair
            ).some((share: number): boolean => share <= 0 || share > 1)
          )
            refuse(
              `profile fair ${JSON.stringify(profile.fair)} is not in (0, 1]`,
            );
          const heading: [number, number, number] | undefined =
            profile.heading;
          if (heading !== undefined && Math.hypot(...heading) <= 0)
            refuse(
              `profile heading [${heading.join(", ")}] is not a nonzero direction`,
            );
        }
        admit(node.profile);
        // Further seams each enclose the one before, and the children are one
        // more than the seams.
        let inner: [number, number] = [a, b];
        for (const outer of node.outer ?? []) {
          const { startPhaseRad: oa, endPhaseRad: ob } = outer.seam;
          if (
            !composed &&
            (oa >= inner[0] || ob <= inner[1] || ob >= oa + 2 * Math.PI)
          )
            refuse(
              `outer seam [${oa}, ${ob}] does not enclose [${inner[0]}, ${inner[1]}] within one turn`,
            );
          admit(outer.profile);
          inner = [oa, ob];
        }
        if (node.children.length !== 2 + (node.outer ?? []).length)
          refuse(
            `${node.children.length} children for ${1 + (node.outer ?? []).length} seams`,
          );
        let views: Set<string> = host.views;
        let faces: Set<string> = host.faces;
        for (const child of node.children) {
          const part: IAdmitConstructionNames = check(child.part);
          need(part.views, child.partFace, "part face");
          if (child.rail <= 0)
            refuse(
              `rail ${child.rail} m of ${child.partFace} is not positive`,
            );
          if (child.cut !== undefined) {
            if (child.cut.planes.length === 0)
              refuse(`cut of ${child.partFace} has no plane`);
            for (const plane of child.cut.planes)
              flat(plane, `cut of ${child.partFace}'s`);
            if (child.cut.round !== undefined && child.cut.round <= 0)
              refuse(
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
            refuse(
              `crease of ${child.band} is not start <= end < start + 2 pi with a positive transition`,
            );
          if (seen.has(child.band))
            throw new Error(
              `realizeAutoMovieConstruction: the name ${child.band} is used twice`,
            );
          seen.add(child.band);
          views = admitConstructionUnion(views, part.views);
          faces = admitConstructionUnion(admitConstructionUnion(faces, part.faces), new Set([child.band]));
        }
        return { views, faces };
      }
      case "port": {
        const host: IAdmitConstructionNames = check(node.host);
        const part: IAdmitConstructionNames = check(node.part);
        need(host.views, node.hostFace, "host face");
        need(part.views, node.partFace, "part face");
        const semi = node.loop.semi;
        if (
          semi.stationMetres <= 0 ||
          semi.phaseRadians <= 0 ||
          semi.phaseRadians >= Math.PI
        )
          throw new Error(
            `realizeAutoMovieConstruction: ${name}'s port curve is not a chart ellipse with positive semi-axes, the phase one under pi`,
          );
        if (node.count < 8 || node.count % 4 !== 0)
          throw new Error(
            `realizeAutoMovieConstruction: ${name}'s count ${node.count} is not a multiple of 4 of at least 8`,
          );
        if (node.rows < 1)
          throw new Error(
            `realizeAutoMovieConstruction: ${name}'s rows ${node.rows} is not a positive integer`,
          );
        if (node.rail <= 0)
          throw new Error(
            `realizeAutoMovieConstruction: ${name}'s rail ${node.rail} m is not positive`,
          );
        if (
          node.rails !== undefined &&
          (node.rails.length < 3 ||
            node.rails.some((x: number): boolean => x <= 0))
        )
          throw new Error(
            `realizeAutoMovieConstruction: ${name}'s rails are not at least 3 positive distances`,
          );
        if (
          node.collar !== undefined &&
          (node.collar.length === 0 ||
            node.collar.some(
              (x: number, k: number): boolean =>
                x <= 0 || (k !== 0 && x <= node.collar![k - 1]!),
            ))
        )
          throw new Error(
            `realizeAutoMovieConstruction: ${name}'s collar is not at least one increasing positive distance`,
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
            throw new Error(
              `realizeAutoMovieConstruction: ${name}'s profile knots are not increasing shares in (0, 1) with depths`,
            );
          if (unwindowed)
            throw new Error(
              `realizeAutoMovieConstruction: ${name}'s profile window is not start <= end < start + 2 pi with a positive transition`,
            );
        }
        const shape: number[] | undefined = node.loop.shape;
        if (
          shape !== undefined &&
          (shape.length !== node.count ||
            shape.some((x: number): boolean => x <= 0))
        )
          throw new Error(
            `realizeAutoMovieConstruction: ${name}'s loop shape is not ${node.count} positive shares, one per column`,
          );
        const bend: number[] | undefined = node.loop.bend;
        if (
          bend !== undefined &&
          (bend.length < 2 ||
            bend.some((x: number): boolean => !Number.isFinite(x)))
        )
          throw new Error(
            `realizeAutoMovieConstruction: ${name}'s loop bend is not at least 2 finite station offsets`,
          );
        const crease: readonly number[] | undefined = node.crease;
        if (
          crease !== undefined &&
          (crease.some((x: number): boolean => !Number.isFinite(x)) ||
            !(Math.hypot(crease[0]!, crease[1]!, crease[2]!) > 0))
        )
          throw new Error(
            `realizeAutoMovieConstruction: ${name}'s crease is not a finite direction of positive length`,
          );
        if (seen.has(node.band))
          throw new Error(
            `realizeAutoMovieConstruction: the name ${node.band} is used twice`,
          );
        seen.add(node.band);
        return {
          views: admitConstructionUnion(host.views, part.views),
          faces: admitConstructionUnion(
            admitConstructionUnion(host.faces, part.faces),
            new Set([node.band]),
          ),
        };
      }
      case "trim": {
        const host: IAdmitConstructionNames = check(node.host);
        need(host.faces, node.face, "face");
        return host;
      }
    }
  }
  check(root);
}
