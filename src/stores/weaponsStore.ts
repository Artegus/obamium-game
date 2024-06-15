import { devtools } from "zustand/middleware";
import { WeaponType, getWeaponDefinition } from "../components/Guns/weapons";
import { create } from "zustand";
import { delay } from "../lib/time";
import { ReloadEventEmmiter } from "./events/ReloadEventEmitter";

type WeaponState = {
	ammo: number;
	capacity: number;
	reloadCooldown: number;
};

type ReloadStatus = 'IDLE' | 'START_RELOADING' | 'RELOADING' | 'INTERRUPTED_RELOADING';

interface WeaponsState {
	weaponSelected: WeaponType;
	isShooting: boolean;
	reloadingStatus: ReloadStatus;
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
	switchWeapon: (weapon: WeaponType) => Promise<void>;
}


type WeaponsStore = WeaponsState & WeaponsActions;

const rifle = getWeaponDefinition("Ak");
const pistol = getWeaponDefinition('Pistol');

const INITIAL_WEAPONS_STATE: Record<WeaponType, WeaponState> = {
	Ak: {
		ammo: rifle.capacity,
		capacity: rifle.capacity,
		reloadCooldown: rifle.reloadingAmmo.cooldown
	},
	Pistol: {
		ammo: pistol.capacity,
		capacity: pistol.capacity,
		reloadCooldown: pistol.reloadingAmmo.cooldown
	},
}

const reloadEventEmmiter = new ReloadEventEmmiter();

export const useWeaponsStore = create<WeaponsStore>()(
	devtools((set, get) => ({
		isSwitchingWeapon: false,
		isShooting: false,
		reloadingStatus: 'IDLE',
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
			const reloadingStatus =  get().reloadingStatus;
			const weapon = get().getWeapon();
			const noAmmo = weapon.ammo !== weapon.capacity;
			if (noAmmo && reloadingStatus === 'IDLE') {
				console.info('reloading...');
				set((state) => ({ ...state, reloadingStatus: 'START_RELOADING' }));
				await delay(100);

				set((state) => ({ ...state, reloadingStatus: 'RELOADING' }));
				await reloadWithCooldown(weapon.reloadCooldown, () => {
					set((state) => ({
						...state,
						reloadingStatus: 'IDLE',
						weapons: {
							...state.weapons,
							[currentWeaponId]: {
								...weapon,
								ammo: weapon.capacity,
							},
						}
					}));
					console.info('weapon reloaded');
				}, async () => {
					set((state) => ({ ...state, reloadingStatus: 'INTERRUPTED_RELOADING' }));
					await delay(100);
					set((state) => ({ ...state, reloadingStatus: 'IDLE' }));
				});
			}
		},
		cancelReload: () => {
			reloadEventEmmiter.emit('cancelReload');
		},
		switchWeapon: async (weaponSelected) => {
			const { 
				weaponSelected: currentWeapon, reloadingStatus, cancelReload 
			} = get();
			
			if (weaponSelected === currentWeapon) return;
			if (reloadingStatus === 'RELOADING') { cancelReload(); } 
			
			set((state) => ({ ...state, isSwitchingWeapon: true }));

			await delay(100);

			set((state) => ({
				...state,
				isSwitchingWeapon: false,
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
			const isReloading =  get().reloadingStatus;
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

const reloadWithCooldown = (time: number, onReload: () => void, onCancelReload: () => Promise<void>): Promise<void> => {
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