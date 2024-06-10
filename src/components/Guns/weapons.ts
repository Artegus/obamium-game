import { FC } from "react";
import { AkModel } from "./Ak47Model";

export interface WeaponAsset {
    recoil: {
        amount: number;
        duration: number;
    },
    capacity: number;
    audioUrl: string;
    flashShootTextureUrl: string;
    cooldownShot: number;
    Model: FC;
}

export type WeaponType = 'Ak' | 'Pistol';

const Ak47Asset: WeaponAsset = {
    audioUrl: '/assets/audio/laser-gun-shot.wav',
    cooldownShot: 150,
    flashShootTextureUrl: '/assets/pics/flash_shoot.png',
    recoil: {
        amount: 0.03,
        duration: 50
    },
    capacity: 30,
    Model: AkModel,
}

const PistolAsset: WeaponAsset = {
    audioUrl: '/assets/audio/laser-gun-shot.wav',
    cooldownShot: 150,
    flashShootTextureUrl: '/assets/pics/flash_shoot.png',
    recoil: {
        amount: 0.03,
        duration: 50
    },
    capacity: 15,
    Model: AkModel,
}

const WeaponsDic: Record<WeaponType, WeaponAsset> = {
    Ak: Ak47Asset,
    Pistol: PistolAsset
}

export const getWeaponDefinition = (weapon: WeaponType) => {
    return WeaponsDic[weapon];
}