import { FC } from 'react'
import { useGameActivityStore } from '../stores/gameActivityStore';
import { usePointerLockControlsStore } from '../stores/pointerLockControlsStore';
import { GameUI } from './GameUI';

type GameUISwitcherProps = {}

type GameUIStopped = {
    isLoadingPointerLock: boolean,
}

const IdleUI: FC<GameUIStopped> = ({ isLoadingPointerLock }) => {
    return (
        <div id='game-mask-wait-interaction'>
            {!isLoadingPointerLock ? <button id='start-game'>Start game</button> : <p>loading...</p>}
        </div>
    )
}

const PauseUI: FC<GameUIStopped> = ({ isLoadingPointerLock }) => {
    return (
        <div id='game-mask-wait-interaction'>
            {!isLoadingPointerLock ? <button id='start-game'>Continue</button> : <p>saving...</p>}
        </div>
    )
}


export const GameUISwitcher: FC<GameUISwitcherProps> = () => {
    const gameActivityState = useGameActivityStore(state => state.state);
    const isLoadingPointerLock = usePointerLockControlsStore(state => state.isLoadingPointerLock);

    switch (gameActivityState) {
        case 'idle':
            return <IdleUI isLoadingPointerLock={isLoadingPointerLock} />;
        case 'pause':
            return <PauseUI isLoadingPointerLock={isLoadingPointerLock} />;
        case 'running':
            return <GameUI />;
        default:
            return null;
    }
}
