import { create } from 'zustand';

interface SplashState {
  /** The opening screen has faded out: the app is on screen. */
  done: boolean;
  finish: () => void;
}

/** Whether the opening screen is still up. Not persisted: it shows on every launch. */
export const useSplash = create<SplashState>()((set) => ({
  done: false,
  finish: () => set({ done: true }),
}));
