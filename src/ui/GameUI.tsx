import { FC, memo } from 'react'
import { useWeaponsStore } from '../stores/weaponsStore'

type GameUIProps = {

}

const Aim: FC = memo(() => {
    return <div id='aim'></div>
})

type WarningReloadProps = {
    show: boolean;
}

const WarningReload: FC<WarningReloadProps> = ({
    show
}) => {
    return (
        <div className={`warning-reload-ammo ${show && 'visible'}`} >
            <header className='warning-reload-ammo__header'>
                <span className='audiowide-regular warning-reload-ammo__header_text'>You're out of ammo</span>
            </header>
            <section className='warning-reload-ammo__content' >
                <span className='audiowide-regular warning-reload-ammo__content_text'>Time to reload! Press 'R' to reload your weapon.</span>
            </section>
        </div>
    )
}

const AmmoInfo: FC = () => {

    const weapon = useWeaponsStore(state => state.getWeapon());

    return (
        <div id='ammo-info'>
            <div id='ammo-info-inner'>
                <span className={`ammo-text audiowide-regular ${weapon.ammo === 0 && 'reload-warning'}`} >{weapon.ammo}</span><span className='ammo-text audiowide-regular'>/</span><span className='ammo-text audiowide-regular'>{weapon.capacity}</span>
            </div>
        </div>
    )
}

export const GameUI: FC<GameUIProps> = ({

}) => {
    const hasAmmo = useWeaponsStore(state => state.hasAmmo());

    return (
        <>
            <WarningReload show={(!hasAmmo)} />
            <AmmoInfo />
            <Aim />
        </>
    )
}
