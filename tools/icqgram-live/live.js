'use strict';
const q=s=>document.querySelector(s), list=q('main'), bar=q('header'), statusLine=q('p');
const footer=q('footer'), draft=q('textarea'), modal=q('dialog'), feedback=q('#feedback');
let reply=null, sending=false;
function clearDraft(){
  draft.value='';reply=null;q('#quote').hidden=true;q('#quote').textContent='';
  feedback.textContent='';modal.close();q('#preview').textContent='';q('#recipient').textContent='';
}
let code='',chat=null,timer,request;
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
async function load(target,auto=false){
  if(sending)return;
  if(target?.id!==chat?.id){clearDraft();footer.hidden=true;}
  clearTimeout(timer);
  request?.abort();
  const controller=request=new AbortController();
  const signal=controller.signal;
  if(!auto){list.replaceChildren();statusLine.textContent='Conectando…';}
  chat=target;
  try{
    const response=await fetch(target?'/messages?id='+encodeURIComponent(target.id):'/dialogs',
      {method:'POST',headers:{'X-Live-Code':code},cache:'no-store',signal});
    if(response.status===401||response.status===429){
      clearDraft();footer.hidden=true;code='';bar.hidden=true;q('form').hidden=false;list.replaceChildren();
      statusLine.textContent='Comprueba el código local y espera dos segundos.';return;
    }
    if(!response.ok)throw Error();
    const rows=await response.json();
    if(signal.aborted)return;
    q('form').hidden=true;bar.hidden=false;footer.hidden=!target;
    q('#back').hidden=!target;q('header b').textContent=target?.name||'Telegram';
    statusLine.textContent=rows.length?'':target?'Sin mensajes':'Sin conversaciones';
    const items=rows.map(row=>{
      if(!target){
        const b=node('button',row.name+(row.unread?' ('+row.unread+')':''));
        b.onclick=()=>load(row);return b;
      }
      const article=node('article',row.text);
      article.classList.toggle('out',!!row.out);
      article.prepend(node('b',(row.out?'Tú':row.author||target.name)+' · '+new Date(row.date).toLocaleString('es-ES',{dateStyle:'short',timeStyle:'short'})));
      const answer=node('button','Responder');
      answer.onclick=()=>{
        reply=row.id;q('#quote').textContent='× '+row.text.slice(0,55);
        q('#quote').hidden=false;draft.focus();
      };
      article.append(answer);
      return article;
    });
    const follow=target&&(!auto||list.scrollHeight-list.scrollTop-list.clientHeight<18);
    list.replaceChildren(...items);
    if(follow)list.scrollTop=list.scrollHeight;
    timer=setTimeout(()=>load(target,true),30000);
  }catch(e){if(!signal.aborted)statusLine.textContent='Sin conexión. Comprueba el conector local.';}
}
q('form').onsubmit=e=>{e.preventDefault();code=q('input').value;q('input').value='';load(null);};
q('#back').onclick=()=>load(null);
q('#refresh').onclick=()=>load(chat);
window.addEventListener('pagehide',()=>{clearTimeout(timer);request?.abort();code='';chat=null;clearDraft();list.replaceChildren();});
q('#quote').onclick=()=>{reply=null;q('#quote').hidden=true;draft.focus();};
q('#cancel').onclick=()=>modal.close();
q('#submit').onclick=()=>{
  if(!chat||sending||!draft.value.trim())return;
  q('#recipient').textContent='Enviar a '+chat.name+' · '+chat.id;
  q('#preview').textContent=draft.value;
  modal.showModal();
  q('#cancel').focus();
};
q('#confirm').onclick=async()=>{
  if(!modal.open||sending||!chat)return;
  const target=chat;
  const body=JSON.stringify({reply,text:draft.value,nonce:crypto.randomUUID()});
  sending=true;modal.close();clearTimeout(timer);request?.abort();
  const controls=[draft,q('#submit'),q('#back'),q('#refresh'),q('#quote'),...list.querySelectorAll('button')];
  controls.forEach(b=>b.disabled=true);
  feedback.textContent='Enviando…';
  let ok=false;
  try{
    const res=await fetch('/send?id='+encodeURIComponent(target.id),{
      method:'POST',headers:{'X-Live-Code':code,'Content-Type':'application/json'},
      body,cache:'no-store',signal:AbortSignal.timeout(25000)
    });
    ok=res.ok&&(await res.json()).sent===true;
  }catch{}
  finally{
    sending=false;controls.forEach(b=>b.disabled=false);
    if(chat===target){
      if(ok){clearDraft();feedback.textContent='Enviado';}
      else feedback.textContent='Sin confirmar. Revisa el hilo antes de repetir.';
      await load(target,true);
      if(ok)list.scrollTop=list.scrollHeight;
    }
  }
};
