import { RigidBody } from '@react-three/rapier'
import { FC } from 'react'

type BoxProps = {}

export const Box: FC<BoxProps> = ({ }) => {
    return (
        <RigidBody>
            <mesh position={[0, 0, -5]}><boxGeometry /></mesh>
        </RigidBody>
    )
}
