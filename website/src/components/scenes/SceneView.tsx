"use client";

import {
  type Dispatch,
  type ReactElement,
  type RefObject,
  type SetStateAction,
  useEffect,
  useRef,
  useState,
} from "react";
import * as THREE from "three";

import type { BakedClient } from "../../baked/BakedClient";
import type { SceneClock } from "../../scenes/SceneClock";
import { loadScenePlayer } from "../../scenes/loadScenePlayer";
import type { IPlaygroundRefusal, IScene } from "@automovie/gallery";
import type { IScenePlayer } from "../../scenes/structures/IScenePlayer";
import { SharedStage } from "../../stage/SharedStage";

/**
 * One take drawn in a canvas through the page's shared renderer and posed by
 * a clock. With `orbit`, a drag or the arrow keys turn the camera about the
 * action, the wheel while the view has focus or plus and minus zoom, and a
 * double-click or the 0 key frames it again.
 *
 * The take is computed in the take worker only while the view is in the
 * window: a view scrolled past before its take starts drops its request, and
 * one that comes back reads a take already computed from the page's cache.
 * Until the take is ready the view says it is computing; a take the packages
 * refuse shows their refusal, and one that fails its error. Each note is
 * cleared when the scene or the take changes, and `data-take` names the
 * phase. A decorative view, as in a card's link, keeps its notes out of
 * assistive technology, so they do not become the link's name and a grid of
 * cards raises no alert per card.
 *
 * @param props The scene, the take, the clock and whether the view orbits.
 * @returns The view.
 */
