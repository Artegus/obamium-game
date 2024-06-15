import { FC } from "react";
import { RifleModel } from "./RifleModel";
import { Vector3 } from "three";
import { PistolModel } from "./PistolModel";

export interface WeaponAsset {
    shotAudio: {
        url: string;
    };
    recoil: {
        amount: number;
        duration: number;
    },
    capacity: number;
    reloadingAmmo: {
        audioUrl: string;
        cooldown: number;
    },
    flashShootTexture: {
        url: string;
        position: Vector3;
        scale: Vector3;
    };
    cooldownShot: number;
    Model: FC;
}

export type WeaponType = 'Ak' | 'Pistol';

const RifleAsset: WeaponAsset = {
    shotAudio: {
        url: '/assets/audio/laser-gun-shot.wav'
    },
    cooldownShot: 150,
    flashShootTexture: {
        url: '/assets/pics/flash_shoot.png',
        position: new Vector3(0.5, 0, -1.5),
        scale: new Vector3(1, 1, 0)
    },
    reloadingAmmo: {
        audioUrl: '/assets/audio/reload_weapon_rifle.wav',
        cooldown: 2000
    },
    recoil: {
        amount: 0.03,
        duration: 50
    },
    capacity: 30,
    Model: RifleModel,
}

const PistolAsset: WeaponAsset = {
    shotAudio: {
        url: '/assets/audio/laser-gun-shot-simple.mp3'
    },
    cooldownShot: 300,
    flashShootTexture: {
        url: '/assets/pics/flash_shoot.png',
        position: new Vector3(0.55, -0.05, -1),
        scale: new Vector3(0.6, 0.6, 0)
    },
    reloadingAmmo: {
        audioUrl: '/assets/audio/reload_weapon_rifle.wav',
        cooldown: 1500
    },
    recoil: {
        amount: 0.03,
        duration: 100
    },
    capacity: 15,
    Model: PistolModel,
}

const WeaponsDic: Record<WeaponType, WeaponAsset> = {
    Ak: RifleAsset,
    Pistol: PistolAsset
}

export const getWeaponDefinition = (weapon: WeaponType) => {
    return WeaponsDic[weapon];
}