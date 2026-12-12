import type { Metadata } from "next";
import type { ReactElement } from "react";

import { BakedManifest } from "../../../baked/BakedManifest";
import type { IBakedManifest } from "../../../baked/IBakedManifest";
import { GalleryNav } from "../../../components/gallery/GalleryNav";
import { GallerySavedTake } from "../../../components/gallery/GallerySavedTake";
import { SceneCard } from "../../../components/scenes/SceneCard";
import { SCENES, GALLERY_MOTION_EXAMPLES } from "@automovie/gallery";
import type { IScene } from "@automovie/gallery";

export const metadata: Metadata = {
  title: "Gallery",
  description:
    "Explore 3D motion examples, the motions that compose them, and the objects they use.",
};

/**
 * The shared entry to the motion and archetype catalogues, with applied takes.
 *
 * @returns The page.
 */
export default function GalleryPage(): ReactElement {
  const manifest: IBakedManifest = BakedManifest.read();
  // The high jump shows a full flight beside the short examples. A renamed or
  // removed scene fails the export instead of leaving the page without it.
  const highJump: IScene | undefined = SCENES.find(
    (scene: IScene): boolean => scene.id === "high-jump",
  );
  if (highJump === undefined)
    throw new Error("The gallery features the high-jump scene, which is gone");
  const examples: readonly IScene[] = [...GALLERY_MOTION_EXAMPLES, highJump];
  return (
    <main className="am-app am-catalogue am-gallery-hub" data-pagefind-body>
      <header className="am-catalogue-head">
        <h1>Gallery</h1>
        <p>See how motions, people and objects come together in 3D takes.</p>
      </header>
      <GalleryNav current="gallery" />
      <GallerySavedTake />
      <section aria-labelledby="am-gallery-examples">
        <h2 id="am-gallery-examples">Motion examples</h2>
        <ul className="am-scene-grid">
          {examples.map((scene: IScene): ReactElement => {
            const take: IBakedManifest.IEntry | undefined =
              manifest.scenes[scene.id];
            return (
              <SceneCard
                key={scene.id}
                scene={scene}
                baked={take !== undefined}
                seconds={take?.duration}
              />
            );
          })}
        </ul>
      </section>
    </main>
  );
}