export function SceneView(props: SceneView.IProps): ReactElement {
  const canvas: RefObject<HTMLCanvasElement | null> = useRef(null);
  const [phase, setPhase]: [
    SceneView.Phase,
    Dispatch<SetStateAction<SceneView.Phase>>,
  ] = useState<SceneView.Phase>("waiting");
  const [notice, setNotice] = useState<INotice>({ message: "" });
  const { scene, take, clock, orbit, baked, preview }: SceneView.IProps = props;
  const name: string =
    props.label === undefined ? scene.title : `${scene.title}, ${props.label}`;

  // The latest callback is called, so a new function each render does not
  // load the take again.
  const callback: RefObject<SceneView.IProps["onLoad"]> = useRef(props.onLoad);
  callback.current = props.onLoad;

  useEffect((): (() => void) => {
    // A new take starts from waiting, with no note of the one before.
    setPhase("waiting");
    setNotice({ message: "" });

    let alive: boolean = true;
    let player: IScenePlayer | null = null;
    let registration: SharedStage.IRegistration | null = null;
    let detach: (() => void) | null = null;
    let request: AbortController | null = null;
    let unwatch: () => void = (): void => undefined;

    // Compute the take, unless it is ready or already asked for.
    function start(): void {
      if (player !== null || request !== null) return;
      const controller: AbortController = new AbortController();
      request = controller;
      setPhase("computing");
      loadScenePlayer(scene, take, controller.signal, baked, preview)
        .then((result: IScenePlayer.IResult): void => {
          // A request the view abandoned, by scrolling past or leaving,
          // releases what it built rather than replacing a later one.
          const current: boolean = request === controller;
          if (current) request = null;
          if (
            !alive ||
            !current ||
            controller.signal.aborted ||
            canvas.current === null
          ) {
            result.value?.dispose();
            return;
          }
          unwatch();
          let loaded: IScenePlayer;
          if (result.success) loaded = result.value;
          else if (result.value !== null) loaded = result.value;
          else {
            const known: boolean = scene.refusedUntil !== undefined;
            setPhase(known ? "refused" : "failed");
            setNotice({
              message: known ? result.refusal.message
                : `The packages refused the scene ${scene.id}, take ${take}: ${result.refusal.message}`,
              refusal: result.refusal,
            });
            return;
          }
          player = loaded;

          // Frame the action for the canvas's own shape, which the shared
          // stage gives the camera when it draws.
          const width: number = canvas.current.clientWidth;
          const height: number = canvas.current.clientHeight;
          if (width > 0 && height > 0) {
            loaded.camera.aspect = width / height;
            loaded.camera.updateProjectionMatrix();
            loaded.frame(scene.camera.view);
          }
          let shown: number = -1;
          const registered: SharedStage.IRegistration = SharedStage.register({
            canvas: canvas.current,
            scene: loaded.scene,
            camera: loaded.camera,
            ...(loaded.render === undefined ? {} : { render: loaded.render }),
            tick: (now: number): boolean => {
              const time: number = clock.advance(now);
              if (time === shown) return false;
              shown = time;
              loaded.seek(time);
              return true;
            },
          });
          registration = registered;
          function redraw(): void {
            return registered.invalidate();
          }
          if (orbit === true)
            detach = attachOrbit(canvas.current, loaded, redraw);

          // A toolbar that moves the camera redraws through the
          // registration, since a paused clock draws nothing by itself.
          callback.current?.(loaded, redraw);
          setPhase(loaded.refusal === undefined ? "ready" : "preview");
        })
        .catch((error: unknown): void => {
          if (request === controller) request = null;

          // A view scrolled past waits again; its take may still be kept.
          if (!alive || controller.signal.aborted) return;
          unwatch();
          setPhase("failed");
          setNotice({ message: error instanceof Error ? error.message : String(error) });
        });
    }

    // The take is computed only while its view is in the window, so a page
    // of cards computes the cards the visitor looks at.
    if (canvas.current === null) start();
    else
      unwatch = SharedStage.visibility(
        canvas.current,
        (inside: boolean): void => {
          if (inside) start();
          else if (request !== null) {
            request.abort();
            request = null;
            setPhase("waiting");
          }
        },
      );
    return (): void => {
      alive = false;
      unwatch();
      request?.abort();
      detach?.();
      registration?.release();
      player?.dispose();
    };
  }, [scene, take, clock, orbit, baked, preview]);

  // A decorative view's notes are shown but not announced.
  const quiet: boolean = props.decorative === true;
  return (
    <div
      className="am-scene-view"
      aria-busy={phase === "waiting" || phase === "computing"}
      data-take={phase}
    >
      {props.poster !== undefined && phase !== "ready" && phase !== "preview" ? (
        <img
          className="am-scene-view-poster"
          src={props.poster}
          alt=""
          aria-hidden="true"
          decoding="async"
        />
      ) : null}
      <canvas
        ref={canvas}
        tabIndex={orbit === true ? 0 : -1}
        role={quiet ? undefined : orbit === true ? "application" : "img"}
        aria-hidden={quiet ? true : undefined}
        aria-label={
          quiet
            ? undefined
            : orbit === true
              ? `${name}: drag or the arrow keys turn it, the wheel or plus and minus zoom, 0 or a double-click frames it again`
              : name
        }
      />
      {phase === "waiting" || phase === "computing" ? (
        <p
          className="am-scene-view-note"
          role={quiet ? undefined : "status"}
          aria-hidden={quiet ? true : undefined}
        >
          {baked !== undefined && take === 0
            ? "Loading the take."
            : "Computing the take."}
        </p>
      ) : phase === "ready" || phase === "preview" ? null : (
        <div
          className={`am-scene-view-note ${phase === "refused" ? "am-scene-view-refusal" : "am-danger-text"}`}
          role={quiet ? undefined : phase === "refused" ? "note" : "alert"}
          aria-hidden={quiet ? true : undefined}
        >
          <p>{phase === "refused" ? `Refused today, until #${scene.refusedUntil}: ` : ""}{notice.message}</p>
          {notice.refusal === undefined ? null : <SceneRefusalFindings refusal={notice.refusal} />}
        </div>
      )}
    </div>
  );
}

interface INotice {
  message: string;
  refusal?: IPlaygroundRefusal;
}

function SceneRefusalFindings({ refusal }: IRefusalFindingsProps): ReactElement | null {
  const findings = [...(refusal.errors ?? []), ...(refusal.warnings ?? [])];
  if (findings.length === 0) return null;
  return (
    <ul>
      {findings.map((finding, index) => {
        const { subject, act, filmTime, point } = finding.location ?? {};
        const site: string = [subject, act, finding.path].filter(Boolean).join(" · ");
        return (
          <li key={index}>
            {finding.severity === "warning" ? "Warning. " : ""}{site}
            {filmTime === undefined ? "" : ` at ${filmTime} s`}
            {point === undefined ? "" : ` (${point.x}, ${point.y}, ${point.z}) m`}
            {`: ${finding.reason}. ${finding.fix}`}
          </li>
        );
      })}
    </ul>
  );
}

