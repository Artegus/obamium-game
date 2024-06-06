import { GroupProps, useFrame } from '@react-three/fiber';
import { FC, useEffect, useRef, useState } from 'react'
import { AkModel } from './Ak47Model';
import { Easing, Tween } from '@tweenjs/tween.js';
import { Group, Object3DEventMap, Vector3 } from 'three';
import { usePersonMovementStore } from '../../stores/personMovementStore';

type Ak47WeaponProps = {

} & GroupProps;

const RECOIL_AMOUNT = 0.03;
const RECOIL_DURATION = 50;
const EASING = Easing.Quadratic.Out;

export const Weapon: FC<Ak47WeaponProps> = (props) => {

    const isShooting = usePersonMovementStore(state => state.isShotting);

    const [recoilAnimation, setRecoilAnimation] = useState<Tween<Vector3>>();
    const [isRecoilAnimationFinished, setIsRecoilAnimationFinished] = useState<boolean>();
    const weaponRef = useRef<Group<Object3DEventMap>>(null);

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

    const startShooting = () => {
        if (recoilAnimation) {
            recoilAnimation.start();
        }
    }
/* 
    useEffect(() => {
        const handleMouseDown = (e: MouseEvent): void => {
            e.preventDefault();
            console.log('start shooting')
            setIsShooting(true);
        }

        const handleMouseUp = (e: MouseEvent): void => {
            e.preventDefault();
            console.log('stop shooting')
            setIsShooting(false);
        }

        if (isLocked) {
            console.log('hi')
            document.addEventListener('mousedown', handleMouseDown);
            document.addEventListener('mouseup', handleMouseUp);
        } else {
            console.log('nunca agrego los eventos')
        }

        return () => {
            document.removeEventListener("mousedown", handleMouseDown);
			document.removeEventListener("mouseup", handleMouseUp);
        }
    }, []); */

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
                <AkModel />
            </group>
        </group>
    )
}
