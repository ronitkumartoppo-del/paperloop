import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { loadBoard, saveBoard } from "@/lib/files/files.functions";
import { quietBtn } from "./ui";

// Excalidraw (MIT, excalidraw.com) loads only in the browser and only when a board is opened.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Api = any;
export type BoardHandle = { snapshot: () => Promise<string | null>; save: () => Promise<string | null> };

const Excalidraw = lazy(async () => {
  await import("@excalidraw/excalidraw/index.css");
  const m = await import("@excalidraw/excalidraw");
  return { default: m.Excalidraw };
});

function toBase64(blob: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1] ?? "");
    r.onerror = () => rej(r.error);
    r.readAsDataURL(blob);
  });
}

export function Whiteboard({ product, dark, onHandle }: { product: string; dark?: boolean; onHandle?: (h: BoardHandle | null) => void }) {
  const load = useServerFn(loadBoard);
  const save = useServerFn(saveBoard);
  const [mounted, setMounted] = useState(false);
  const [initial, setInitial] = useState<Record<string, unknown> | null | undefined>(undefined);
  const [status, setStatus] = useState("");
  const [dirty, setDirty] = useState(false);
  const api = useRef<Api>(null);
  const loadedAt = useRef(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let live = true;
    setInitial(undefined);
    load({ data: { product } })
      .then((r) => {
        if (!live) return;
        if (r.scene) {
          try {
            const j = JSON.parse(r.scene) as Record<string, unknown>;
            const appState = { ...((j.appState as Record<string, unknown>) ?? {}), collaborators: new Map() };
            setInitial({ elements: j.elements ?? [], appState, files: j.files ?? {}, scrollToContent: true });
            setStatus(`Opened the newest of ${r.versions} saved version${r.versions === 1 ? "" : "s"} (${r.name}).`);
          } catch {
            setInitial(null);
            setStatus("The newest saved board couldn't be read; starting blank (the file is untouched).");
          }
        } else {
          setInitial(null);
          setStatus(`New board. Saves go to ${r.folder}/Products/…/board/`);
        }
        loadedAt.current = Date.now();
      })
      .catch(() => {
        if (!live) return;
        setInitial(null);
        setStatus("Couldn't reach the laptop folder; you can still draw, but saving may fail.");
      });
    return () => {
      live = false;
    };
  }, [product, load]);

  const handle: BoardHandle = {
    snapshot: async () => {
      const a = api.current;
      if (!a) return null;
      const elements = a.getSceneElements();
      if (!elements.length) return null;
      const { exportToBlob } = await import("@excalidraw/excalidraw");
      const blob = await exportToBlob({ elements, appState: { ...a.getAppState(), exportBackground: true }, files: a.getFiles(), mimeType: "image/png", maxWidthOrHeight: 1024 });
      return toBase64(blob);
    },
    save: async () => {
      const a = api.current;
      if (!a || !a.getSceneElements().length) return null;
      const { serializeAsJSON } = await import("@excalidraw/excalidraw");
      const scene = serializeAsJSON(a.getSceneElements(), a.getAppState(), a.getFiles(), "local");
      setStatus("Saving…");
      const r = await save({ data: { product, scene } }).catch((e: unknown) => ({ ok: false as const, error: e instanceof Error ? e.message : "Failed." }));
      if (r.ok) {
        setDirty(false);
        setStatus(`Saved a new version: ${r.file}`);
        return r.file;
      }
      setStatus(r.error);
      return null;
    },
  };

  useEffect(() => {
    onHandle?.(handle);
    return () => onHandle?.(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product]);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={quietBtn} onClick={() => void handle.save()} disabled={initial === undefined}>
          Save board (new version)
        </button>
        {dirty ? <span className="text-[0.75rem] font-semibold text-clay">Unsaved changes</span> : null}
        <span className="min-w-0 flex-1 truncate text-[0.75rem] text-muted" role="status">
          {status}
        </span>
      </div>
      <p className="text-[0.75rem] text-muted">Paste (Ctrl+V) or drag images in for inspiration; add notes and arrows. Old versions are never replaced.</p>
      <div className="h-[32rem] overflow-hidden rounded-lg border border-line" aria-label="Whiteboard">
        {mounted && initial !== undefined ? (
          <Suspense fallback={<p className="p-4 text-sm text-muted">Opening the whiteboard…</p>}>
            <Excalidraw
              key={product}
              excalidrawAPI={(a: Api) => (api.current = a)}
              initialData={initial ?? undefined}
              theme={dark ? "dark" : "light"}
              onChange={() => {
                if (Date.now() - loadedAt.current > 800) setDirty(true);
              }}
            />
          </Suspense>
        ) : (
          <p className="p-4 text-sm text-muted">Loading the board…</p>
        )}
      </div>
      <p className="text-[0.6875rem] text-muted">Whiteboard: Excalidraw (MIT licence, excalidraw.com).</p>
    </div>
  );
}
