import { devtools } from "zustand/middleware";
import { WeaponType, getWeaponDefinition } from "../components/Guns/weapons";
import { create } from "zustand";
import { EventEmitter } from "@solana/wallet-adapter-base";

type WeaponState = {
	ammo: number;
	capacity: number;
	reloadCooldown: number;
};

interface WeaponsState {
	weaponSelected: WeaponType;
	isShooting: boolean;
	isReloading: boolean;
	isSwitchingWeapon: boolean;
	weapons: Record<WeaponType, WeaponState>;
}

interface WeaponsActions {
	getWeapon: () => WeaponState;
	hasAmmo: () => boolean;
	decreaseRound: () => void;
	reload: () => Promise<void>;
	cancelReload: () => void;
	startShooting: () => void;
	stopShooting: () => void;
	switchWeapon: (weapon: WeaponType) => void;
}

type WeaponsStore = WeaponsState & WeaponsActions;

const INITIAL_WEAPONS_STATE: Record<WeaponType, WeaponState> = {
	Ak: {
		ammo: getWeaponDefinition("Ak").capacity,
		capacity: getWeaponDefinition("Ak").capacity,
		reloadCooldown: 1500
	},
	Pistol: {
		ammo: getWeaponDefinition("Pistol").capacity,
		capacity: getWeaponDefinition("Pistol").capacity,
		reloadCooldown: 1000
	},
}

const reloadEventEmmiter = new EventEmitter();

export const useWeaponsStore = create<WeaponsStore>()(
	devtools((set, get) => ({
		isSwitchingWeapon: false,
		isShooting: false,
		isReloading: false,
		weaponSelected: 'Ak',
		weapons: INITIAL_WEAPONS_STATE,
		decreaseRound: () => {
			const currentWeaponId = get().weaponSelected;
			const weapon = get().getWeapon();

			if (weapon.ammo > 0) {
				const newAmmo = weapon.ammo - 1;
				set((state) => ({
					...state,
					weapons: {
						...state.weapons,
						[currentWeaponId]: {
							...weapon,
							ammo: newAmmo,
						},
					}
				}));
			}
		},
		reload: async () => {
			const currentWeaponId = get().weaponSelected;
			const isReloading =  get().isReloading;
			const weapon = get().getWeapon();
			
			if (weapon.ammo !== weapon.capacity && !isReloading) {
				console.info('reloading...');
				set((state) => ({ ...state, isReloading: true }))
				await reloadWithCooldown(weapon.reloadCooldown, () => {
					set((state) => ({
						...state,
						isReloading: false,
						weapons: {
							...state.weapons,
							[currentWeaponId]: {
								...weapon,
								ammo: weapon.capacity,
							},
						}
					}));
					console.info('weapon reloaded');
				}, () => {
					set((state) => ({ ...state, isReloading: false }))
				});
			}
		},
		cancelReload: () => {
			reloadEventEmmiter.emit('cancelReload');
		},
		switchWeapon: (weaponSelected) => {
			if (weaponSelected === get().weaponSelected) return; 
			
			set((state) => ({
				...state,
				weaponSelected: weaponSelected,
			}));
		},
		getWeapon: () => {
			const {weaponSelected, weapons} = get();
			return weapons[weaponSelected];
		},
		hasAmmo: () => {
			return get().getWeapon().ammo > 0
		},
		startShooting: () => {
			const isReloading =  get().isReloading;
			set(() => ({ isShooting: true }));
			
			if (isReloading) {
				get().cancelReload();			
			}
		},
		stopShooting: () => {
			set(() => ({ isShooting: false })); 
		}
	}))
);

const reloadWithCooldown = (time: number, onReload: () => void, onCancelReload: () => void): Promise<void> => {
	return new Promise<void>((resolve, reject) => {
		const timeoutId = setTimeout(() => {
			onReload();
			resolve();
		}, time);

		reloadEventEmmiter.on('cancelReload', () => {
			clearTimeout(timeoutId);
			onCancelReload();
			reject();
		});
	});
}