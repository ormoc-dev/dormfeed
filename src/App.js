import { Navbar } from './components/Navbar.js?v=27';
import { Footer } from './components/Footer.js?v=27';

export function App() {
  const wrapper = document.createElement('div');
  wrapper.className = 'app-shell';

  const main = document.createElement('main');
  main.id = 'router-view';
  main.className = 'app-main';

  const navbar = Navbar();
  wrapper.appendChild(navbar);
  wrapper.appendChild(main);
  wrapper.appendChild(Footer());

  wrapper._cleanup = () => {
    if (typeof navbar._cleanup === 'function') navbar._cleanup();
  };

  return wrapper;
}
