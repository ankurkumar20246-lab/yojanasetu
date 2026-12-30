/**
 * Checklist ticks persisted in Dexie (`checklistState`). Updates are optimistic
 * so the percentage and progress bar respond immediately.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { loadChecklistMap, setChecklistChecked } from "../storage/db";
import { STORAGE_CLEARED_EVENT } from "../storage/keys";

export interface ChecklistStateHook {
  readonly checked: Readonly<Record<string, boolean>>;
  readonly loaded: boolean;
  toggle: (docId: string, value: boolean) => void;
}

export function useChecklist(): ChecklistStateHook {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [loaded, setLoaded] = useState(false);
  const mutationRef = useRef(0);

  useEffect(() => {
    let active = true;
    const loadToken = mutationRef.current;
    void loadChecklistMap()
      .then((map) => {
        if (!active) return;
        // A tick made before the initial read resolves wins over the stale map.
        if (mutationRef.current === loadToken) setChecked(map);
        setLoaded(true);
      })
      .catch(() => {
        if (active) setLoaded(true);
      });

    function handleCleared() {
      mutationRef.current += 1;
      setChecked({});
    }
    window.addEventListener(STORAGE_CLEARED_EVENT, handleCleared);
    return () => {
      active = false;
      window.removeEventListener(STORAGE_CLEARED_EVENT, handleCleared);
    };
  }, []);

  const toggle = useCallback((docId: string, value: boolean) => {
    const token = mutationRef.current + 1;
    mutationRef.current = token;
    setChecked((previous) => ({ ...previous, [docId]: value }));
    void setChecklistChecked(docId, value).catch(() => {
      // Reload the truth from Dexie if the write failed, unless a newer tick exists.
      void loadChecklistMap()
        .then((map) => {
          if (mutationRef.current === token) setChecked(map);
        })
        .catch(() => undefined);
    });
  }, []);

  return { checked, loaded, toggle };
}
