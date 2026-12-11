import { humanCalibratedValue } from "../../result/humanCalibratedValue";
import { humanCalibratedSection } from "../../result/humanCalibratedSection";
import {
  AutoMovieEngineConstructionPortCurve,
  AutoMovieEngineLoftRelief,
  AutoMovieEngineLoftViewFullSource,
  AutoMovieEngineLoftViewRead,
  AutoMovieEngineLoftViewSource,
  AutoMovieEngineSolidVector,
  AutoMovieEngineViewChain,
} from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieConstructionPortLoop,
  IAutoMovieHumanConicLoft,
  IAutoMovieLoftRelief,
  IAutoMovieLoftViewFullSource,
  IAutoMovieViewAxis,
  IAutoMovieViewChain,
} from "@automovie/interface";

import type { AutoMovieHumanF1NativeSites } from "../../../generation/AutoMovieHumanF1NativeSites";
import "../../../generation/AutoMovieHumanF1Placing";
import { humanConicLoftAxis } from "../../conic/conic-loft/humanConicLoftAxis";
import { humanConicLoftReader } from "../../conic/conic-loft/humanConicLoftReader";
import { humanConicLoftSource } from "../../conic/conic-loft/humanConicLoftSource";
import { humanConicSectionChain } from "../../conic/conic-section/humanConicSectionChain";
import { humanPathRunsExtreme } from "../../kinematics/path-runs/humanPathRunsExtreme";
import { humanPathRunsJoints } from "../../kinematics/path-runs/humanPathRunsJoints";
import { humanPathRunsLength } from "../../kinematics/path-runs/humanPathRunsLength";
import { humanPathRunsNearest } from "../../kinematics/path-runs/humanPathRunsNearest";
import { humanPathRunsPlace } from "../../kinematics/path-runs/humanPathRunsPlace";
import { humanSegmentFrameMid } from "../../kinematics/segment-frame/humanSegmentFrameMid";
import { humanSegmentFrameUnit } from "../../kinematics/segment-frame/humanSegmentFrameUnit";
import { HUMAN_F1_HEAD_SITE_MM } from "../f1-native-sites-data/HUMAN_F1_HEAD_SITE_MM";
import { HUMAN_F1_NECK_SITE_MM } from "../f1-native-sites-data/HUMAN_F1_NECK_SITE_MM";
import { HUMAN_F1_PIT_SAMPLE_STEP_MM } from "../f1-native-sites-data/HUMAN_F1_PIT_SAMPLE_STEP_MM";
import { HUMAN_F1_SITE_ENDS } from "../f1-native-sites-data/HUMAN_F1_SITE_ENDS";
import { HUMAN_F1_SITE_GIRTH_PHASES } from "../f1-native-sites-data/HUMAN_F1_SITE_GIRTH_PHASES";
import { HUMAN_F1_SITE_SAMPLE_STEP_MM } from "../f1-native-sites-data/HUMAN_F1_SITE_SAMPLE_STEP_MM";
import { HUMAN_F1_SITE_SEGMENTS } from "../f1-native-sites-data/HUMAN_F1_SITE_SEGMENTS";
import { humanF1NativeSitesRuns } from "./humanF1NativeSitesRuns";
import { humanF1NativeSitesWindows } from "./humanF1NativeSitesWindows";

/**
 * The ANSUR II and ISO 8559-1 sites of the native path read by their definitions on `input` itself.
 *
 * @evidence contracts/development/implementation.md#principled-implementation Each site is its standard's definition on the stored families, frames, datums and loops: path stations nearest joint centres and landmark midpoints, girth extrema in their runs, the lowest station of the mammary landmark loop, the breast's most anterior point and the navel net's pit on the median line.
 * @evidence contracts/development/implementation.md#clear-and-simple-structure One evaluation per site, all sharing one run table per path.
 * @evidence contracts/development/implementation.md#prohibited-implementation-shortcuts No station is a stored material address except the two provisional sites, named as such; an unreadable section is skipped, never zero-filled.
 * @evidence contracts/development/implementation.md#efficient-algorithms Path scans every millimetre, three girth scans over parts of two runs at 360 phases and one 65 by 128 breast scan; no loft or skin is built.
 * @evidence contracts/development/implementation.md#reuse-equivalent-work The reference evaluation is done once at load (`REFERENCE`) and every person is carried from it.
 * @evidence contracts/development/implementation.md#bound-retention-and-release-resources Returns plain site records; readers and sources are released with the call.
 */
