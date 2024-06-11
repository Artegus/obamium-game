import { FC } from "react";
import { AkModel } from "./Ak47Model";
import { RifleModel } from "./RifleModel";
import { Vector3 } from "three";

export interface WeaponAsset {
    recoil: {
        amount: number;
        duration: number;
    },
    capacity: number;
    audioUrl: string;
    flashShootTexture: {
        url: string;
        position: Vector3;
    };
    cooldownShot: number;
    Model: FC;
}

export type WeaponType = 'Ak' | 'Pistol';

const RifleAsset: WeaponAsset = {
    audioUrl: '/assets/audio/laser-gun-shot.wav',
    cooldownShot: 150,
    flashShootTexture: {
        url: '/assets/pics/flash_shoot.png',
        position: new Vector3(0.5, 0, -1.5)
    },
    recoil: {
        amount: 0.03,
        duration: 50
    },
    capacity: 30,
    Model: RifleModel,
}

const PistolAsset: WeaponAsset = {
    audioUrl: '/assets/audio/laser-gun-shot.wav',
    cooldownShot: 150,
    flashShootTexture: {
        url: '/assets/pics/flash_shoot.png',
        position: new Vector3(0, 0.05, -2)
    },
    recoil: {
        amount: 0.03,
        duration: 50
    },
    capacity: 15,
    Model: AkModel,
}

const WeaponsDic: Record<WeaponType, WeaponAsset> = {
    Ak: RifleAsset,
    Pistol: PistolAsset
}

export const getWeaponDefinition = (weapon: WeaponType) => {
    return WeaponsDic[weapon];
}