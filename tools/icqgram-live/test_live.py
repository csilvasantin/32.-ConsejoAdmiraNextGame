import unittest
from types import SimpleNamespace
from datetime import datetime, timezone
from aiohttp.test_utils import AioHTTPTestCase
from live import make_app, HOST, ORIGIN

class FakeTelegram:
    def __init__(self):
        self.sent=[]
    async def iter_dialogs(self,limit):
        yield SimpleNamespace(id=123,input_entity="fake",name="Chat de prueba",unread_count=2)
    async def iter_messages(self,peer,limit):
        yield SimpleNamespace(id=42,raw_text="<b>Mensaje privado</b>",media=None,out=False,
                              date=datetime.now(timezone.utc),sender=None)
    async def send_message(self,peer,text,**options):
        self.sent.append((peer,text,options))
        return SimpleNamespace(id=43)

class LiveTest(AioHTTPTestCase):
    async def get_application(self):
        self.tg=FakeTelegram()
        self.headers={"Host":HOST,"Origin":ORIGIN,"X-Live-Code":"12345678"}
        return make_app(self.tg,"12345678")

    async def test_reply(self):
        body={"text":"Hola **texto literal**","reply":42,"nonce":"a"*36}
        async def send():
            return (await self.client.post("/send?id=123",json=body,headers=self.headers)).status
        self.assertEqual(await send(),404)
        await self.client.post("/dialogs",headers=self.headers)
        self.assertEqual(await send(),400)
        await self.client.post("/messages?id=123",headers=self.headers)
        body["reply"]=100
        self.assertEqual(await send(),400)
        body["reply"]=42
        self.assertEqual(await send(),200)
        self.assertEqual(await send(),409)
        self.assertEqual(self.tg.sent,[("fake",body["text"],dict(reply_to=42,parse_mode=None,link_preview=False))])

    async def test_private(self):
        for key,value,status in [("Origin","https://admira.live",403),("Host","example.org",403),("X-Live-Code","wrong",401)]:
            r=await self.client.post("/send?id=123",json={},headers={**self.headers,key:value})
            self.assertEqual(r.status,status)
        self.assertFalse(self.tg.sent)

if __name__=="__main__":
    unittest.main()
