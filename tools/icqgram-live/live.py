"""Visor privado de Telegram. Sesión en memoria, sin registro de peticiones."""
import asyncio
import getpass
import os
from pathlib import Path
import secrets
import time
from aiohttp import web
from telethon import TelegramClient
from telethon.sessions import MemorySession

HOST = "127.0.0.1:17895"
ORIGIN = "http://" + HOST
ROOT = Path(__file__).parent
POLICY = ("default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; "
          "frame-ancestors https://admira.live https://www.admira.live; base-uri 'none'; form-action 'none'")

def make_app(client, code):
    peers = {}
    visible = {}
    attempts = set()
    next_try = 0

    @web.middleware
    async def guard(request, handler):
        if request.host != HOST:
            raise web.HTTPForbidden()
        response = await handler(request)
        response.headers.update({"Cache-Control": "no-store", "Content-Security-Policy": POLICY,
                                 "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff"})
        return response

    async def asset(request):
        name = {"/": "live.html", "/live.js": "live.js", "/live.css": "live.css"}[request.path]
        return web.Response(body=(ROOT / name).read_bytes(), content_type={
            "live.html":"text/html", "live.js":"text/javascript", "live.css":"text/css"}[name], charset="utf-8")

    async def handle(request):
        nonlocal next_try
        if request.headers.get("Origin") != ORIGIN:
            raise web.HTTPForbidden()
        if time.monotonic() < next_try:
            raise web.HTTPTooManyRequests()
        if not secrets.compare_digest(request.headers.get("X-Live-Code", "").encode(), code.encode()):
            next_try = time.monotonic() + 2
            raise web.HTTPUnauthorized()
        try:
            if request.path == "/dialogs":
                rows = []
                found = {}
                async for d in client.iter_dialogs(limit=100):
                    key = str(d.id)
                    found[key] = d.input_entity
                    rows.append({"id":key, "name": d.name or "Sin nombre", "unread":d.unread_count})
                peers.clear()
                peers.update(found)
                return web.json_response(rows)
            key = request.query.get("id")
            if key not in peers:
                raise web.HTTPNotFound()
            if request.path == "/send":
                if request.content_type != "application/json":
                    raise web.HTTPUnsupportedMediaType()
                data = await request.json()
                text = data.get("text")
                reply = data.get("reply")
                nonce = data.get("nonce")
                if not isinstance(text,str) or not text.strip() or len(text.encode("utf-16-le")) > 8192:
                    raise web.HTTPBadRequest()
                if not isinstance(nonce,str) or len(nonce)!=36 or key not in visible:
                    raise web.HTTPBadRequest()
                if reply is not None and (type(reply) is not int or reply not in visible[key]):
                    raise web.HTTPBadRequest()
                if nonce in attempts:
                    raise web.HTTPConflict()
                attempts.add(nonce)
                sent = await client.send_message(peers[key],text,reply_to=reply,parse_mode=None,link_preview=False)
                return web.json_response({"sent":True,"id":sent.id})
            rows = []
            async for msg in client.iter_messages(peers[key], limit=40):
                rows.append({"id":msg.id,"text":msg.raw_text or ("[Archivo]" if msg.media else "[Evento]"),
                             "out":msg.out, "date":msg.date.isoformat(),
                             "author":getattr(msg.sender,"first_name",None) or getattr(msg.sender,"title",None)})
            visible[key] = {m["id"] for m in rows}
            return web.json_response(rows[::-1])
        except web.HTTPException:
            raise
        except Exception:
            return web.json_response({"error":"Telegram no disponible"},status=503)

    app = web.Application(middlewares=[guard],client_max_size=32768)
    for path in ["/","/live.js","/live.css"]:
        app.router.add_get(path,asset)
    for path in ["/dialogs","/messages","/send"]:
        app.router.add_post(path,handle)
    return app

async def main():
    print("Usa los datos de tu aplicación en https://my.telegram.org/apps. No los compartas en el chat.")
    api_id = int(os.getenv("TELEGRAM_API_ID") or input("API ID de Telegram: "))
    api_hash = os.getenv("TELEGRAM_API_HASH") or getpass.getpass("API hash de Telegram: ")
    if not api_id or len(api_hash.strip()) != 32:
        raise SystemExit("Revisa los datos de la aplicación de Telegram.")
    client = TelegramClient(MemorySession(),api_id,api_hash,receive_updates=False,
                            device_model="ICQGram Live",flood_sleep_threshold=0)
    runner = None
    try:
        await client.start(phone=lambda:input("Teléfono con prefijo internacional: "),
                           code_callback=lambda:getpass.getpass("Código de Telegram: "))
        code = str(secrets.randbelow(90000000)+10000000)
        runner = web.AppRunner(make_app(client,code),access_log=None)
        await runner.setup()
        await web.TCPSite(runner,"127.0.0.1",17895).start()
        print("ICQGram > Live > Conectar. Código local de esta sesión:",code,flush=True)
        print("Ctrl+C para cerrar la sesión.")
        await asyncio.Event().wait()
    finally:
        if runner:
            await runner.cleanup()
        if client.is_connected():
            try:
                if await client.is_user_authorized():
                    await client.log_out()
            finally:
                await client.disconnect()

if __name__=="__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
