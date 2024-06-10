import { useFrame } from '@react-three/fiber';
import { RapierRigidBody, RigidBody, useRapier } from '@react-three/rapier'
import { FC, useEffect, useRef, useState } from 'react'
import { Group, Object3DEventMap, Vector3 } from 'three';
import { Ray } from '@dimforge/rapier3d-compat';
import { Weapon } from './components/Guns/Weapon';
import { Easing, Tween } from '@tweenjs/tween.js';
import { usePersonMovementStore } from './stores/personMovementStore';
import { getWeaponDefinition } from './components/Guns/weapons';
import { useWeaponsStore } from './stores/weaponsStore';

type PlayerProps = {}

const MOVE_SPEED = 4;
const DIRECTION = new Vector3();
const FRONT_VECTOR = new Vector3();
const SIDE_VECTOR = new Vector3();
const ROTATION = new Vector3();

const getFrontDirection = (forward: boolean, backward: boolean): number => {
    if ((backward && forward) || (!backward && !forward)) return 0;
    if (forward) return -1;
    else return 1;
}

const getSideDirection = (left: boolean, right: boolean) => {
    if ((left && right) || (!right && !left)) return 0;
    if (right) return -1;
    else return 1;
}

export const Player: FC<PlayerProps> = ({ }) => {

    const weaponSelected = useWeaponsStore(state => state.weaponSelected);
    const { backward, forward, left, right, jump } = usePersonMovementStore(state => state.movement);
    const rapier = useRapier();

    const playerRef = useRef<RapierRigidBody>(null);

    const objectInHandRef = useRef<Group<Object3DEventMap>>(null);

    const swayingObjectRef = useRef<Group<Object3DEventMap>>(null);
    const [swayingAnimation, setSwayingAnimation] = useState<Tween<Vector3> | null>(null);
    const [swayingBackAnimation, setSwayingBackAnimation] = useState<Tween<Vector3> | null>(null);
    const [isSwayingAnimationFinished, setIsSwayingAnimationFinished] = useState<boolean>(true);

    const doJump = (playerRef: RapierRigidBody) => {
        playerRef.setLinvel({ x: 0, y: 8, z: 0 }, true);
    }

    const initSwayingObjectAnimation = () => {
        const currentPosition = new Vector3(0, 0, 0);
        const initialPosition = new Vector3(0, 0, 0);
        const newPosition = new Vector3(0, -0.02, 0);
        const animationDuration = 450;
        const easing = Easing.Quadratic.Out;

        const twSwayingAnimation = new Tween(currentPosition)
            .to(newPosition, animationDuration)
            .easing(easing)
            .onUpdate(() => {
                swayingObjectRef.current?.position.copy(currentPosition);
            });

        const twSwayingBackAnimation = new Tween(currentPosition)
            .to(initialPosition, animationDuration)
            .easing(easing)
            .onUpdate(() => {
                swayingObjectRef.current?.position.copy(currentPosition);
            })
            .onComplete(() => {
                setIsSwayingAnimationFinished(true);
            });

        twSwayingAnimation.chain(twSwayingBackAnimation);

        setSwayingAnimation(twSwayingAnimation);
        setSwayingBackAnimation(twSwayingBackAnimation);
    }

    useFrame((state) => {
        if (!playerRef.current) return;
        const playerRigidBody = playerRef.current;
        const velocity = playerRigidBody.linvel();

        // Movement
        FRONT_VECTOR.set(0, 0, getFrontDirection(forward, backward));
        SIDE_VECTOR.set(getSideDirection(left, right), 0, 0);
        DIRECTION.subVectors(FRONT_VECTOR, SIDE_VECTOR).normalize().multiplyScalar(MOVE_SPEED).applyEuler(state.camera.rotation);
        playerRigidBody.setLinvel({ x: DIRECTION.x, y: velocity.y, z: DIRECTION.z }, true);

        // jumping
        const world = rapier.world;
        const ray = world.castRay(new Ray(playerRef.current.translation(), { x: 0, y: -1, z: 0 }), 1, false);

        if (ray) {
            const grounded = ray.collider && Math.abs(ray.toi) < 1;
            if (jump && grounded) doJump(playerRigidBody);
        }

        const { x, y, z } = playerRigidBody.translation();
        state.camera.position.set(x, y, z);

        // copy the vision of the camera 
        objectInHandRef.current?.rotation.copy(state.camera.rotation);
        objectInHandRef.current?.position.copy(state.camera.position).add(state.camera.getWorldDirection(ROTATION));

        const isMoving = DIRECTION.length() > 0;

        if (isMoving && isSwayingAnimationFinished) {
            setIsSwayingAnimationFinished(false);
            if (swayingAnimation) {
                swayingAnimation.start();
            }
        }
    });

    useEffect(() => {
        initSwayingObjectAnimation();
    }, []);

    return (
        <>
            <RigidBody position={[0, 0, -1]} ref={playerRef} mass={1} lockRotations >
                <mesh castShadow>
                    <capsuleGeometry args={[0.75, 0.5]} />
                </mesh>
            </RigidBody>
            <group ref={objectInHandRef} >
                <group ref={swayingObjectRef} >
                    <Weapon position={[0.3, -0.15, 0.35]} scale={0.3} currentWeaponSelected={getWeaponDefinition(weaponSelected)} />
                </group>
            </group>
        </>
    )
}
