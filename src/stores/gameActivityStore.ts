import { create } from "zustand";
import { devtools } from "zustand/middleware";

export type GamePlayState = 'running' | 'pause' | 'idle';

interface GameActivityActions {
	start: () => void;
    pause: () => void;
    resume: () => void;
    stop: () => void;
}

interface GameActivityState {
	isGameStarted: boolean;
	state: GamePlayState;
}

type GameActivityStore = GameActivityActions & GameActivityState;

export const useGameActivityStore = create<GameActivityStore>()(
	devtools((set) => ({
		state: 'idle',
		isGameStarted: false,
		start: () => set(() => ({ state: 'running', isGameStarted: true }), false, 'GAME_START'),
		pause: () => set(() => ({ state: 'pause' }), false, 'GAME_PAUSE'),
		resume: () => set(() => ({ state: 'running' }), false, 'GAME_RESUME'),
		stop: () => set(() => ({ state: 'idle' }), false, 'GAME_STOP'),
	}))
);