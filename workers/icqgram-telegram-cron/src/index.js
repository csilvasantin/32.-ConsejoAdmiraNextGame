export default {
  async scheduled(event, env, ctx) {
    const secret = String(env.ICQGRAM_TELEGRAM_CRON_SECRET || "");
    if (secret.length < 32) return;
    ctx.waitUntil((async () => {
      try {
        const r = await fetch("https://www.admira.live/api/telegram/icqgram-sync", {
          method: "POST",
          headers: { authorization: "Bearer " + secret, accept: "application/json" },
          redirect: "manual",
          signal: AbortSignal.timeout(55000),
        });
        if (!r.ok) console.error("ICQGram Telegram cron: HTTP " + r.status);
      } catch {
        console.error("ICQGram Telegram cron: error de conexión");
      }
    })());
  },
  async fetch() { return new Response("Not found\n", { status: 404 }); },
};
