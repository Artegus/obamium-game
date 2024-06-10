import { FC } from 'react'
import { CanvasContainer } from '../../CanvasContainer';
import { ObamiumGame } from '../../ObamiumGame';
import { usePointerLockControlsStore } from '../../stores/pointerLockControlsStore';
import { useGameActivityStore } from '../../stores/gameActivityStore';
import { GameUISwitcher } from '../../ui/GameUISwitcher';
import { CAMERA_SETTINGS } from '../../config/camera';


type GameContentProps = {}

export const GameContainer: FC<GameContentProps> = ({ }) => {

    const isLoadingPointerLock = usePointerLockControlsStore(state => state.isLoadingPointerLock);
    const gameActivityState = useGameActivityStore(state => state.state);

    return (
        <div id='game' >
            <GameUISwitcher isLoadingPointerLock={isLoadingPointerLock} gameActivityState={gameActivityState} />
            <CanvasContainer camera={{ ...CAMERA_SETTINGS }} >
                <ObamiumGame />
            </CanvasContainer>
        </div>
    )
}
