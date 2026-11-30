// axis-api must be imported before the page finishes loading: the launcher looks for window.__axis__
import AxisControls from './AxisControls.js';
import AxisLeds from './AxisLeds.js';
import WebGLApplication from './webgl/index.js';
import './hints.js';

new AxisControls({ scene: WebGLApplication.scene });
new AxisLeds({ scene: WebGLApplication.scene });