export function humanF1NativeSitesEvaluate(input: AutoMovieHumanF1NativeSites.IInput): AutoMovieHumanF1NativeSites.ISites {
  const { trunk, arm, hand, leg, breast } = input.body;
  function point(name: string): AutoMovieVector3Tuple {
    return input.point(name);
  }

  // The trunk path is straight: a point's station is its projection on the path from its first centre.
  const trunkAxis: IAutoMovieViewAxis.IAxis = humanConicLoftAxis(trunk);
  const trunkLength: number = humanPathRunsLength(trunk.centres);
  const foot0: AutoMovieVector3Tuple = [
    ...trunkAxis.at(0).origin,
  ] as AutoMovieVector3Tuple;
  const tangent: AutoMovieVector3Tuple = humanSegmentFrameUnit(
    AutoMovieEngineSolidVector.sub(
      [...trunkAxis.at(trunkLength).origin] as AutoMovieVector3Tuple,
      foot0,
    ),
  );
  function trunkStation(p: AutoMovieVector3Tuple): number {
    return AutoMovieEngineSolidVector.dot(
      AutoMovieEngineSolidVector.sub(p, foot0),
      tangent,
    );
  }
  const paths: AutoMovieHumanF1NativeSites.ISites["runs"] = humanF1NativeSitesRuns(
    input,
  );
  const trunkRuns: number[] = paths.trunk;
  const armRuns: number[] = paths.arm;
  const legRuns: number[] = paths.leg;
  const armAxis: IAutoMovieViewAxis.IAxis = humanConicLoftAxis(arm);
  const handAxis: IAutoMovieViewAxis.IAxis = humanConicLoftAxis(hand);
  const legAxis: IAutoMovieViewAxis.IAxis = humanConicLoftAxis(leg);
  function site(family: AutoMovieHumanF1NativeSites.ISite["family"], station: number, definition: string, basis: AutoMovieHumanF1NativeSites.ISite["basis"]): AutoMovieHumanF1NativeSites.ISite {
    const ends: number[] = paths[family];
    const names: readonly string[] = HUMAN_F1_SITE_ENDS[family];
    const { run, tau } = humanPathRunsPlace(station, ends);
    return {
      family,
      station,
      definition,
      basis,
      run: { from: names[run]!, to: names[run + 1]!, index: run, tau },
      segment: HUMAN_F1_SITE_SEGMENTS[family][run]!,
    };
  }

  // ISO 8559-1 5.3.13 hip level, the buttocks' greatest posterior projection: the largest bare posterior reach of the trunk's side
  // outline from its first knot up to midway between the hip centres' midpoint and suprasternale (above it the back's kyphosis and
  // scapulae project farther, outside the pelvis). The bare wall excludes the `trunk.low` net, as the calipers it locates do.
  const trunkSource: ReturnType<typeof AutoMovieEngineLoftViewSource.create> = AutoMovieEngineLoftViewSource.create(
    humanConicLoftSource(trunk),
  );
  if (trunkSource === null || !trunkSource.success) throw new Error("native sites need the trunk's bare source");
  const bare = trunkSource.value;
  // Null where the bare source has no section at the station.
  function posterior(s: number): number | null {
    const values: ReturnType<typeof AutoMovieEngineLoftViewRead.values> =
      AutoMovieEngineLoftViewRead.values(bare, s);
    return !values.success ? null : values.value.extents[2]!;
  }
  const hip: number = humanPathRunsExtreme(
    posterior,
    trunk.knots[0]!,
    (trunkRuns[1]! + trunkRuns[2]!) / 2,
    HUMAN_F1_SITE_SAMPLE_STEP_MM,
    1,
  );

  // ANSUR II omphalion, the centre of the navel: the pit of the `trunk.navel` net, the net that draws the umbilicus. The net is its own
  // mirror image about its middle phase (the median line), so the pit lies on that phase, at the station where the net's height is
  // largest in magnitude. The window's middle is not the navel: the net also carries the skin above and below the pit.
  const navel: IAutoMovieLoftRelief | undefined = (trunk.reliefs ?? []).find(
    (relief: IAutoMovieLoftRelief): boolean => relief.name === "trunk.navel",
  );
  if (navel === undefined) throw new Error("native sites need the trunk's navel net");
  const median: number = navel.phases.start + AutoMovieEngineLoftRelief.width(navel) / 2;
  const omphalion: number = humanPathRunsExtreme(
    (s: number): number =>
      Math.abs(AutoMovieEngineLoftRelief.height(navel, s, median)[0]),
    navel.stations.start,
    navel.stations.end,
    HUMAN_F1_PIT_SAMPLE_STEP_MM,
    1,
  );

  // ISO 8559-1 5.3.8 under bust level, "directly below breast": the lowest trunk station of the stored side's mammary landmark loop.
  const loop: IAutoMovieConstructionPortLoop | undefined = input.roots.breast[0];
  if (loop?.shape === undefined) throw new Error("native sites need the mammary loop's column controls");
  const underbust: number = Math.min(
    ...AutoMovieEngineConstructionPortCurve.chart(loop, loop.shape.length).addresses.map(([s]: [number, number]): number => s),
  );

  // ISO 8559-1 5.3.4 bust point level, the bust's most anterior point (on the bare breast, not in a bra): the breast source's
  // farthest-forward point over 65 stations by 128 phases, on the trunk path.
  const breastReader: IAutoMovieLoftViewFullSource.IReader = humanCalibratedValue(AutoMovieEngineLoftViewFullSource.create(
    humanConicLoftSource(breast),
  ));
  let apex: AutoMovieVector3Tuple | null = null;
  for (let i: number = 0; i <= 64; ++i) {
    const s: number = breastReader.domain[0] + ((breastReader.domain[1] - breastReader.domain[0]) * i) / 64;
    const at: (phase: number) => readonly number[] = humanCalibratedSection(breastReader.pointAt(s));
    for (let k: number = 0; k < 128; ++k) {
      const p: readonly number[] = at((2 * Math.PI * k) / 128);
      if (apex === null || p[0]! > apex[0]) apex = [p[0]!, p[1]!, p[2]!];
    }
  }
  const bust: number = trunkStation(apex!);

  // The limbs: ANSUR II and ISO 8559-1 girth sites by their landmarks (the limb law's `sites`).
  // Each reader yields null where the family's section is faulted.
  function girth(family: IAutoMovieHumanConicLoft.IFamily): ((s: number) => number | null) {
    const read: (s: number) => number[] = humanConicLoftReader(family);
    return (s: number): number | null => {
      const section: IAutoMovieViewChain.ISection = humanConicSectionChain(
        read(s),
        family.layout,
      );
      if (section.fault !== null) return null;
      let total: number = 0;
      let previous: [number, number] | null = null;
      let first: [number, number] | null = null;
      for (let j: number = 0; j < HUMAN_F1_SITE_GIRTH_PHASES; ++j) {
        const phi: number = (2 * Math.PI * j) / HUMAN_F1_SITE_GIRTH_PHASES;
        const r: number = AutoMovieEngineViewChain.radius(section, phi);
        const q: [number, number] = [r * Math.cos(phi), r * Math.sin(phi)];
        if (previous !== null) total += Math.hypot(q[0] - previous[0], q[1] - previous[1]);
        first ??= q;
        previous = q;
      }
      return total + Math.hypot(first![0] - previous![0], first![1] - previous![1]);
    };
  }
  const armLength: number = armRuns.at(-1)!;
  const handLength: number = paths.hand.at(-1)!;
  const legLength: number = legRuns.at(-1)!;
  const armGirth: (s: number) => number | null = girth(arm);
  const legGirth: (s: number) => number | null = girth(leg);
  const crotchHeight: number = trunkAxis.at(trunk.knots[0]!).origin[1]!;
  let thigh: number = 0;
  while (thigh < legRuns[1]! && legAxis.at(thigh).origin[1]! > crotchHeight) thigh += 0.25;

  // A digit's site: ISO 7250-1 takes a finger's breadth at a named joint (the proximal one between the proximal and the middle
  // phalanx), so the site is the station of the digit's path at its second centre, the first joint along it past its root. A digit's
  // first knot, where the caliper stood before, is where its fitted skin begins: no joint, and inside the palm's or the foot's envelope
  // once a digit's family starts at its root joint.
  function digit(family: IAutoMovieHumanConicLoft.IFamily, what: string): IDigitSite {
    return ({
      family: family.name,
      station: humanPathRunsJoints(family.centres, family.halves)[1]!,
      definition: what,
    });
  }

  return {
    runs: paths,
    windows: humanF1NativeSitesWindows(input),
    digits: {
      finger: digit(
        input.digits.finger,
        "ISO 7250-1 finger breadth, proximal: across the joint between the proximal and the middle phalanx, the station of the finger's path at that joint's centre",
      ),
      toe: digit(
        input.digits.toe,
        "toe breadth across its interphalangeal joint (no ISO or ANSUR II measure names a toe's breadth): the station of the toe's path at that joint's centre",
      ),
    },
    wall: {
      hip: site(
        "trunk",
        hip,
        "ISO 8559-1 5.3.13 hip level: the buttocks' greatest posterior projection, the largest bare posterior reach of the trunk's side outline below midway from the hip centres' midpoint to suprasternale",
        "definition",
      ),
      omphalion: site(
        "trunk",
        omphalion,
        "ANSUR II omphalion: the centre of the navel, the pit of the `trunk.navel` net on the median line",
        "definition",
      ),
      underbust: site(
        "trunk",
        underbust,
        "ISO 8559-1 5.3.8 under bust level, directly below the breast: the lowest trunk station of the mammary landmark loop",
        "definition",
      ),
      bust: site(
        "trunk",
        bust,
        "ISO 8559-1 5.3.4 bust point level: the bare breast's most anterior point",
        "definition",
      ),
      neck: site(
        "trunk",
        HUMAN_F1_NECK_SITE_MM,
        "ISO 8559-1 5.3.2 neck girth just below the thyroid cartilage: unreadable on f1's skin; f1's authored neck-skin station, carried in the suprasternale-to-bitragion run",
        "provisional",
      ),
      head: site(
        "trunk",
        HUMAN_F1_HEAD_SITE_MM,
        "the head's own sections: no published measure; f1's authored head knot, 9 mm above the bitragion midpoint, carried in the bitragion-to-crown run",
        "provisional",
      ),
    },
    arm: {
      upperArm: site(
        "arm",
        humanPathRunsNearest(
          armAxis,
          armLength,
          humanSegmentFrameMid(point("upperarm"), point("lowerarm")),
        ),
        "ISO 8559-1 upper arm girth at mid upper arm, midway between the acromion and the olecranon (ISAK mid-acromiale-radiale); the shoulder and elbow joint centres stand in for the acromion and olecranon",
        "definition",
      ),
      elbow: site(
        "arm",
        humanPathRunsNearest(armAxis, armLength, point("lowerarm")),
        "elbow girth at the elbow joint centre, the epicondyles' level (ISO 7250-1 elbow breadth's landmarks)",
        "definition",
      ),
      forearm: site(
        "arm",
        humanPathRunsExtreme(
          armGirth,
          armRuns[2]!,
          (armRuns[2]! + armRuns[3]!) / 2,
          HUMAN_F1_SITE_SAMPLE_STEP_MM,
          1,
        ),
        "ISO 8559-1 forearm girth, the forearm's maximum relaxed girth: the largest wall girth in the forearm run's proximal half",
        "definition",
      ),
      wrist: site(
        "hand",
        humanPathRunsNearest(
          handAxis,
          handLength,
          humanSegmentFrameMid(point("styloidRadial"), point("styloidUlnar")),
        ),
        "ANSUR II wrist circumference over stylion: the station nearest the radial and ulnar styloids' midpoint",
        "definition",
      ),
    },
    leg: {
      thigh: site(
        "leg",
        thigh,
        "ANSUR II thigh circumference at the gluteal furrow, perpendicular to the thigh: the furrow does not show on f1, so the crotch's height (the trunk's first knot) stands in for it",
        "definition",
      ),
      knee: site(
        "leg",
        humanPathRunsNearest(legAxis, legLength, point("calf")),
        "knee girth at the knee joint centre, the femoral epicondyles' level (ISO 8559-1 5.3.22 takes the patella's centre)",
        "definition",
      ),
      calf: site(
        "leg",
        humanPathRunsExtreme(
          legGirth,
          legRuns[1]!,
          legRuns[2]!,
          HUMAN_F1_SITE_SAMPLE_STEP_MM,
          1,
        ),
        "ISO 8559-1 5.3.24 and ANSUR II calf circumference: the widest girth of the shank run",
        "definition",
      ),
      ankle: site(
        "leg",
        humanPathRunsExtreme(
          legGirth,
          (legRuns[1]! + legRuns[2]!) / 2,
          legRuns[2]!,
          HUMAN_F1_SITE_SAMPLE_STEP_MM,
          -1,
        ),
        "ANSUR II ankle circumference, the minimum: the least girth of the shank run's distal half",
        "definition",
      ),
    },
    extremities: {
      hand: site(
        "hand",
        humanPathRunsNearest(
          handAxis,
          handLength,
          humanSegmentFrameMid(point("index1"), point("pinky1")),
        ),
        "ISO 7250-1 6.3.3 hand breadth at the metacarpals and ANSUR hand circumference at metacarpale: the station nearest the second and fifth metacarpal heads' midpoint",
        "definition",
      ),
      foot: site(
        "leg",
        humanPathRunsNearest(legAxis, legLength, point("footBall")),
        "ANSUR II ball of foot circumference over the first and fifth metatarsal heads: the station nearest the ball-of-foot datum",
        "definition",
      ),
    },
  };
}

type IDigitSite = AutoMovieHumanF1NativeSites.IDigitSite;
