import { useEffect, useRef } from "react";
import { useGameActivityStore } from "../stores/gameActivityStore";
import { KeyMove, MouseButtonDic, usePersonMovementStore } from "../stores/personMovementStore";
import { useWeaponsStore } from "../stores/weaponsStore";

export const useGlobalGameEvents = () => {
	const updateMovement = usePersonMovementStore(
		(state) => state.updateMovement
	);
	
	const startShooting = useWeaponsStore(state => state.startShooting);
	const switchWeapon = useWeaponsStore(state => state.switchWeapon);
	const stopShooting = useWeaponsStore(state => state.stopShooting);
	const reload = useWeaponsStore(state => state.reload);

	const state = useGameActivityStore((state) => state.state);
	const eventsRegistered = useRef<boolean>(false);

	useEffect(() => {
		const handleKeyDown = async (e: KeyboardEvent) => {
			const code = e.code as KeyMove;
			updateMovement(code, true);
			if (code === 'KeyR') {
				try {
					await reload();
				} catch(e) {
					console.info('Reload canceled');
				}
			}
			if (e.code === 'Digit1') {
				await switchWeapon('Ak');
			}
			if (e.code === 'Digit2') {
				await switchWeapon('Pistol');
			}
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
