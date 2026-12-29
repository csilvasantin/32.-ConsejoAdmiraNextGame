import { createTelegram } from './telegram.js';
import { LiveService, route } from './service.js';

export class ICQGramLive {
  constructor(state, env) { this.service = new LiveService(state, env, createTelegram); }
  fetch(request) { return this.service.fetch(request); }
  alarm() { return this.service.alarm(); }
}

// No public route, workers.dev or preview URL: only the Pages service binding.
export default { fetch: route };
