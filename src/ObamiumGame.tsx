import { PointerLockControls, Stars } from '@react-three/drei'
import { FC } from 'react'
import { Ground } from './scene/Ground'
import { Physics, RigidBody } from '@react-three/rapier'
import { Player } from './Player'
import { usePointerLockContext } from './hooks/usePointerLockContext'

type ObamiumGameProps = {

}

export const ObamiumGame: FC<ObamiumGameProps> = ({ }) => {

    const { pointerLockControlsRef, unlockPointer } = usePointerLockContext();

    return (
        <>
            <PointerLockControls ref={pointerLockControlsRef} selector='#start-game' onUnlock={(e) => { unlockPointer() }} />
            <Stars />
            <ambientLight intensity={1.5} />
            <Physics gravity={[0, -20, 0]}>
                <RigidBody>
                    <mesh position={[0, 0, 0]}><boxGeometry /></mesh>
                </RigidBody>
                <Player />
                <Ground />
            </Physics>
        </>
    )
}
