import './style.css';
import { Game } from './game/Game';

const view = document.getElementById('view') as HTMLCanvasElement;
const hud = document.getElementById('hud') as HTMLCanvasElement;

new Game(view, hud);
