import { recibirTelegram } from "../../../telegram-icqgram-lib.mjs";
export function onRequest(context) {
  return recibirTelegram(context);
}
