import { FC } from 'react'
import { useWeaponsStore } from '../stores/weaponsStore'
import { getWeaponDefinition } from '../components/Guns/weapons';

type GameUIProps = {

}

export const GameUI: FC<GameUIProps> = ({

}) => {

    const weapon = useWeaponsStore(state => state.getWeapon());
    const weaponId = useWeaponsStore(state => state.weaponSelected);
    const weaponDef = getWeaponDefinition(weaponId);

    return (
        <>
            <div id='ammo-info'>{weapon.ammo}/{weaponDef.capacity}</div>
            <div id='aim' ></div>
        </>
    )
}
