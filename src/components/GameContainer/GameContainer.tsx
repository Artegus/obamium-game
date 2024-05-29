import { FC, useEffect, useState } from 'react'
import { CanvasContainer } from '../../CanvasContainer';
import { ObamiumGame } from '../../ObamiumGame';
import { usePointerLockContext } from '../../hooks/usePointerLockContext';
import { Vector3 } from 'three';

const CAMERA_SETTINGS = { fov: 45, position: new Vector3(0, 5, 0) };
type GameContentProps = {}

const TIME_SHUTDOWN = 2000;

export const GameContainer: FC<GameContentProps> = ({ }) => {

    const { gameState, lockPointer, isLocked, isLoadingPointerLock} = usePointerLockContext();
/*     const [buttonVisible, setButtonVisible] = useState<boolean>(false);
 */
    /* useEffect(() => {
        if (gameState === 'pause' || gameState === 'idle') {
            setTimeout(() => {
                console.log('executed');
                setButtonVisible(!isLocked);
            }, TIME_SHUTDOWN);
        }
    }, [gameState]) */

    return (
        <div id='game' >
            {gameState === 'idle' && <div id='game-mask-wait-interaction'>
                {!isLoadingPointerLock ? <button id='start-game' onClick={lockPointer}>Start game</button> : <p>loading...</p>}
            </div>
            }
            {gameState === 'pause' && <div id='game-mask-wait-interaction'>
                {!isLoadingPointerLock ? <button id='start-game' onClick={lockPointer}>Continue</button> : <p>wait...</p>}
            </div>
            }
            <div id='aim' ></div>
            <CanvasContainer camera={{ ...CAMERA_SETTINGS }} >
                <ObamiumGame />
            </CanvasContainer>
        </div>
    )
}
