// Runs the study brain off the main thread so the app stays smooth while it thinks.
import { WebWorkerMLCEngineHandler } from '../vendor/web-llm/index.js';
const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (msg) => handler.onmessage(msg);
