"""Comprobaciones del reproductor por salida. Se ejecuta en la sesión de AdmiraPrevioCaptura."""
import ctypes as C
import ctypes.wintypes as W
from pathlib import Path
import os, json, time, subprocess, threading, traceback

ROOT=Path(__file__).resolve().parent
WATCH=Path(r'C:\AdmiraNeXT\vigilante-state.json')
VERT=Path(r'C:\AdmiraNeXT\vertical-b\estado.json')
STATUS=ROOT/'estado-sala.json'
ARMED=ROOT/'sesion-sala.json'
MODE=ROOT.parent/'salvapantallas-estado.txt'
TASKS={'01':'AdmiraSignage01','02':'AdmiraSignageSpan','03':'AdmiraSignage03',
       '04':'AdmiraSignageSpan','05':'AdmiraSignage05'}
def read(path):
    try: return json.loads(path.read_text(encoding='utf-8-sig'))
    except (ValueError,OSError): return {}

def panels():
    ret=[]
    @C.WINFUNCTYPE(W.BOOL,W.HANDLE,W.HDC,C.POINTER(W.RECT),W.LPARAM)
    def collect(m,dc,r,data):
        x=r.contents
        ret.append([x.left,x.top,x.right-x.left,x.bottom-x.top])
        return True
    U.EnumDisplayMonitors(0,None,collect,0)
    return sorted(ret)

def box(hwnd):
    r=W.RECT()
    if not U.GetWindowRect(hwnd,C.byref(r)): return None
    return [r.left,r.top,r.right-r.left,r.bottom-r.top]

def target(pc,monitors):
    wide=[m for m in monitors if m[2]>m[3]]
    if pc in ('02','04') and len(wide)==2:
        left,right=sorted(wide)
        if left[0]+left[2]==right[0] and left[1]==right[1] and left[3]==right[3]:
            return [left[0],left[1],left[2]+right[2],left[3]]
    return max(wide,key=lambda m:m[2]*m[3],default=None)

def pid_of(handle):
    pid=W.DWORD()
    U.GetWindowThreadProcessId(handle,C.byref(pid))
    return pid.value

def chrome_kiosk():
    if pc not in ('04','05','01'):return set()
    # Identify only the dedicated room profile, never a tab by its visible title.
    path=r'C:\AdmiraNeXT\signage04-chrome' if pc=='04' else r'C:\AdmiraNeXT\vertical-b\chrome-perfil'
    name='admiranext'+pc+('-a' if pc=='04' else '-b')
    query=r"""Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" |
        Where-Object { $_.CommandLine -notmatch '--type=' -and
        ($_.CommandLine.Replace('"','')+' ').Contains('--user-data-dir=PROFILE ') -and
        $_.CommandLine.Contains('screen=TARGET') } | ForEach-Object { $_.ProcessId }"""
    proc=subprocess.run(['powershell.exe','-NoProfile','-NonInteractive','-Command',
                         query.replace('PROFILE',path).replace('TARGET',name)],
                        capture_output=True,timeout=10,creationflags=subprocess.CREATE_NO_WINDOW)
    if proc.returncode:raise RuntimeError('lectura del perfil de sala')
    return {int(l) for l in proc.stdout.splitlines() if l.strip().isdigit()}

def identify(tag,windows):
    match=app.elegir(windows,'admiravertical01b.exe' if tag=='01V' else 'admira signage.exe','')
    if tag not in ('04','01V','05V'):return match
    if tag!='05V' and isinstance(match,dict):return match
    kiosk=[v for v in windows if v['proc']=='chrome.exe' and pid_of(v['h']) in kiosks]
    return app.elegir(kiosk,'chrome.exe','')

def usable(frame):
    if frame is None: return False
    lo,hi=frame.convert('L').getextrema()
    return hi>=8 and lo<248

