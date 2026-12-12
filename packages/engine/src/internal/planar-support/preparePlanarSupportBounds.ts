import type { AutoMovieEnginePlanarSupport } from "../../kinematics/AutoMovieEnginePlanarSupport";
import type { PlanarSupportBox } from "./PlanarSupportBox";
import { boundPlanarSupportCosine } from "./boundPlanarSupportCosine";

/** Exclude boxes that cannot close the proximal triangle above the floor. */
export function preparePlanarSupportBounds(
  props: AutoMovieEnginePlanarSupport.IProps,
  roundoff: number,
  angleRoundoff: number,
): (box: PlanarSupportBox) => boolean {
  const { first: upper, second: lower, third: middle, fourth: terminal } = props.links;
  const first: AutoMovieEnginePlanarSupport.IBounds = widened(props.joints.first);
  const firstTurn: AutoMovieEnginePlanarSupport.IBounds = widened(props.joints.second);
  const middleTurn: AutoMovieEnginePlanarSupport.IBounds = widened(props.joints.third);
  const fullTurn: number = 2 * Math.PI;
  const floor: number = props.floor - props.root.y;
  const contact: number = floor + (props.terminal.lift ?? 0);
  const reachCosine: AutoMovieEnginePlanarSupport.IBounds = magnitude(
    boundPlanarSupportCosine(multiply(firstTurn, 0.5)),
  );
  const ratio: number = Math.sqrt(upper.length) * Math.sqrt(lower.length);
  const difference: number = upper.length - lower.length;
  const near: number = Math.hypot(difference, ratio * (2 * reachCosine.minimum));
  const far: number = Math.hypot(difference, ratio * (2 * reachCosine.maximum));
  const floorLimit: number = floor - roundoff;
  const firstEndRadius: number = Math.max(
    upper.type === "capsule" ? upper.radius : 0,
    lower.type === "capsule" ? lower.radius : 0,
  );
  // Caps share the first joint's height. Bound its allowed cosine before
  // bounding the two-link reach, and keep distinct angle spans separate.
  const firstSpans: AutoMovieEnginePlanarSupport.IBounds[] = upper.type === "capsule" && -upper.radius < floorLimit
    ? []
    : headings(first, -(floorLimit + firstEndRadius) / upper.length);
  const secondEndMinimum: number = floorLimit + (lower.type === "capsule" ? lower.radius : 0);
  const reach: IPlanarSupportProximalReach[] = [];
  for (const span of firstSpans) {
    const firstY: AutoMovieEnginePlanarSupport.IBounds = multiply(boundPlanarSupportCosine(span), -upper.length);
    const firstZ: AutoMovieEnginePlanarSupport.IBounds = multiply(sine(span), upper.length);
    for (const second of headings(add(span, firstTurn), (firstY.maximum - secondEndMinimum) / lower.length)) {
      const y: AutoMovieEnginePlanarSupport.IBounds = add(firstY, multiply(boundPlanarSupportCosine(second), -lower.length));
      if (y.maximum < secondEndMinimum) continue;
      reach.push({
        y: { minimum: Math.max(y.minimum, secondEndMinimum), maximum: y.maximum },
        z: add(firstZ, multiply(sine(second), lower.length)),
        second,
      });
    }
  }

  return ({ z: z4, heading: fourth, turn }: PlanarSupportBox): boolean => {
    const third: AutoMovieEnginePlanarSupport.IBounds = add(fourth, multiply(turn, -1));
    const fourthCosine: AutoMovieEnginePlanarSupport.IBounds = boundPlanarSupportCosine(fourth);
    const fourthSine: AutoMovieEnginePlanarSupport.IBounds = sine(fourth);
    const thirdSine: AutoMovieEnginePlanarSupport.IBounds = sine(third);
    const shell: AutoMovieEnginePlanarSupport.IBounds = radial(terminal, fourthSine);
    const y3: AutoMovieEnginePlanarSupport.IBounds = {
      minimum: contact + shell.minimum + terminal.length * Math.max(0, fourthCosine.minimum),
      maximum: contact + shell.maximum + terminal.length * Math.max(0, fourthCosine.maximum),
    };
    const y2: AutoMovieEnginePlanarSupport.IBounds = add(
      y3,
      multiply(boundPlanarSupportCosine(third), middle.length),
    );
    if (Math.min(y2.maximum, y3.maximum) - radial(middle, thirdSine).minimum < floor - roundoff)
      return false;
    const z2: AutoMovieEnginePlanarSupport.IBounds = add(
      add(z4, multiply(fourthSine, -terminal.length)),
      multiply(thirdSine, -middle.length),
    );
    if (!reach.some(({ y, z, second }): boolean => {
      if (y2.minimum > y.maximum + roundoff || y.minimum > y2.maximum + roundoff ||
          z2.minimum > z.maximum + roundoff || z.minimum > z2.maximum + roundoff)
        return false;
      // The third link must turn from one of these floor-clearing second
      // headings by an allowed native angle, including across a full turn.
      const firstRevolution: number = Math.ceil((third.minimum - second.maximum - middleTurn.maximum) / fullTurn);
      const lastRevolution: number = Math.floor((third.maximum - second.minimum - middleTurn.minimum) / fullTurn);
      return firstRevolution <= lastRevolution;
    }))
      return false;
    const yMagnitude: AutoMovieEnginePlanarSupport.IBounds = magnitude(y2);
    const zMagnitude: AutoMovieEnginePlanarSupport.IBounds = magnitude(z2);
    return (
      Math.hypot(yMagnitude.minimum, zMagnitude.minimum) <= far + roundoff &&
      Math.hypot(yMagnitude.maximum, zMagnitude.maximum) >= near - roundoff
    );
  };

  function widened(bounds: AutoMovieEnginePlanarSupport.IBounds): AutoMovieEnginePlanarSupport.IBounds {
    return { minimum: bounds.minimum - angleRoundoff, maximum: bounds.maximum + angleRoundoff };
  }

  function headings(
    bounds: AutoMovieEnginePlanarSupport.IBounds,
    maximumCosine: number,
  ): AutoMovieEnginePlanarSupport.IBounds[] {
    if (maximumCosine >= 1) return [bounds];
    if (maximumCosine < -1) return [];
    const arc: number = Math.max(0, Math.acos(maximumCosine) - angleRoundoff);
    if (!(arc > 0)) return [bounds];
    const original: number = Math.floor((bounds.minimum - arc) / fullTurn);
    const windows: number = Math.ceil((bounds.maximum - bounds.minimum) / fullTurn) + 2;
    const spans: AutoMovieEnginePlanarSupport.IBounds[] = [];
    for (let offset: number = 0; offset < windows; offset++) {
      const revolution: number = (original + offset) * fullTurn;
      const minimum: number = Math.max(bounds.minimum, revolution + arc);
      const maximum: number = Math.min(bounds.maximum, revolution + fullTurn - arc);
      if (minimum <= maximum) spans.push({ minimum, maximum });
    }
    return spans;
  }

  function sine(bounds: AutoMovieEnginePlanarSupport.IBounds): AutoMovieEnginePlanarSupport.IBounds {
    return boundPlanarSupportCosine(bounds, -Math.PI / 2);
  }

  function add(
    left: AutoMovieEnginePlanarSupport.IBounds,
    right: AutoMovieEnginePlanarSupport.IBounds,
  ): AutoMovieEnginePlanarSupport.IBounds {
    return { minimum: left.minimum + right.minimum, maximum: left.maximum + right.maximum };
  }

  function multiply(
    bounds: AutoMovieEnginePlanarSupport.IBounds,
    scalar: number,
  ): AutoMovieEnginePlanarSupport.IBounds {
    const a: number = bounds.minimum * scalar;
    const b: number = bounds.maximum * scalar;
    return { minimum: Math.min(a, b), maximum: Math.max(a, b) };
  }

  function magnitude(bounds: AutoMovieEnginePlanarSupport.IBounds): AutoMovieEnginePlanarSupport.IBounds {
    const a: number = Math.abs(bounds.minimum);
    const b: number = Math.abs(bounds.maximum);
    return {
      minimum: bounds.minimum <= 0 && bounds.maximum >= 0 ? 0 : Math.min(a, b),
      maximum: Math.max(a, b),
    };
  }

  function radial(
    link: AutoMovieEnginePlanarSupport.ILink,
    sines: AutoMovieEnginePlanarSupport.IBounds,
  ): AutoMovieEnginePlanarSupport.IBounds {
    return link.type === "capsule"
      ? { minimum: link.radius, maximum: link.radius }
      : multiply(magnitude(sines), link.radius);
  }
}

interface IPlanarSupportProximalReach {
  y: AutoMovieEnginePlanarSupport.IBounds;
  z: AutoMovieEnginePlanarSupport.IBounds;
  second: AutoMovieEnginePlanarSupport.IBounds;
}
