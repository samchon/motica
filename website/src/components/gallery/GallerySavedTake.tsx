"use client";

import { type ReactElement, useEffect, useState } from "react";

import { SITE_BASE } from "../../SITE_BASE";
import { PlaygroundAddress } from "@automovie/gallery";
import type { IPlaygroundComposition, IPlaygroundRefusal, IScene } from "@automovie/gallery";
import type { IAutoMovieError } from "@automovie/interface";
import type { SceneClock } from "../../scenes/SceneClock";
import type { IScenePlayer } from "../../scenes/structures/IScenePlayer";
import { SceneView } from "../scenes/SceneView";
import { useSceneClock } from "../scenes/useSceneClock";
import { Transport } from "../stage/Transport";
import { TransportKeys } from "../stage/TransportKeys";

/** A legacy fragment that carries either a saved composition or a reading error. */
type Saved = { composition: IPlaygroundComposition } | { error: string };

/** Keep saved composition links and the old archetype queries readable. */
export function GallerySavedTake(): ReactElement | null {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [open, setOpen] = useState<boolean>(false);
  useEffect((): (() => void) => {
    function read(): void {
      const { hash, search }: Location = window.location;
      setOpen(false);
      try {
        const composition: IPlaygroundComposition | null =
          PlaygroundAddress.decode(hash);
        setSaved(composition === null ? null : { composition });
        if (composition !== null) return;
      } catch (error: unknown) {
        setSaved({
          error: error instanceof Error ? error.message : String(error),
        });
        return;
      }
      const fields: URLSearchParams = new URLSearchParams(search);
      const archetype: boolean = [...fields.keys()].some(
        (key: string): boolean =>
          ["q", "subject", "variant", "seed", "affordances"].includes(key) ||
          key.startsWith("move."),
      );
      if (archetype)
        window.location.replace(`${SITE_BASE}/archetypes/${search}`);
    }
    read();
    window.addEventListener("hashchange", read);
    return (): void => window.removeEventListener("hashchange", read);
  }, []);
  if (saved === null) return null;
  return (
    <section className="am-gallery-saved" aria-labelledby="am-saved-title">
      <h2 id="am-saved-title">Saved take</h2>
      {"error" in saved ? (
        <p className="am-danger-text" role="alert">
          {saved.error}
        </p>
      ) : open ? (
        <SavedPlayer composition={saved.composition} />
      ) : (
        <button
          type="button"
          className="am-button am-button-primary"
          onClick={(): void => setOpen(true)}
        >
          Load saved take
        </button>
      )}
    </section>
  );
}

/** Replay the saved composition through the same player as a scene. */
function SavedPlayer(props: {
  composition: IPlaygroundComposition;
}): ReactElement {
  const clock: SceneClock = useSceneClock();
  const [ready, setReady] = useState<boolean>(false);
  const [refusal, setRefusal] = useState<IPlaygroundRefusal | undefined>();
  const [warnings, setWarnings] = useState<readonly IAutoMovieError[]>([]);
  const [scene] = useState<IScene>(
    (): IScene => ({
      id: "saved-take",
      title: "Saved take",
      summary: "The composition from this address.",
      setting: "everyday",
      cast: props.composition.performers.map(({ subject }) => ({
        subject,
        role: subject,
      })),
      composition: props.composition,
      takes: [{ label: "Saved" }],
      camera: { view: "three-quarter" },
      needs: [],
    }),
  );
  const findings: IAutoMovieError[] = [...(refusal?.errors ?? []), ...warnings];
  return (
    <TransportKeys clock={clock} label="Saved take player">
      <SceneView
        scene={scene}
        take={0}
        clock={clock}
        orbit
        preview
        onLoad={(player: IScenePlayer): void => {
          clock.duration = player.duration;
          clock.fps = player.fps;
          setReady(true);
          setRefusal(player.refusal);
          setWarnings(player.warnings ?? []);
        }}
      />
      {ready ? <Transport clock={clock} /> : null}
      {refusal === undefined && findings.length === 0 ? null : (
        <div role="status">
          {refusal === undefined ? <p>Motion warnings</p> : (
            <p className="am-danger-text">Preview with motion errors</p>
          )}
          {findings.length > 0 ? (
            <ul>
              {findings.map((error, index) => (
                <li key={index}>
                  {error.severity === "warning" ? "Warning. " : ""}
                  {error.location?.subject ? `${error.location.subject} ` : ""}
                  {error.path} {error.reason}. {error.fix}
                </li>
              ))}
            </ul>
          ) : <p>{refusal?.message}</p>}
        </div>
      )}
    </TransportKeys>
  );
}
