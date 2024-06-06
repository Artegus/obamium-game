import { useEffect, useState } from "react";
import { usePointerLockControlsStore } from "../stores/pointerLockControlsStore";

type KeyMove = "KeyW" | "KeyA" | "KeyS" | "KeyD" | "Space" | 'ShiftLeft';
interface PersonMovement {
	forward: boolean;
	backward: boolean;
	left: boolean;
	right: boolean;
	jump: boolean;
	crouch: boolean;
}

type KeysPersonMovement = keyof PersonMovement;
const DEFAULT_PERSON_MOVEMENT: PersonMovement = {
    backward: false,
    forward: false,
    jump: false,
    left: false,
    right: false,
	crouch: false,
};
const KEYS = new Map<KeyMove, KeysPersonMovement>();
KEYS.set('KeyW', 'forward');
KEYS.set('KeyS', 'backward');
KEYS.set('KeyA', 'left');
KEYS.set('KeyD', 'right');
KEYS.set('Space', 'jump');
KEYS.set('ShiftLeft', 'crouch');

const moveFieldByKey = (key: KeyMove): KeysPersonMovement => {
    if (KEYS.has(key)) {
        return KEYS.get(key)!;
    } else {
        throw new Error('The key doesn\'t exists');
    }
}

export const usePersonControls = () => {

	const isLocked = usePointerLockControlsStore(state => state.isLocked);

	const [isShooting, setIsShooting] = useState<boolean>();
	const [movement, setMovement] = useState<PersonMovement>(
		DEFAULT_PERSON_MOVEMENT
	);

    const setMovementStatus = (code: KeysPersonMovement, status: boolean) => {
        setMovement((prevStatus) => ({ ...prevStatus, [code]: status }));
    }

	useEffect(() => {
		console.log('Ejecutado');
		const handleMouseDown = (e: MouseEvent): void => {
            e.preventDefault();
            console.log('start shooting')
            setIsShooting(true);
        }

        const handleMouseUp = (e: MouseEvent): void => {
            e.preventDefault();
            console.log('stop shooting')
            setIsShooting(false);
        }

		const handleKeyDown = (e: KeyboardEvent) => {
			const code = e.code as KeyMove;
			if (KEYS.has(code)) {
				setMovementStatus(moveFieldByKey(code), true);
			}
		};
	
		const handleKeyUp = (e: KeyboardEvent) => {
			const code = e.code as KeyMove;
			if (KEYS.has(code)) {
				setMovementStatus(moveFieldByKey(code), false);
			}
		};
		
		if (isLocked) {
			console.log('registro eventos')
			document.addEventListener("keyup", handleKeyUp);
			document.addEventListener("keydown", handleKeyDown);
			document.addEventListener('mousedown', handleMouseDown);
            document.addEventListener('mouseup', handleMouseUp);
		} else {
			console.log('no registro eventos')
		}

		return () => {
			console.log('componente desmontado')
			document.removeEventListener("keyup", handleKeyUp);
			document.removeEventListener("keydown", handleKeyDown);
		};
	}, [isLocked]);

	return {
		movement,
		isShooting
	};
};
