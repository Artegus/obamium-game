import { FC } from 'react'
import { CanvasContainer } from '../../CanvasContainer';
import { ObamiumGame } from '../../ObamiumGame';
import { Vector3 } from 'three';
import { useWeaponsStore } from '../../stores/weaponsStore';
import { GameUISwitcher } from '../../ui/GameUISwitcher';

const CAMERA_SETTINGS = { fov: 45, position: new Vector3(0, 5, 10) };

type GameContentProps = {}

export const GameContainer: FC<GameContentProps> = ({ }) => {

    const currentWeaponId = useWeaponsStore(state => state.weaponSelected);

    return (
        <div id='game' >
            <GameUISwitcher />
            <CanvasContainer camera={{ ...CAMERA_SETTINGS }} >
                <ObamiumGame />
            </CanvasContainer>
        </div>
    )
}
