import { useEffect, useRef, useState } from "react";
import { validEntries, type Entry } from "./course";
const key = "evo.demo.library.v1";
export function clearLibrary() {
  localStorage.removeItem(key);
}
type Request = (method: string, body?: unknown) => Promise<unknown>;
export function useLibrary(
  cloud: boolean,
  request: Request,
  generation: number,
  ready: boolean,
) {
  const [entries, set] = useState<Entry[]>([]),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [loaded, setLoaded] = useState(false);
  const revision = useRef<string | null>(null),
    lock = useRef(false),
    epoch = useRef(0);
  async function reload() {
    if (lock.current) return;
    const id = ++epoch.current;
    setLoaded(false);
    setError("");
    try {
      const data = cloud
        ? ((await request("GET")) as {
            entries: unknown;
            revision: string | null;
          })
        : {
            entries: JSON.parse(localStorage.getItem(key) || "[]"),
            revision: null,
          };
      if (epoch.current !== id) return;
      if (
        !validEntries(data.entries) ||
        (data.revision !== null && typeof data.revision !== "string")
      )
        throw Error();
      set(data.entries);
      revision.current = data.revision;
      setLoaded(true);
    } catch {
      if (epoch.current === id)
        setError("Could not read your study library. Reload to try again.");
    }
  }
  useEffect(() => {
    set([]);
    setLoaded(false);
    lock.current = false;
    setSaving(false);
    if (ready) void reload();
    return () => {
      epoch.current++;
    };
  }, [cloud, generation, ready]);
  async function save(next: Entry[]) {
    if (lock.current || !loaded) return false;
    const id = epoch.current;
    lock.current = true;
    setSaving(true);
    setError("");
    try {
      if (next.length > 500 || new Blob([JSON.stringify(next)]).size > 1900000)
        throw Error("Library full. Remove an old entry or shorten the text.");
      if (cloud) {
        const result = (await request("PUT", {
          revision: revision.current,
          entries: next,
        })) as { revision: string };
        if (id !== epoch.current) return false;
        if (!result?.revision) throw Error();
        revision.current = result.revision;
      } else {
        if (
          JSON.stringify(JSON.parse(localStorage.getItem(key) || "[]")) !==
          JSON.stringify(entries)
        )
          throw Error(
            "Library changed in another tab. Reload the library before saving.",
          );
        localStorage.setItem(key, JSON.stringify(next));
      }
      set(next);
      return true;
    } catch (e) {
      if (id === epoch.current)
        setError(
          e instanceof Error && e.message.startsWith("Library ")
            ? e.message
            : cloud
              ? "Change not saved. Check your connection. Reload the library if another device made changes."
              : "Device storage unavailable. Changes were not saved.",
        );
      return false;
    } finally {
      if (id === epoch.current) {
        lock.current = false;
        setSaving(false);
      }
    }
  }
  return {
    entries,
    save,
    reload,
    cloud,
    error,
    busy: saving || !loaded,
    saving,
  };
}
export type Library = ReturnType<typeof useLibrary>;
