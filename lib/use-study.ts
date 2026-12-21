"use client";

import { useEffect, useRef, useState } from "react";
import { emptyStudy, restoreStudy, STUDY_STORAGE_KEY, type StudyState } from "./study.mjs";

export function useStudy() {
  const [study, setStudy] = useState<StudyState | null>(null);
  const [storageNotice, setStorageNotice] = useState("");
  const ref = useRef<StudyState | null>(null);
  useEffect(() => {
    function load() {
      let next = emptyStudy();
      try { const raw = localStorage.getItem(STUDY_STORAGE_KEY); if (raw) next = restoreStudy(JSON.parse(raw)); }
      catch { setStorageNotice("Browser storage is unavailable or unreadable. You can still practice in this tab."); }
      ref.current = next; setStudy(next);
    }
    load();
    const sync = (event: StorageEvent) => { if (event.key === STUDY_STORAGE_KEY || event.key === null) load(); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function updateStudy(change: (previous: StudyState) => StudyState) {
    if (!ref.current) return;
    const next = change(ref.current); ref.current = next; setStudy(next);
    try { localStorage.setItem(STUDY_STORAGE_KEY, JSON.stringify(next)); }
    catch { setStorageNotice("Your practice works, but this browser could not save it. Keep this tab open."); }
  }
  return { study, updateStudy, storageNotice };
}
