import { useEffect, useRef } from "react";
import { useGameActivityStore } from "../stores/gameActivityStore";
import { KeyMove, MouseButtonDic, usePersonMovementStore } from "../stores/personMovementStore";

export const useGlobalGameEvents = () => {
	const updateMovement = usePersonMovementStore(
		(state) => state.updateMovement
	);
	const { startShooting, stopShooting } = usePersonMovementStore(
		(state) => state.shootActions
	);
	const state = useGameActivityStore((state) => state.state);
	const eventsRegistered = useRef<boolean>(false);

	useEffect(() => {
		const handleKeyDown = (e: KeyboardEvent) => {
			const code = e.code as KeyMove;
			updateMovement(code, true);
		};

		const handleKeyUp = (e: KeyboardEvent) => {
			const code = e.code as KeyMove;
			updateMovement(code, false);
		};

		const handleMouseDown = (e: MouseEvent): void => {
			e.preventDefault();
			if (e.button === MouseButtonDic.Right) {
				startShooting();
			} 
		};

		const handleMouseUp = (e: MouseEvent): void => {
			e.preventDefault();
			if (e.button === MouseButtonDic.Right) {
				stopShooting();
			}
		};

		if (state === "running" && !eventsRegistered.current) {
			eventsRegistered.current = true;
			document.addEventListener("keyup", handleKeyUp);
			document.addEventListener("keydown", handleKeyDown);
			document.addEventListener("mousedown", handleMouseDown);
			document.addEventListener("mouseup", handleMouseUp);
		}

		return () => {
			if (eventsRegistered.current) {
				eventsRegistered.current = false;
				document.removeEventListener("keyup", handleKeyUp);
				document.removeEventListener("keydown", handleKeyDown);
				document.removeEventListener("mousedown", handleMouseDown);
				document.removeEventListener("mouseup", handleMouseUp);
			}
		};
	}, [state]);
};
