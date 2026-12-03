import { initializeScreen } from '../../js/main.js';

initializeScreen('splash-screen');

const splash = document.querySelector('#splashScreen');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const exitDelay = reduceMotion ? 250 : 600;
let dismissed = false;

function dismissSplash(event) {
  event?.preventDefault();
  if (dismissed) return;
  dismissed = true;
  splash.classList.add('is-exiting');
  window.setTimeout(() => window.location.assign('landing-page.html'), exitDelay);
}

window.setTimeout(dismissSplash, reduceMotion ? 500 : 2200);
