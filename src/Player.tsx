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


export const Player: FC<PlayerProps> = ({ }) => {
    const playerRef = useRef<RapierRigidBody>(null); 
    const { backward } = usePersonControls();


    useFrame((state) => {
        if (!playerRef.current) return;

        const velocity = playerRef.current.linvel();

    });

    
    return (
        <RigidBody position={[0, 1, -2]} ref={playerRef} mass={1} lockRotations >
            <mesh>
                <capsuleGeometry args={[0.5, 0.5]} />
            </mesh>
        </RigidBody>
    )
}
