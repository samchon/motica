import { readInspectionView } from "../inspection-identity/readInspectionView";

/**
 * Whether a key reads back as the bare named view it spells, so a capture
 * request can name it. The inspection view grammar owns what a name may hold.
 */
export function isViewName(key: string): boolean {
  const view: ReturnType<typeof readInspectionView> =
    readInspectionView(key);
  return view.success && view.value?.type === "named" && view.value.name === key;
}