def capture(tag,windows):
    v=identify(tag,windows)
    if not isinstance(v,dict):
        return {'estado':'minimizado' if v=='min' else 'sin_player'},None
    info={'estado':'sin_captura','w':v['w'],'h':v['hh']}
    if U.IsHungAppWindow(v['h']): return info,None
    try: frame=app.capturar(v)
    except Exception as exc:
        app.log('error captura %s %s'%(tag,str(exc)[:100]))
        return info,None
    if not usable(frame):
        if v['proc']=='chrome.exe':
            alternate=dict(v,full=True)
            frame=app.capturar(alternate)
        if not usable(frame):return info,None
    info['estado']='vivo'
    return info,frame

def windows():
    found=[]
    for w in app.ventanas():
        if w['proc'] in ('admira signage.exe','admiravertical01b.exe') or (
            w['proc']=='chrome.exe' and pid_of(w['h']) in kiosks):
            found.append(dict(proc=w['proc'],hwnd=w['h'],pid=pid_of(w['h']),rect=box(w['h']),
                              minimized=w['min'],hung=bool(U.IsHungAppWindow(w['h']))))
    return found

def observe():
    monitors=panels()
    state={'pc':pc,'time':time.strftime('%H:%M:%S'),'panels':monitors,'target':target(pc,monitors),
           'windows':windows(),'active':read(WATCH).get('paused') is False}
    return state

def save(path,state):
    tmp=path.with_suffix('.tmp')
    tmp.write_text(json.dumps(state),encoding='utf-8')
    tmp.replace(path)

def reset_for_work():
    try:
        return MODE.stat().st_mtime if MODE.read_text(encoding='utf-8-sig').strip()=='dev' else 0
    except (OSError,ValueError): return 0

def just_escaped():
    log=WATCH.with_name('vigilante.log')
    try:
        if time.time()-log.stat().st_mtime>9:return False
        with log.open('rb') as f:
            f.seek(max(0,log.stat().st_size-1536))
            return any(b'[escape]' in l and abs(time.time()-time.mktime(time.strptime(l[:19].decode('ascii'),'%Y-%m-%d %H:%M:%S')))<9 for l in f.read().splitlines()[-5:])
    except (OSError,ValueError):return False

