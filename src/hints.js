import Axis from 'axis-api';

// Button icons come from axis-launcher-front (assets/icons), the joystick is drawn to match
import iconA from './icons/input-a.svg?raw';
import iconX from './icons/input-x.svg?raw';
import iconI from './icons/input-i.svg?raw';
import iconS from './icons/input-s.svg?raw';
import iconJoystick from './icons/joystick.svg?raw';

const ICONS = { a: iconA, x: iconX, i: iconI, s: iconS, joystick: iconJoystick };

// Inlined so the icons take their color from CSS (fill="currentColor")
// Mask ids are suffixed so an icon used twice (the joystick) keeps its own mask
document.querySelectorAll('.axis-icon[data-icon]').forEach((element, index) => {
    element.innerHTML = ICONS[element.dataset.icon].replace(/(id="|url\(#)([\w-]+-mask)/g, `$1$2-${index}`);
});

/**
 * Press the matching button icon, either group.
 * Keyboard (Enter, Space) and gamepad presses go through Axis too, so they light up the same icons.
 */
const buttons = document.querySelectorAll('.axis-icon[data-axis-key]');
const joystick1 = document.querySelector('.axis-icon[data-axis-joystick="1"]');
const joystick2 = document.querySelector('.axis-icon[data-axis-joystick="2"]');

function setPressed(axisKey, isPressed) {
    buttons.forEach((button) => {
        if (button.dataset.axisKey === axisKey) button.classList.toggle('is-pressed', isPressed);
    });
}

Axis.addEventListener('keydown', (e) => setPressed(e.key, true));
Axis.addEventListener('keyup', (e) => setPressed(e.key, false));
window.addEventListener('blur', () => buttons.forEach((button) => button.classList.remove('is-pressed')));

function tiltStick(icon, x, y) {
    icon.style.setProperty('--stick-x', x);
    icon.style.setProperty('--stick-y-abs', Math.abs(y));
}

// Joystick 1 (cell selection): tilt the stick towards each quickmove direction, then back
const QUICKMOVE_TILTS = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] };

Axis.joystick1.addEventListener('joystick:quickmove', (e) => {
    tiltStick(joystick1, ...QUICKMOVE_TILTS[e.direction]);
    clearTimeout(joystick1.timeout);
    joystick1.timeout = setTimeout(() => tiltStick(joystick1, 0, 0), 150);
});

// Joystick 2 (camera, analog): the stick follows the joystick position
Axis.joystick2.addEventListener('joystick:move', (e) => tiltStick(joystick2, e.position.x, e.position.y));