interface IRefusalFindingsProps {
  refusal: IPlaygroundRefusal;
}

export namespace SceneView {
  /**
   * Where a view's take is: waiting for the view to come into the window,
   * computing, drawn, refused by the packages as its scene's record expects,
   * or failed.
   */
  export type Phase = "waiting" | "computing" | "ready" | "preview" | "refused" | "failed";

  /** What a view draws. */
  export interface IProps {
    /** The scene's record. */
    scene: IScene;

    /** The take's index. */
    take: number;

    /** The clock that poses it. */
    clock: SceneClock;

    /** Whether a drag turns the camera. */
    orbit?: boolean;

    /** The take's label, named with the scene's title; the title alone when absent. */
    label?: string;

    /** Where the first take was baked, which plays at once; computed in the worker when absent. */
    baked?: BakedClient.Kind;

    /** Whether to draw a failed take as an authoring preview. */
    preview?: boolean;

    /** The address of the take's still, shown until the take is drawn. */
    poster?: string;

    /** Whether the picture is decoration beside its own visible name, as in a card's link, and so hidden from assistive technology with its notes. */
    decorative?: boolean;

    /**
     * Called with the computed take, for a toolbar that moves its camera and
     * a page that reads its length or timeline, and with what redraws the
     * view after such a move.
     */
    onLoad?: (player: IScenePlayer, redraw: () => void) => void;
  }
}

/** Turn and zoom a take's camera about the action with the pointer and the wheel. */
function attachOrbit(
  canvas: HTMLCanvasElement,
  player: IScenePlayer,
  changed: () => void,
): () => void {
  const centre: THREE.Vector3 = new THREE.Vector3(...player.centre);
  const offset: THREE.Vector3 = new THREE.Vector3();
  const spherical: THREE.Spherical = new THREE.Spherical();
  let from: { x: number; y: number } | null = null;

  function apply(
    dAzimuth: number,
    dPolar: number,
    scale: number,
  ): void {
    offset.copy(player.camera.position).sub(centre);
    spherical.setFromVector3(offset);
    spherical.theta -= dAzimuth;
    spherical.phi = Math.min(
      Math.PI / 2 - 0.02,
      Math.max(0.05, spherical.phi - dPolar),
    );
    spherical.radius = Math.min(60, Math.max(1, spherical.radius * scale));
    player.camera.position.copy(centre).add(offset.setFromSpherical(spherical));
    player.camera.lookAt(centre);
    changed();
  }
  function down(event: PointerEvent): void {
    from = { x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  }
  function move(event: PointerEvent): void {
    if (from === null) return;
    apply(
      (event.clientX - from.x) * 0.008,
      (event.clientY - from.y) * 0.008,
      1,
    );
    from = { x: event.clientX, y: event.clientY };
  }
  function up(): void {
    from = null;
  }
  function wheel(event: WheelEvent): void {
    // The wheel scrolls the page unless the view has focus or a key is held.
    if (document.activeElement !== canvas && !event.ctrlKey && !event.metaKey)
      return;
    event.preventDefault();
    apply(0, 0, Math.exp(event.deltaY * 0.001));
  }
  function double(): void {
    player.frame("three-quarter");
    changed();
  }
  function key(event: KeyboardEvent): void {
    // 0 frames the view again, as a double-click does.
    if (event.key === "0") {
      event.preventDefault();
      double();
      return;
    }
    const turns: Record<string, [number, number, number]> = {
      ArrowLeft: [-0.1, 0, 1],
      ArrowRight: [0.1, 0, 1],
      ArrowUp: [0, -0.08, 1],
      ArrowDown: [0, 0.08, 1],
      "+": [0, 0, 0.9],
      "=": [0, 0, 0.9],
      "-": [0, 0, 1.1],
    };
    const turn: [number, number, number] | undefined = turns[event.key];
    if (turn === undefined) return;
    event.preventDefault();
    apply(...turn);
  }
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);
  canvas.addEventListener("wheel", wheel, { passive: false });
  canvas.addEventListener("dblclick", double);
  canvas.addEventListener("keydown", key);
  return (): void => {
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointercancel", up);
    canvas.removeEventListener("wheel", wheel);
    canvas.removeEventListener("dblclick", double);
    canvas.removeEventListener("keydown", key);
  };
}
