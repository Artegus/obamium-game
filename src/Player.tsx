import { useFrame } from '@react-three/fiber';
import { RapierRigidBody, RigidBody, useRapier } from '@react-three/rapier'
import { FC, useRef } from 'react'
import { usePersonControls } from './hooks/usePersonControls';
import { Vector3 } from 'three';
import { Ray } from '@dimforge/rapier3d-compat';

type PlayerProps = {}

const MOVE_SPEED = 4;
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
    const { backward, forward, left, right, jump } = usePersonControls();

    const doJump = (playerRef: RapierRigidBody) => {
        playerRef.setLinvel({ x: 0, y: 8, z: 0 }, true);
    }

    const rapier = useRapier();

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
    });

    return (
        <RigidBody position={[0, 0, -1]} ref={playerRef} mass={1} lockRotations >
            <mesh castShadow>
                <capsuleGeometry args={[0.75, 0.5]} />
            </mesh>
        </RigidBody>
    )
}
