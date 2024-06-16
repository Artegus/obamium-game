import { FC, useEffect } from 'react'
import { PointerLockControls, Stars } from '@react-three/drei'
import { Physics } from '@react-three/rapier'
import { Ground } from './scene/Ground'
import { Player } from './Player'
import { Box } from './components/RigidElements/Box'
import { useFrame, useThree } from '@react-three/fiber'
import { update } from '@tweenjs/tween.js'
import { usePointerLockControlsStore } from './stores/pointerLockControlsStore'
import { useGlobalGameEvents } from './hooks/useGlobalGameEvents'

type ObamiumGameProps = {

}

const shadowOffset = 50;

export const ObamiumGame: FC<ObamiumGameProps> = ({ }) => {

    const unlock = usePointerLockControlsStore((store) => store.unlock)
    const lock = usePointerLockControlsStore(store => store.lock);

    const { camera } = useThree();

    useEffect(() => {
        camera.rotation.set(0, 0, 0);
    }, [])

    useGlobalGameEvents();

    useFrame(() => {
        update();
    });

    return (
        <>
            <PointerLockControls
                selector='#start-game'
                onUnlock={() => { unlock() }}
                onLock={() => { lock() }}
            />
            <Stars speed={0.7} fade depth={10} />
            <ambientLight intensity={1.5} />
            <directionalLight
                castShadow
                intensity={1.5}
                shadow-mapSize={4096}
                shadow-camera-top={shadowOffset}
                shadow-camera-bottom={-shadowOffset}
                shadow-camera-left={shadowOffset}
                shadow-camera-right={-shadowOffset}
                position={[0, 100, 0]}
            />
            <Physics gravity={[0, -20, 0]}>
                <Box />
                <Player />
                <Ground />
            </Physics>
        </>
    )
}
