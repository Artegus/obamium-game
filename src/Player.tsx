import { useFrame } from '@react-three/fiber';
import { RapierRigidBody, RigidBody } from '@react-three/rapier'
import { ComponentProps, FC, useRef, useState } from 'react'
import { usePersonControls } from './hooks/usePersonControls';
import { Vector3 } from 'three';

type PlayerProps = {}

const MOVE_SPEED = 3;
const DIRECTION = new Vector3();
const FRONT_VECTOR = new Vector3();
const SIDE_VECTOR = new Vector3();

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
    const playerRef = useRef<RapierRigidBody>(null); 
    const { backward, forward, left, right } = usePersonControls();


    useFrame((state) => {
        if (!playerRef.current) return;
        const velocity = playerRef.current.linvel();

        FRONT_VECTOR.set(0, 0, getFrontDirection(forward, backward));
        SIDE_VECTOR.set(getSideDirection(left, right), 0, 0);
        DIRECTION.subVectors(FRONT_VECTOR, SIDE_VECTOR).normalize().multiplyScalar(MOVE_SPEED);

        playerRef.current.setLinvel({ x: DIRECTION.x, y: velocity.y, z: DIRECTION.z }, true);
    });

    
    return (
        <RigidBody position={[0, 1, -2]} ref={playerRef} mass={1} lockRotations >
            <mesh>
                <capsuleGeometry args={[0.5, 0.5]} />
            </mesh>
        </RigidBody>
    )
}
