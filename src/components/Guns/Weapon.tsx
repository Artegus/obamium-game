import { FC, useEffect, useRef, useState } from 'react'
import { GroupProps, useFrame, useLoader } from '@react-three/fiber';
import { PositionalAudio } from '@react-three/drei';
import { Easing, Tween } from '@tweenjs/tween.js';
import { Group, Object3DEventMap, PositionalAudio as PA, TextureLoader, Vector3 } from 'three';

import { useWeaponsStore } from '../../stores/weaponsStore';
import { WeaponAsset } from './weapons';

type Ak47WeaponProps = {
    currentWeaponSelected: WeaponAsset
} & GroupProps;

type VolumeTween = { volume: number };

const VOLUME_RELOAD_WEAPON_CANCEL = 0.03;
const RECOIL_AMOUNT = 0.03;
const RECOIL_DURATION = 50;
const EASING = Easing.Quadratic.Out;

const generateNewPositionOfRecoil = (currentPosition: Vector3 = new Vector3(0, 0, 0)) => {
    const recoilOffset = generateRecoilOffset();
    return currentPosition.clone().add(recoilOffset);
}

const generateRecoilOffset = () => {
    return new Vector3(
        Math.random() * RECOIL_AMOUNT,
        Math.random() * RECOIL_AMOUNT,
        Math.random() * RECOIL_AMOUNT,
    )
}


export const Weapon: FC<Ak47WeaponProps> = ({
    currentWeaponSelected, ...props
}) => {

    const decreaseRound = useWeaponsStore(state => state.decreaseRound);
    const hasAmmo = useWeaponsStore(state => state.hasAmmo);
    const isSwitchingWeapon = useWeaponsStore(state => state.isSwitchingWeapon);

    const isShooting = useWeaponsStore(state => state.isShooting);
    const reloadingStatus = useWeaponsStore(state => state.reloadingStatus);

    const [twAudioFadeOut, setTwAudioFadeOut] = useState<Tween<VolumeTween>>();

    const [recoilAnimation, setRecoilAnimation] = useState<Tween<Vector3>>();
    const [isRecoilAnimationFinished, setIsRecoilAnimationFinished] = useState<boolean>();

    const weaponRef = useRef<Group<Object3DEventMap>>(null);

    const positionalAudioShotRef = useRef<PA>(null);
    const positionalAudioReloadingRef = useRef<PA>(null);

    const flashShootTexture = useLoader(TextureLoader, currentWeaponSelected.flashShootTexture.url);

    const [flashShootAnimation, setFlashShootAnimation] = useState<Tween<{ opacity: number }>>();
    const [flashOpacity, setFlashOpacity] = useState<number>(0);

    const [canShoot, setCanShoot] = useState<boolean>(true);

    const enableShoot = () => setCanShoot(true);
    const disableShoot = () => setCanShoot(false);
    const cooldownShot = () => setTimeout(() => {
        enableShoot();
    }, currentWeaponSelected.cooldownShot);

    const initFlashAnimation = () => {
        const currentFlashParams = { opacity: 0 };

        const twFlashAnimation = new Tween(currentFlashParams)
            .to({ opacity: 1 }, RECOIL_DURATION)
            .easing(EASING)
            .onUpdate(() => {
                setFlashOpacity(() => currentFlashParams.opacity);
            })
            .onComplete(() => {
                setFlashOpacity(() => 0);
            });
        setFlashShootAnimation(twFlashAnimation);
    }

    const initStopReloadingAudioFadeOut = () => {
        const INITIAL_VOLUME: VolumeTween = { volume: VOLUME_RELOAD_WEAPON_CANCEL };
        const twAudioFadeOut = new Tween<VolumeTween>(INITIAL_VOLUME)
            .to({ volume: 0 })
            .duration(500)
            .onUpdate((vol) => {
                positionalAudioReloadingRef.current?.setVolume(vol.volume);
            }).onComplete((vol) => {
                positionalAudioReloadingRef.current?.stop();
                positionalAudioReloadingRef.current?.setVolume(VOLUME_RELOAD_WEAPON_CANCEL);
                vol.volume = VOLUME_RELOAD_WEAPON_CANCEL;
            });
        setTwAudioFadeOut(twAudioFadeOut);
    }

    const initRecoilAnimation = () => {
        const currentPosition = new Vector3(0, 0, 0);
        const newPosition = generateNewPositionOfRecoil(currentPosition);
        const twRecoilAnimation = new Tween(currentPosition)
            .to(newPosition, RECOIL_DURATION)
            .easing(EASING)
            .repeat(1)
            .yoyo(true)
            .onUpdate(() => {
                weaponRef.current?.position.copy(currentPosition);
            })
            .onStart(() => {
                setIsRecoilAnimationFinished(false);
            })
            .onComplete(() => {
                setIsRecoilAnimationFinished(true);
            });

        setRecoilAnimation(twRecoilAnimation);
    }

    const playAudio = (audioSource: PA) => {
        if (audioSource.isPlaying) {
            audioSource.stop();
        }
        audioSource.play();
    }


    const startShooting = () => {
        if (recoilAnimation && flashShootAnimation && canShoot) {
            decreaseRound();
            playAudio(positionalAudioShotRef.current!);
            recoilAnimation.start();
            flashShootAnimation.start();
            disableShoot();
            cooldownShot();
        }
    }

    const startReloadingAudio = () => {
        if (positionalAudioReloadingRef.current && !positionalAudioReloadingRef.current.isPlaying) {
            positionalAudioReloadingRef.current.play()
        }
    }

    const stopReloadingAudio = () => {
        if (positionalAudioReloadingRef.current && positionalAudioReloadingRef.current.isPlaying) {
            twAudioFadeOut?.start();
        }
    }

    useEffect(() => {
        initFlashAnimation();
    }, []);

    useEffect(() => {
        initRecoilAnimation();
    }, []);

    useEffect(() => {
        initStopReloadingAudioFadeOut();
    }, []);

    useEffect(() => {
        if (positionalAudioReloadingRef.current) {
            positionalAudioReloadingRef.current.setVolume(0.03);
        }
    }, [])

    useFrame(() => {
        if (isShooting && hasAmmo()) {
            startShooting();
        }
        if (reloadingStatus === 'START_RELOADING') {
            startReloadingAudio();
        }
        if (reloadingStatus === 'INTERRUPTED_RELOADING' || isSwitchingWeapon) {
            stopReloadingAudio();
        }
    });

    return (
        <group {...props} >
            <group ref={weaponRef} >
                <mesh
                    position={currentWeaponSelected.flashShootTexture.position}
                    scale={currentWeaponSelected.flashShootTexture.scale}
                >
                    <planeGeometry attach='geometry' args={[1, 1]} />
                    <meshBasicMaterial attach='material' map={flashShootTexture} transparent={true} opacity={flashOpacity} />
                </mesh>
                {<currentWeaponSelected.Model />}
                <PositionalAudio url={currentWeaponSelected.shotAudio.url} autoplay={false} loop={false} ref={positionalAudioShotRef} />
                <PositionalAudio
                    url={currentWeaponSelected.reloadingAmmo.audioUrl}
                    autoplay={false}
                    loop={false}
                    ref={positionalAudioReloadingRef}
                />
            </group>
        </group>
    )
}
