import Axis from 'axis-api';

// Button icons come from axis-launcher-front (assets/icons), W and the joystick are drawn to match
import iconA from './icons/input-a.svg?raw';
import iconX from './icons/input-x.svg?raw';
import iconI from './icons/input-i.svg?raw';
import iconS from './icons/input-s.svg?raw';
import iconW from './icons/input-w.svg?raw';
import iconJoystick from './icons/joystick.svg?raw';

const ICONS = { a: iconA, x: iconX, i: iconI, s: iconS, w: iconW, joystick: iconJoystick };

// Inlined so the icons take their color from CSS (fill="currentColor")
document.querySelectorAll('.axis-icon[data-icon]').forEach((element) => {
    element.innerHTML = ICONS[element.dataset.icon];
});

/**
 * Press the matching button icon, either group.
 * Keyboard (Enter, Space) and gamepad presses go through Axis too, so they light up the same icons.
 */
const buttons = document.querySelectorAll('.axis-icon[data-axis-key]');
const joystick = document.querySelector('.axis-icon[data-axis-joystick]');

function setPressed(axisKey, isPressed) {
    buttons.forEach((button) => {
        if (button.dataset.axisKey === axisKey) button.classList.toggle('is-pressed', isPressed);
    });
}

Axis.addEventListener('keydown', (e) => setPressed(e.key, true));
Axis.addEventListener('keyup', (e) => setPressed(e.key, false));
window.addEventListener('blur', () => buttons.forEach((button) => button.classList.remove('is-pressed')));

// Tilt the stick towards each quickmove direction
Axis.joystick1.addEventListener('joystick:quickmove', (e) => {
    joystick.dataset.direction = e.direction;
    clearTimeout(joystick.timeout);
    joystick.timeout = setTimeout(() => delete joystick.dataset.direction, 150);
});
