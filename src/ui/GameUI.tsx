import { FC, memo } from 'react'
import { useWeaponsStore } from '../stores/weaponsStore'
import { getWeaponDefinition } from '../components/Guns/weapons';

type GameUIProps = {

}

const Aim = memo(() => {
    return <div id='aim'></div>
})

export const GameUI: FC<GameUIProps> = ({

}) => {

    const weapon = useWeaponsStore(state => state.getWeapon());
    const weaponId = useWeaponsStore(state => state.weaponSelected);
    const weaponDef = getWeaponDefinition(weaponId);

    return (
        <>
            <div id='ammo-info'>{weapon.ammo}/{weaponDef.capacity}</div>
            <Aim />
        </>
    )
}
