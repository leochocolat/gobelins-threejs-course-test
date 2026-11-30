import Axis from 'axis-api';
import { Color, MathUtils } from 'three';

/**
 * Axis machine LEDs:
 * - the 10 button LEDs show the color currently chosen for the next lego;
 * - when a lego spawns, a comet drops along both side strips in its color, timed with the fall,
 *   then the strips fill up from the bottom on impact and drain away.
 *
 * The launcher pushes every LED color to full brightness (only black switches an LED off),
 * so the animation plays with which pixels are lit, never with fades.
 * axis-api sends one IPC message per pixel: frames are capped at 30 fps and only changed pixels are sent.
 * Nothing is sent on a laptop (no launcher), see the end of this file to preview it in the console.
 */

const OFF = '#000000';
const FRAME_INTERVAL = 1 / 30;

// Index 0 of a strip is assumed to be at the bottom: flip this if the comet climbs on the machine
const STRIP_INDEX_0_AT_BOTTOM = true;

const COMET_LENGTH = 8;
const FILL_DURATION = 0.3;
const HOLD_DURATION = 0.15;
const DRAIN_DURATION = 0.6;

export default class AxisLeds {
    constructor(options = {}) {
        this.scene = options.scene;

        this.strips = ['left-strip', 'right-strip'].map((name) => Axis.ledManager.getLedGroupByName(name));
        this.buttonLeds = Axis.buttonManager.buttons.map((button) => button.led);

        this.buttonColor = OFF;
        this.animation = null;

        // Last color sent to each LED, to only send what changed
        this.sentColors = new Map();
        this.lastFrameTime = 0;

        this.setupEventListeners();
        this.update();
    }

    setupEventListeners() {
        this.scene.addEventListener('ready', (e) => (this.buttonColor = toHex(e.color)));
        this.scene.addEventListener('color:change', (e) => (this.buttonColor = toHex(e.color)));
        this.scene.addEventListener('lego:spawn', this.legoSpawnHandler.bind(this));
    }

    legoSpawnHandler(e) {
        // A new lego restarts the animation, even if the previous one is still playing
        this.animation = {
            color: toHex(e.color),
            startTime: performance.now() / 1000,
            fallStart: e.fallStart,
            landTime: e.landTime,
        };
    }

    update() {
        requestAnimationFrame(this.update.bind(this));

        // LEDs only exist on the machine, and the launcher connects axis-api on DOMContentLoaded
        if (!Axis.ipcRenderer) return;

        const now = performance.now() / 1000;
        if (now - this.lastFrameTime < FRAME_INTERVAL) return;
        this.lastFrameTime = now;

        this.buttonLeds.forEach((led) => this.setLed(led, this.buttonColor));

        const pixels = this.getStripPixels(now);

        this.strips.forEach((strip) => {
            const count = strip.leds.length;

            pixels.forEach((color, i) => {
                const index = STRIP_INDEX_0_AT_BOTTOM ? i : count - 1 - i;
                this.setLed(strip.leds[index], color);
            });
        });
    }

    /**
     * Colors of one strip from bottom (0) to top, both strips play the same animation
     */
    getStripPixels(now) {
        const count = this.strips[0].leds.length;
        const pixels = new Array(count).fill(OFF);

        if (!this.animation) return pixels;

        const { color, startTime, fallStart, landTime } = this.animation;
        const time = now - startTime;

        // Comet: waits at the top while the lego pops up, then falls with it and leaves at the bottom on impact
        if (time < landTime) {
            const progress = MathUtils.clamp((time - fallStart) / (landTime - fallStart), 0, 1);
            const tail = count - Math.round(easeInCubic(progress) * (count + COMET_LENGTH));

            for (let i = Math.max(0, tail - COMET_LENGTH); i < Math.min(count, tail); i++) pixels[i] = color;

            return pixels;
        }

        // Impact: fill up from the bottom, hold, then drain from the bottom up
        const impactTime = time - landTime;

        if (impactTime < FILL_DURATION) {
            const top = Math.round(easeOutCubic(impactTime / FILL_DURATION) * count);
            pixels.fill(color, 0, top);
        } else if (impactTime < FILL_DURATION + HOLD_DURATION) {
            pixels.fill(color);
        } else if (impactTime < FILL_DURATION + HOLD_DURATION + DRAIN_DURATION) {
            const progress = (impactTime - FILL_DURATION - HOLD_DURATION) / DRAIN_DURATION;
            const bottom = Math.round(easeInCubic(progress) * count);
            pixels.fill(color, bottom);
        } else {
            this.animation = null;
        }

        return pixels;
    }

    setLed(led, color) {
        if (this.sentColors.get(led) === color) return;

        led.setColor(color);
        this.sentColors.set(led, color);
    }
}

function toHex(color) {
    return `#${new Color(color).getHexString()}`;
}

function easeInCubic(t) {
    return t * t * t;
}

function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
}

/**
 * Preview on a laptop: paste in the console to log the LED lines instead of sending them
 * window.__axis__.set_ipc_renderer({ send: (channel, payload) => console.log(channel, payload.data), on() {}, invoke: () => Promise.reject() });
 */
