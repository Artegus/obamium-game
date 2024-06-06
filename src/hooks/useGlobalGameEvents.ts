import { useEffect, useRef } from "react";
import { useGameActivityStore } from "../stores/gameActivityStore";
import { KeyMove, usePersonMovementStore } from "../stores/personMovementStore";

export const useGlobalGameEvents = () => {
	const updateMovement = usePersonMovementStore(
		state => state.updateMovement
	);
	const state = useGameActivityStore(state => state.state);
	const eventsRegistered = useRef<boolean>(false);

	useEffect(() => {
        console.log('Ejecutado el efecto para iniciar eventos');
		const handleKeyDown = (e: KeyboardEvent) => {
			const code = e.code as KeyMove;
			updateMovement(code, true);
		};

		const handleKeyUp = (e: KeyboardEvent) => {
			const code = e.code as KeyMove;
			updateMovement(code, false);
		};

		if (state === "running" && !eventsRegistered.current) {
            eventsRegistered.current = true;
			document.addEventListener("keyup", handleKeyUp);
			document.addEventListener("keydown", handleKeyDown);
        }

		return () => {
            if (eventsRegistered.current) {
                eventsRegistered.current = false;
                document.removeEventListener("keyup", handleKeyUp);
                document.removeEventListener("keydown", handleKeyDown);
            }
		};
	}, [state]);
};
