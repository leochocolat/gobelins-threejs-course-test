import Axis from 'axis-api';

/**
 * Maps the Axis machine controls to the lego builder.
 *
 * Both sides of the cabinet work the same way, so one player can use either group:
 * - Joystick 1 quickmove: move the target cell of the next lego (the camera follows it)
 * - Joystick 2: orbit the camera, left / right turns around the scene, up / down tilts
 * - A: place the lego
 * - X: next color
 * - I: rotate a quarter turn
 * - S: cycle size (1 → 2 → 3)
 *
 * On a laptop the same Axis objects are driven by the keyboard and a gamepad,
 * so the game code is identical on the machine and in the browser.
 */

// Keyboard emulation of the joysticks, by physical key (event.code) so ZQSD and WASD both work
const KEYBOARD_JOYSTICKS = [
    { joystick: () => Axis.joystick1, keys: { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' } },
    {
        joystick: () => Axis.joystick2,
        keys: { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' },
    },
];

export default class AxisControls {
    constructor(options = {}) {
        this.scene = options.scene;

        this.heldKeys = new Set();
        this.lastTime = performance.now();

        this.registerKeyboardKeys();
        this.gamepadEmulator = this.createGamepadEmulator();

        this.setupEventListeners();
        this.update();
    }

    registerKeyboardKeys() {
        // Keyboard keys are matched on event.key by axis-api
        Axis.registerKeys('Enter', 'a', 1);
        Axis.registerKeys(' ', 'x', 1);
        Axis.registerKeys('r', 'i', 1); // Rotate
        Axis.registerKeys('b', 's', 1); // Brick size
    }

    createGamepadEmulator() {
        const gamepadEmulator = Axis.createGamepadEmulator(0);

        Axis.joystick1.setGamepadEmulatorJoystick(gamepadEmulator, 0);
        Axis.joystick2.setGamepadEmulatorJoystick(gamepadEmulator, 1);

        // W3C standard layout: Cross/A, Circle/B, Square/X, Triangle/Y
        Axis.registerGamepadEmulatorKeys(gamepadEmulator, 0, 'a', 1);
        Axis.registerGamepadEmulatorKeys(gamepadEmulator, 1, 'x', 1);
        Axis.registerGamepadEmulatorKeys(gamepadEmulator, 2, 'i', 1);
        Axis.registerGamepadEmulatorKeys(gamepadEmulator, 3, 's', 1);

        return gamepadEmulator;
    }

    setupEventListeners() {
        Axis.addEventListener('keydown', this.keydownHandler.bind(this));
        Axis.joystick1.addEventListener('joystick:quickmove', this.joystick1QuickmoveHandler.bind(this));

        Axis.addEventListener('exit:attempted', this.exitAttemptedHandler.bind(this));
        Axis.addEventListener('exit:canceled', this.exitCanceledHandler.bind(this));

        window.addEventListener('keydown', this.windowKeydownHandler.bind(this));
        window.addEventListener('keyup', this.windowKeyupHandler.bind(this));
        window.addEventListener('blur', () => this.heldKeys.clear());
    }

    update() {
        const now = performance.now();
        const deltaTime = Math.min((now - this.lastTime) / 1000, 0.1);
        this.lastTime = now;

        this.gamepadEmulator.update();
        this.updateKeyboardJoysticks();

        // Analog camera: read the last position every frame rather than on each event,
        // so the speed does not depend on how often the hardware sends positions
        const { x, y } = Axis.joystick2.position;
        this.scene.orbitCamera(x, y, deltaTime);

        requestAnimationFrame(this.update.bind(this));
    }

    /**
     * Feeds the held keys to the joysticks every frame, like a gamepad would,
     * so axis-api handles the quickmove repeat itself
     */
    updateKeyboardJoysticks() {
        KEYBOARD_JOYSTICKS.forEach((keyboardJoystick) => {
            const { joystick, keys } = keyboardJoystick;
            const position = { x: 0, y: 0 };
            let isHeld = false;

            for (const code in keys) {
                if (!this.heldKeys.has(code)) continue;
                isHeld = true;

                // Gamepad axes: y is positive downwards
                if (keys[code] === 'up') position.y -= 1;
                if (keys[code] === 'down') position.y += 1;
                if (keys[code] === 'left') position.x -= 1;
                if (keys[code] === 'right') position.x += 1;
            }

            // Once more when released, to bring the stick back to the center
            if (isHeld || keyboardJoystick.wasHeld) joystick().moveHandler(position, { isGamepad: true });
            keyboardJoystick.wasHeld = isHeld;
        });
    }

    /**
     * Handlers
     */
    keydownHandler(e) {
        if (e.key === 'a') this.scene.placeLego();
        if (e.key === 'x') this.scene.nextColor();
        if (e.key === 'i') this.scene.rotate(1);
        if (e.key === 's') this.scene.cycleSize();
    }

    joystick1QuickmoveHandler(e) {
        this.scene.moveTarget(e.direction);
    }

    exitAttemptedHandler() {
        this.scene.inputEnabled = false;
    }

    exitCanceledHandler() {
        // X cancels the overlay and would also reach our keydown handler (next color)
        // in the same event dispatch: wait for it to pass before listening again
        requestAnimationFrame(() => {
            this.scene.inputEnabled = true;
        });
    }

    windowKeydownHandler(e) {
        // Keep the page from scrolling on Space and the arrows
        if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();

        this.heldKeys.add(e.code);

        // A quick tap can start and end between two frames: sample it right away
        if (!e.repeat) this.updateKeyboardJoysticks();
    }

    windowKeyupHandler(e) {
        this.heldKeys.delete(e.code);
    }
}
