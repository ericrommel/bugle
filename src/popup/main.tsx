import { render } from 'preact';
import { TimerScreen } from '../ui/timer-screen';
import { useApp } from '../ui/use-app';
import '../ui/theme.css';

function Popup() {
  const app = useApp();
  return <TimerScreen app={app} />;
}

const root = document.getElementById('app');
if (root) render(<Popup />, root);
