import { FC, PropsWithChildren, RefObject, createContext, useRef, useState } from 'react'
import { type PointerLockControls as PointerLockControlsImpl } from 'three-stdlib';

type PointerLockControlsProviderProps = {} & PropsWithChildren;

type GameState = 'running' | 'pause' | 'idle';

export interface PointerLockControlsContext {
    pointerLockControlsRef: RefObject<PointerLockControlsImpl>;
    isLocked: boolean;
    unlockPointer: () => void;
    lockPointer: () => void;
    gameState: GameState;
    isLoadingPointerLock: boolean;
}

const TIME_SHUTDOWN_POINTER = 900;


export const Context = createContext<PointerLockControlsContext | undefined>(undefined);

export const PointerLockControlsProvider: FC<PointerLockControlsProviderProps> = ({
    children
}) => {

    const [gameState, setGameState] = useState<GameState>('idle');
    const [isLoadingPointerLock, setIsLoadingPointerLock] = useState<boolean>(false);
    const [isPointerLocked, setPointerLocked] = useState<boolean>(false);
    const controlsRef = useRef<PointerLockControlsImpl>(null);

    const unlockPointer = () => {
        setGameState('pause');
        setPointerLocked(false);
        setIsLoadingPointerLock(true);
        setTimeout(() => {
            // Timeout to avoid PointLockControls Error https://discourse.threejs.org/t/how-to-avoid-pointerlockcontrols-error/33017/4
            setIsLoadingPointerLock(false);
        }, TIME_SHUTDOWN_POINTER);
    }

    const lockPointer = () => {
        setGameState('running');
        setPointerLocked(true);
    }

    return (
        <Context.Provider value={{
            pointerLockControlsRef: controlsRef,
            isLocked: isPointerLocked,
            unlockPointer,
            lockPointer,
            gameState: gameState,
            isLoadingPointerLock
        }} >
            {children}
        </Context.Provider>
    )
}
