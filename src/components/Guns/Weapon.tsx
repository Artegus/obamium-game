import { GroupProps, useFrame, useLoader } from '@react-three/fiber';
import { FC, useEffect, useRef, useState } from 'react'
import { AkModel } from './Ak47Model';
import { Easing, Tween } from '@tweenjs/tween.js';
import { Group, Object3DEventMap, PositionalAudio as PA, TextureLoader, Vector3 } from 'three';
import { usePersonMovementStore } from '../../stores/personMovementStore';
import { PositionalAudio } from '@react-three/drei';

type Ak47WeaponProps = {

} & GroupProps;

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

const AUDIO_AK = '/assets/audio/laser-gun-shot.wav';

export const Weapon: FC<Ak47WeaponProps> = (props) => {

    const isShooting = usePersonMovementStore(state => state.isShotting);

    const [recoilAnimation, setRecoilAnimation] = useState<Tween<Vector3>>();
    const [isRecoilAnimationFinished, setIsRecoilAnimationFinished] = useState<boolean>();
    const weaponRef = useRef<Group<Object3DEventMap>>(null);
    const positionalAudioRef = useRef<PA>(null);

    const flashShootTexture = useLoader(TextureLoader, '/assets/pics/flash_shoot.png');

    const [flashShootAnimation, setFlashShootAnimation] = useState<Tween<{ opacity: number }>>();
    const [flashOpacity, setFlashOpacity] = useState<number>(0);

    const [canShoot, setCanShoot] = useState<boolean>(true);

    const enableShoot = () => setCanShoot(true);
    const disableShoot = () => setCanShoot(false);
    const cooldownShot = () => setTimeout(() => {
        enableShoot();
    }, 150);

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
            playAudio(positionalAudioRef.current!);
            recoilAnimation.start();
            flashShootAnimation.start();
            disableShoot();
            cooldownShot();
        }
    }

    useEffect(() => {
        initFlashAnimation();
    }, []);

    useEffect(() => {
        initRecoilAnimation();
    }, []);

    useEffect(() => {
        if (isShooting && isRecoilAnimationFinished) {
            startShooting();
        }
    }, [isShooting, isRecoilAnimationFinished]);

    useFrame(() => {
        if (isShooting) {
            startShooting();
        }
    });

    return (
        <group {...props} >
            <group ref={weaponRef} >
                <mesh position={[0, 0.05, -2]} scale={[1, 1, 0]}>
                    <planeGeometry attach='geometry' args={[1, 1]} />
                    <meshBasicMaterial attach='material' map={flashShootTexture} transparent={true} opacity={flashOpacity} />
                </mesh>
                <AkModel />
                <PositionalAudio url={AUDIO_AK} autoplay={false} loop={false} ref={positionalAudioRef} />
            </group>
        </group>
    )
}
