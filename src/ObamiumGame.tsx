import { FC } from 'react'
import { PointerLockControls, Stars } from '@react-three/drei'
import { Physics } from '@react-three/rapier'
import { Ground } from './scene/Ground'
import { Player } from './Player'
import { usePointerLockContext } from './hooks/usePointerLockContext'
import { Box } from './components/RigidElements/Box'
import { AkModel } from './components/Guns/Ak47Model'
import { Vector3 } from 'three'

type ObamiumGameProps = {

}

const shadowOffset = 50;

export const ObamiumGame: FC<ObamiumGameProps> = ({ }) => {

    const { pointerLockControlsRef, unlockPointer } = usePointerLockContext();

    return (
        <>
            <PointerLockControls
                ref={pointerLockControlsRef}
                selector='#start-game'
                onUnlock={() => { unlockPointer() }}
            />
            <Stars />
            <ambientLight intensity={1.5} />
            <directionalLight
                castShadow
                intensity={1.5}
                shadow-mapSize={4096}
                shadow-camera-top={shadowOffset}
                shadow-camera-bottom={-shadowOffset}
                shadow-camera-left={shadowOffset}
                shadow-camera-right={-shadowOffset}
                position={[100, 100, 0]}
            />
            <Physics gravity={[0, -20, 0]}>
                <Box />
                <Player />
                <Ground />
            </Physics>
            <group position={[3, 1, -2]} >
                <AkModel />
            </group>
        </>
    )
}
