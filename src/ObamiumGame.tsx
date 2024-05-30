import { FC } from 'react'
import { PointerLockControls, Stars } from '@react-three/drei'
import { Physics } from '@react-three/rapier'
import { Ground } from './scene/Ground'
import { Player } from './Player'
import { usePointerLockContext } from './hooks/usePointerLockContext'
import { Box } from './components/RigidElements/Box'

type ObamiumGameProps = {

}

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
            <Physics gravity={[0, -20, 0]}>
                <Box />
                <Player />
                <Ground />
            </Physics>
        </>
    )
}
