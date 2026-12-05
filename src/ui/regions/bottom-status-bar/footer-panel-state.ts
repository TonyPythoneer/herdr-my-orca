import { setShared, shared } from "herdr";

export function footerPanelIsOpen(mod: string): boolean {
  return typeof shared(`${mod}.open-panel`) === "string";
}

export function trackFooterPanel(mod: string, overlay: string): () => void {
  const key = `${mod}.open-panel`;
  setShared(key, overlay);
  return () => {
    if (shared(key) === overlay) setShared(key, null);
  };
}
