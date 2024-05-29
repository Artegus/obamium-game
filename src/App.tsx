import { FC } from 'react'
import { PointerLockControlsProvider } from './contexts/PointerLockControlsProvider';
import { Sidebar } from './components/sidebar/Sidebar';
import { SolWalletContext } from './contexts/SolWalletContext';
import { GameContainer } from './components/GameContainer/GameContainer';

export const App: FC = () => {

	return (
		<div id='main-container'>
			<SolWalletContext>
				<PointerLockControlsProvider>
					<div id='wrapper-game'>
						<Sidebar />
						<GameContainer />
					</div>
				</PointerLockControlsProvider>
			</SolWalletContext>
		</div>
	)
}
