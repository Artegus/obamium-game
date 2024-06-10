import { devtools } from "zustand/middleware";
import { WeaponType, getWeaponDefinition } from "../components/Guns/weapons";
import { create } from "zustand";

type WeaponState = {
	ammo: number;
};

interface WeaponsState {
	weaponSelected: WeaponType;
	isSwitchingWeapon: boolean;
	weapons: Record<WeaponType, WeaponState>;
}

interface WeaponsActions {
	getWeapon: () => WeaponState;
	hasAmmo: () => boolean;
	decreaseRound: () => void;
	reload: () => void;
	switchWeapon: (weapon: WeaponType) => void;
}

type WeaponsStore = WeaponsState & WeaponsActions;

const INITIAL_WEAPONS_STATE: Record<WeaponType, WeaponState> = {
	Ak: {
		ammo: getWeaponDefinition("Ak").capacity,
	},
	Pistol: {
		ammo: getWeaponDefinition("Pistol").capacity,
	},
}

export const useWeaponsStore = create<WeaponsStore>()(
	devtools((set, get) => ({
		isSwitchingWeapon: false,
		weaponSelected: 'Ak',
		weapons: INITIAL_WEAPONS_STATE,
		decreaseRound: () => {
			const { weaponSelected: currentWeaponId, weapons } = get();
			const weapon = getWeaponSelected(weapons, currentWeaponId);

			if (weapon.ammo > 0) {
				const newAmmo = weapon.ammo - 1;
				set((state) => ({
					...state,
					weapons: {
						...state.weapons,
						[currentWeaponId]: {
							ammo: newAmmo,
						},
					}
				}));
			}
		},
		reload: () => {
			const { weaponSelected: currentWeaponId, weapons } = get();
			
			const capacity = getWeaponDefinition(currentWeaponId).capacity;
			const weapon = getWeaponSelected(weapons, currentWeaponId);


			if (weapon.ammo !== capacity) {
				set((state) => ({
					...state,
					weapons: {
						...state.weapons,
						[currentWeaponId]: {
							ammo: capacity,
						},
					}
				}));
			}
		},
		switchWeapon: (weaponSelected) => {
			set((state) => ({
				...state,
				weaponSelected: weaponSelected,
			}));
		},
		getWeapon: () => {
			const {weaponSelected, weapons} = get();
			return getWeaponSelected(weapons, weaponSelected);
		},
		hasAmmo: () => {
			return get().getWeapon().ammo > 0
		}
	}))
);

const getWeaponSelected =(weapons: Record<WeaponType, WeaponState>, weaponKey: WeaponType): WeaponState => {
	return weapons[weaponKey];
}