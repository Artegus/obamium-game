import { create } from "zustand";
import { devtools } from "zustand/middleware";

export type KeyMove = "KeyW" | "KeyA" | "KeyS" | "KeyD" | "Space" | 'ShiftLeft' | 'KeyR' | 'Digit1' | 'Digit2';

interface PersonMovement {
	forward: boolean;
	backward: boolean;
	left: boolean;
	right: boolean;
	jump: boolean;
	crouch: boolean;
}

type KeysPersonMovement = keyof PersonMovement;

const KEYS = new Map<KeyMove, KeysPersonMovement>();
KEYS.set('KeyW', 'forward');
KEYS.set('KeyS', 'backward');
KEYS.set('KeyA', 'left');
KEYS.set('KeyD', 'right');
KEYS.set('Space', 'jump');
KEYS.set('ShiftLeft', 'crouch');

const moveFieldByKey = (key: KeyMove): KeysPersonMovement => {
    return KEYS.get(key)!;
}

export const MouseButtonDic = {
	Right: 0,
	Middle: 1,
	Left: 2
}

interface PersonMovementState {
    movement: PersonMovement;
}

interface PersonMovementActions {
    updateMovement: (key: KeyMove, active: boolean) => void;
}

type PersonMovementStore = PersonMovementState & PersonMovementActions;

export const usePersonMovementStore = create<PersonMovementStore>()(
	devtools((set) => ({
        movement: {
            backward: false,
            crouch: false,
            forward: false,
            jump: false,
            left: false,
            right: false,
        },
        isShotting: false,
        updateMovement: (key, active) => {
            if (KEYS.has(key)) {
                const movement = moveFieldByKey(key);
                set((state) => ({ ...state, movement: { ...state.movement, [movement]: active } }));
            }
        },
    }))
);
