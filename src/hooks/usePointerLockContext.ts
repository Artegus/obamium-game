import { useContext } from "react"
import { Context, PointerLockControlsContext } from "../contexts/PointerLockControlsProvider"

export const usePointerLockContext = (): PointerLockControlsContext => {
    const context = useContext(Context);
    if (context == undefined) throw new Error('UsePointerLockContext only works on elements inside UsePointerLockContextProvider');
    return context; 
}