class Guard:
    def __init__(self):
        self.started=time.monotonic()
        self.last=self.started
        self.failures=0
        self.since=None
        self.good=None
        self.last_close=0
        self.session=read(ARMED)
        if not self.session:
            self.session={'cid':read(WATCH).get('lastCid'),'armed':False}
            save(ARMED,self.session)
    def enable(self,cid,active):
        self.session={'cid':cid,'armed':active,'at':time.time()}
        save(ARMED,self.session)
        self.failures=0
        self.good=self.since=None
        self.last=time.monotonic()
        app.log('sala %s %s'%(pc,'activada' if active else 'liberada'))
    def tick(self,state):
        w=read(WATCH)
        if w.get('id')!='admiranext'+pc+'-vigilante' or not w.get('lastCid'):return
        if w['lastCid']!=self.session.get('cid') or (w.get('paused') and self.session.get('armed')):
            self.enable(w['lastCid'],w.get('paused') is False)
        state['armed']=self.session.get('armed')
        state['restarts']=self.failures
        if pc=='04' and w.get('paused') is True:
            for win in state['windows']:
                if win['proc']=='chrome.exe' and win['pid'] in kiosks and pid_of(win['hwnd'])==win['pid'] and time.monotonic()-self.last_close>20:
                    U.PostMessageW(win['hwnd'],0x0010,0,0)
                    self.last_close=time.monotonic()
            return
        if not self.session.get('armed') or w.get('paused') is not False:return
        if reset_for_work()>self.session['at']:
            self.enable(w['lastCid'],False)
            return
        now=time.monotonic()
        candidates=[v for v in state['windows'] if (v['proc']=='admira signage.exe' or (pc=='04' and v['pid'] in kiosks))
                    and v['rect'] and (v['minimized'] or min(v['rect'][2:])>=200)]
        win=max(candidates,key=lambda v:v['rect'][2]*v['rect'][3],default=None)
        if win:
            self.since=None
            if self.good is None:self.good=now
            if now-self.good>180:self.failures=0
            if win['minimized'] or win['hung']:return
            target_rect=state['target']
            if pc in ('02','04','05') and target_rect and now-self.good>=3:
                # The player spans two landscape screens on 02 and 04. Never
                # combine a portrait display with a landscape display on 05.
                r=win['rect']
                if max(abs(x-y) for x,y in zip(r,target_rect))>10 and pid_of(win['hwnd'])==win['pid']:
                    if pc=='04' and win['proc']=='chrome.exe':
                        hwnd=win['hwnd']
                        if U.IsZoomed(hwnd): U.ShowWindowAsync(hwnd,9)
                        # A windowed Chrome app may span both panels. Chrome's
                        # own fullscreen mode would reset it to one display.
                        style=U.GetWindowLongW(hwnd,-16)
                        if style & 0x00c40000:
                            U.SetWindowLongW(hwnd,-16,style & ~0x00c40000)
                        ok=U.SetWindowPos(hwnd,-1,*target_rect,0x0030|0x4000)
                    else:
                        ok=U.SetWindowPos(win['hwnd'],0,*target_rect,0x0014|0x4000)
                    if ok:
                        state['placed']=target_rect
                        app.log('sala %s ventana %s -> %s'%(pc,r,target_rect))
            return
        self.good=None
        if self.since is None:self.since=now
        if just_escaped():
            self.enable(w['lastCid'],False)
            return
        if now-self.since<7 or now-self.last<min(180,12*2**min(4,self.failures)):return
        if self.failures>=4:
            state['limit']='esperando nueva orden de inicio'
            return
        if not state['target'] or read(WATCH).get('paused') is not False:return
        self.last=now
        self.failures+=1
        if pc=='04':
            if not chrome_kiosk():
                subprocess.Popen([r'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe',
                    '-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',
                    r'C:\ProgramData\AdmiraNeXT\canal-04-kiosk.ps1'],creationflags=subprocess.CREATE_NO_WINDOW)
                app.log('sala 04 reabierto el quiosco de Chrome')
            return
        result=subprocess.run(['schtasks.exe','/Run','/TN',TASKS[pc]],capture_output=True,timeout=10,creationflags=subprocess.CREATE_NO_WINDOW)
        app.log('sala %s reabrir %s intento %s resultado %s'%(pc,TASKS[pc],self.failures,result.returncode))

def run():
    global kiosks
    guard=Guard()
    checked=0
    while True:
        try:
            if time.monotonic()-checked>12 or not kiosks and time.monotonic()-checked>4:
                try:kiosks=chrome_kiosk()
                except Exception as exc:app.log('perfil: '+str(exc)[:65])
                checked=time.monotonic()
            status=observe()
            guard.tick(status)
            save(STATUS,status)
        except Exception:
            app.log('sala '+traceback.format_exc()[-250:])
        time.sleep(3)

def install(module):
    global U, app, pc, kiosks
    kiosks=set()
    app=module
    pc=app.pc_de_equipo()
    if pc not in TASKS: return
    U=app.u32
    U.GetWindowRect.argtypes=[W.HWND,C.POINTER(W.RECT)]
    U.IsHungAppWindow.argtypes=[W.HWND]
    U.GetWindowLongW.argtypes=[W.HWND,C.c_int]
    U.SetWindowLongW.argtypes=[W.HWND,C.c_int,W.LONG]
    U.SetWindowPos.argtypes=[W.HWND,W.HWND,C.c_int,C.c_int,C.c_int,C.c_int,W.UINT]
    app.leer_pantalla=capture
    threading.Thread(target=run,name='Estado de pantallas',daemon=True).start()
