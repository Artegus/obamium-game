import { FC } from 'react'
import { CanvasContainer } from '../../CanvasContainer';
import { ObamiumGame } from '../../ObamiumGame';
import { Vector3 } from 'three';
import { usePointerLockControlsStore } from '../../stores/pointerLockControlsStore';
import { useGameActivityStore } from '../../stores/gameActivityStore';
import { useWeaponsStore } from '../../stores/weaponsStore';
import { getWeaponDefinition } from '../Guns/weapons';
import { GameUISwitcher } from '../../ui/GameUISwitcher';

const CAMERA_SETTINGS = { fov: 45, position: new Vector3(0, 5, 10) };

type GameContentProps = {}

export const GameContainer: FC<GameContentProps> = ({ }) => {

    const isLoadingPointerLock = usePointerLockControlsStore(state => state.isLoadingPointerLock);
    const gameActivityState = useGameActivityStore(state => state.state);
    const weapon = useWeaponsStore(state => state.getWeapon());
    const currentWeaponId = useWeaponsStore(state => state.weaponSelected);
    const weaponDef = getWeaponDefinition(currentWeaponId);

    return (
        <div id='game' >
            {/* {gameActivityState === 'idle' && <div id='game-mask-wait-interaction'>
                {!isLoadingPointerLock ? <button id='start-game' >Start game</button> : <p>loading...</p>}
            </div>
            }
            {gameActivityState === 'pause' && <div id='game-mask-wait-interaction'>
                {!isLoadingPointerLock ? <button id='start-game' >Continue</button> : <p>saving...</p>}
            </div>
            }
            <div id='ammo-info'>{weapon.ammo}/{weaponDef.capacity}</div>
            <div id='aim' ></div> */}
            <GameUISwitcher />
            <CanvasContainer camera={{ ...CAMERA_SETTINGS }} >
                <ObamiumGame />
            </CanvasContainer>
        </div>
    )
}
