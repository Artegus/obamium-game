import { FC } from 'react'
import { GamePlayState } from '../stores/gameActivityStore';
import { GameUI } from './GameUI';

type GameUISwitcherProps = {
    isLoadingPointerLock: boolean,
    gameActivityState: GamePlayState;
}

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

export const GameUISwitcher: FC<GameUISwitcherProps> = ({ 
    gameActivityState, isLoadingPointerLock
}) => {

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
