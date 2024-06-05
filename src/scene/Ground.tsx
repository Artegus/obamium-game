import { useTexture } from '@react-three/drei';
import { Euler as EulerFiber } from '@react-three/fiber'
import { FC } from 'react'
import { Euler, RepeatWrapping, Vector2 } from 'three'
import floor from '../assets/NPJfZXG.png'
import { CuboidCollider, RigidBody } from '@react-three/rapier';

type GroundProps = {

}

const rotation: EulerFiber = new Euler(-Math.PI / 2);

export const Ground: FC<GroundProps> = ({ }) => {

    const texture = useTexture(floor);
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat = new Vector2(10, 10);

    return (
        <RigidBody type='fixed' colliders={false}  >
            <mesh receiveShadow position={[0, 0, 0]} rotation={rotation} >
                <planeGeometry args={[500, 500]} />
                <meshStandardMaterial color='gray' map={texture} />
            </mesh>
            <CuboidCollider args={[500, 2, 500]} position={[0, -2, 0]} />
        </RigidBody>
    )
}
