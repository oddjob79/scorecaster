import { create } from "zustand";
import { persist } from "zustand/middleware";

import { VENUES, VIEWS, type Venue, type View, isOneOf } from "./lib/search";

export type Theme = "light" | "dark" | null;

export interface LastLeague {
  code: string;
  season?: number;
}

interface PreferencesState {
  theme: Theme;
  lastLeague: LastLeague;
  view: View;
  venue: Venue;
  setTheme: (theme: Theme) => void;
  setLastLeague: (lastLeague: LastLeague) => void;
  setView: (view: View) => void;
  setVenue: (venue: Venue) => void;
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: null,
      lastLeague: { code: "E0" },
      view: "table",
      venue: "overall",
      setTheme: (theme) => set({ theme }),
      setLastLeague: (lastLeague) => set({ lastLeague }),
      setView: (view) => set({ view }),
      setVenue: (venue) => set({ venue }),
    }),
    { name: "scorecaster-preferences", merge: mergeStored },
  ),
);

/** Merge the saved preferences in, keeping the defaults for unknown values. */
function mergeStored(
  stored: unknown,
  current: PreferencesState,
): PreferencesState {
  const saved = (stored ?? {}) as Partial<PreferencesState>;
  return {
    ...current,
    ...saved,
    view: isOneOf(VIEWS, saved.view) ? saved.view : current.view,
    venue: isOneOf(VENUES, saved.venue) ? saved.venue : current.venue,
  };
}

export function applyTheme(theme: Theme): void {
  if (theme === null) {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = theme;
  }
}
