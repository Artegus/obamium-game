import { create } from "zustand";
import { useGameActivityStore } from "./gameActivityStore";
import { devtools } from "zustand/middleware";

const TIME_SHUTDOWN_POINTER = 900;

interface PointerLockControlsState {
	isLocked: boolean;
	isLoadingPointerLock: boolean;
}

interface PointerLockControlsActions {
	lock: () => void;
	unlock: () => void;
}

type PointerLockControlsStore = PointerLockControlsActions &
	PointerLockControlsState;

type SetStatePointerLockControls = typeof usePointerLockControlsStore['setState'];

export const usePointerLockControlsStore = create<PointerLockControlsStore>()(
	devtools((set) => ({
		isLocked: false,
		isLoadingPointerLock: false,
		lock: () => {
            const gameActivityStore = useGameActivityStore.getState();
            set(() => ({ isLocked: true }), false, 'LOCK_POINTER');
            if (gameActivityStore.isGameStarted) {
                gameActivityStore.resume();
            } else {
                gameActivityStore.start();
            }
		},
		unlock: () => {
            useGameActivityStore.getState().pause();
            set(() => ({ 
                isLocked: false,
                isLoadingPointerLock: true
            }), false, 'UNLOCK_POINTER');
            waitUntilShutdownFinish(set);
        },
	}))
);

const waitUntilShutdownFinish = (set: SetStatePointerLockControls) => {
    setTimeout(() => {
        set(() => ({ isLoadingPointerLock: false }), false, 'SHUTDOWN_POINTER_FINISHED')
    }, TIME_SHUTDOWN_POINTER)
}