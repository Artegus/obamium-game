import { FC } from 'react'
import { Sidebar } from './components/sidebar/Sidebar';
import { SolWalletContext } from './contexts/SolWalletContext';
import { GameContainer } from './components/GameContainer/GameContainer';
import { useGlobalGameEvents } from './hooks/useGlobalGameEvents';

export const App: FC = () => {

	useGlobalGameEvents();

	return (
		<div id='main-container'>
			<SolWalletContext>
					<div id='wrapper-game'>
						<Sidebar />
						<GameContainer />
					</div>
			</SolWalletContext>
		</div>
	)
}
