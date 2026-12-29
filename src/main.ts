import './style.css';
import { mountApp } from './ui/app';

const appRoot = document.querySelector<HTMLElement>('#app');
if (!appRoot) {
  throw new Error('Could not find #app root element.');
}

mountApp(appRoot);
