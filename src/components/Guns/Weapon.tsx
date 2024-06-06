import { GroupProps, useFrame } from '@react-three/fiber';
import { FC, useEffect, useRef, useState } from 'react'
import { AkModel } from './Ak47Model';
import { Easing, Tween } from '@tweenjs/tween.js';
import { Group, Object3DEventMap, Vector3 } from 'three';
import { usePointerLockControlsStore } from '../../stores/pointerLockControlsStore';

type Ak47WeaponProps = {

} & GroupProps;

const RECOIL_AMOUNT = 0.03;
const RECOIL_DURATION = 100;
const EASING = Easing.Quadratic.Out;

export const Weapon: FC<Ak47WeaponProps> = (props) => {

    const isLocked = usePointerLockControlsStore(state => state.isLocked);

    const [recoilAnimation, setRecoilAnimation] = useState<Tween<Vector3>>();
    const [recoilBackAnimation, setRecoilBackAnimation] = useState<Tween<Vector3>>();
    const [isShooting, setIsShooting] = useState(false);
    const weaponRef = useRef<Group<Object3DEventMap>>(null);

    const generateRecoilOffset = () => {
        return new Vector3(
            Math.random() * RECOIL_AMOUNT,
            Math.random() * RECOIL_AMOUNT,
            Math.random() * RECOIL_AMOUNT,
        )
    }

    const generateNewPositionOfRecoil = (currentPosition: Vector3) => {
        const recoilOffset = generateRecoilOffset();
        return currentPosition.clone().add(recoilOffset);
    }

    const initRecoilAnimation = () => {
        const currentPosition = new Vector3(0, 0, 0);
        const initialPosition = new Vector3(0, 0, 0);
        const newPosition = generateNewPositionOfRecoil(currentPosition);

        const twRecoilAnimation = new Tween(currentPosition)
            .to(newPosition, RECOIL_DURATION)
            .easing(EASING)
            .onUpdate(() => {
                weaponRef.current?.position.copy(currentPosition);
            });

        const twRecoilBackAnimation = new Tween(currentPosition)
            .to(initialPosition, RECOIL_DURATION)
            .easing(EASING)
            .onUpdate(() => {
                weaponRef.current?.position.copy(currentPosition);
            });

        twRecoilAnimation.chain(twRecoilBackAnimation);

        setRecoilAnimation(twRecoilAnimation);
        setRecoilBackAnimation(twRecoilBackAnimation);
    }

    const startShooting = () => {
        if (recoilAnimation) {
            recoilAnimation.start();
        }
    }

    useEffect(() => {
        const handleMouseDown = (e: MouseEvent): void => {
            e.preventDefault();
            setIsShooting(true);
        }

        const handleMouseUp = (e: MouseEvent): void => {
            e.preventDefault();
            setIsShooting(false);
        }

        if (isLocked) {
            document.addEventListener('mousedown', handleMouseDown);

            document.addEventListener('mouseup', handleMouseUp);
        }

        return () => {
            document.removeEventListener("mousedown", handleMouseDown);
			document.removeEventListener("mouseup", handleMouseUp);
        }
    })

    useEffect(() => {
        initRecoilAnimation();

        if (isShooting) {
            startShooting();
        }
    }, [isShooting]);

    useFrame(() => {
        if (isShooting) {
            startShooting();
        }
    });

    return (
        <group {...props} >
            <group ref={weaponRef} >
                <AkModel />
            </group>
        </group>
    )
}
