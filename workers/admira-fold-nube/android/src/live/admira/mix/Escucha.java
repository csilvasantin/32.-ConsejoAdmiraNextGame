package live.admira.mix;

import android.app.*;
import android.content.*;
import android.os.*;
import java.io.*;
import java.net.*;
import org.json.*;

public class Escucha extends Service {
 volatile boolean activo = false;
 volatile int generacion = 0;
 volatile HttpURLConnection conexion;

 static void iniciar(Context c) {
  SharedPreferences p = MainActivity.prefs(c);
  if (p.getString("token","").isEmpty() || !p.getBoolean("activo",true)) return;
  try { c.startForegroundService(new Intent(c, Escucha.class)); } catch (Exception e) {}
 }
 static void reiniciar(Context c) {
  SharedPreferences p = MainActivity.prefs(c);
  if (p.getString("token","").isEmpty()) return;
  try { c.startForegroundService(new Intent(c, Escucha.class).setAction("reiniciar")); } catch (Exception e) {}
 }
 static JSONObject pedir(String url, String token, String body) throws Exception {
  HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
  try { return ejecutar(c, token, body); } finally { c.disconnect(); }
 }
 static JSONObject ejecutar(HttpURLConnection c, String token, String body) throws Exception {
  c.setConnectTimeout(10000); c.setReadTimeout(35000); c.setInstanceFollowRedirects(false);
  if (!token.isEmpty()) c.setRequestProperty("Authorization", "Bearer " + token);
  if (body != null) {
   c.setRequestMethod("POST"); c.setDoOutput(true); c.setRequestProperty("Content-Type","application/json");
   try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes("UTF-8")); }
  }
  int status = c.getResponseCode();
  if (status == 401) throw new SecurityException("401");
  if (status < 200 || status >= 300) throw new IOException("HTTP " + status);
  ByteArrayOutputStream out = new ByteArrayOutputStream();
  try (InputStream in = c.getInputStream()) {
   byte[] buf = new byte[4096]; int n;
   while ((n = in.read(buf)) != -1) {
    out.write(buf,0,n);
    if (out.size() > 1024 * 1024) throw new IOException("respuesta");
   }
  }
  return new JSONObject(out.toString("UTF-8"));
 }
 @Override public void onCreate() { super.onCreate(); canal(); }
 @Override public IBinder onBind(Intent i) { return null; }
 void canal() {
  NotificationManager nm = (NotificationManager)getSystemService(NOTIFICATION_SERVICE);
  nm.createNotificationChannel(new NotificationChannel("escucha", MainActivity.t("Conexión con admira.live","Connection to admira.live"), NotificationManager.IMPORTANCE_LOW));
  nm.createNotificationChannel(new NotificationChannel("despertar", MainActivity.t("Despertar player","Wake player"), NotificationManager.IMPORTANCE_HIGH));
 }
 Intent player() {
  return new Intent(this,MainActivity.class).putExtra("despertar",true)
   .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
 }
 Notification notificacion() {
  PendingIntent abrir = PendingIntent.getActivity(this,0,player(),PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  PendingIntent parar = PendingIntent.getService(this,1,new Intent(this,Escucha.class).setAction("parar"),PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  return new Notification.Builder(this,"escucha")
   .setSmallIcon(android.R.drawable.ic_media_play)
   .setContentTitle("Admira Mix")
   .setContentText(MainActivity.t("Esperando órdenes de admira.live","Waiting for orders from admira.live"))
   .setContentIntent(abrir).setOngoing(true)
   .addAction(new Notification.Action.Builder(null,MainActivity.t("Detener","Stop"),parar).build())
   .build();
 }
 @Override public int onStartCommand(Intent i, int flags, int id) {
  startForeground(1,notificacion());
  if (i != null && "parar".equals(i.getAction())) {
   MainActivity.prefs(this).edit().putBoolean("activo",false).apply();
   activo=false; generacion++; stopForeground(true); stopSelf(); return START_NOT_STICKY;
  }
  if (MainActivity.prefs(this).getString("token","").isEmpty()) { stopSelf(); return START_NOT_STICKY; }
  if (!activo || (i != null && "reiniciar".equals(i.getAction()))) {
   activo=true;
   final int g=++generacion;
   try { if(conexion!=null) conexion.disconnect(); } catch(Exception e) {}
   new Thread(new Runnable(){ public void run(){ bucle(g); } },"admira-mix").start();
  }
  return START_STICKY;
 }
 void bucle(int g) {
  int fallos=0;
  while(activo && generacion==g) {
   SharedPreferences p=MainActivity.prefs(this);
   String token=p.getString("token","");
   if(token.isEmpty()) break;
   HttpURLConnection c=null;
   try {
    long desde=p.getLong("seq",0);
    c=(HttpURLConnection)new URL(MainActivity.BASE+"/fold-mix/api/ordenes?esperar=1&desde="+desde).openConnection();
    conexion=c;
    JSONObject d=ejecutar(c,token,null);
    if(!activo || generacion!=g) break;
    long seq=d.optLong("seq",desde);
    JSONArray os=d.optJSONArray("ordenes");
    boolean abrir=false;
    if(os!=null) for(int n=0;n<os.length();n++) {
     JSONObject o=os.getJSONObject(n);
     String a=o.optString("accion");
     if(o.optLong("seq")>desde && o.optLong("caduca")>System.currentTimeMillis() &&
        (a.equals("wake")||a.equals("play")||a.equals("next"))) abrir=true;
    }
    p.edit().putLong("seq",seq).apply();
    if(abrir && !MainActivity.visible) despertar();
    fallos=0;
    if(seq==desde) Thread.sleep(100);
   } catch(SecurityException e) {
    if(generacion==g) {
     p.edit().remove("token").putBoolean("activo",false).apply();
     activo=false; stopSelf();
    }
    break;
   } catch(Exception e) {
    fallos=Math.min(fallos+1,5);
    try { Thread.sleep(Math.min(30000,2000L*(1<<(fallos-1)))); } catch(InterruptedException x) { break; }
   } finally {
    if(c!=null) c.disconnect();
   }
  }
 }
 @SuppressWarnings("deprecation")
 void despertar() {
  try {
   PowerManager pm=(PowerManager)getSystemService(POWER_SERVICE);
   PowerManager.WakeLock w=pm.newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP,"AdmiraMix:despertar");
   w.acquire(10000);
  } catch(Exception e) {}
  Intent i=player();
  if(android.provider.Settings.canDrawOverlays(this)) {
   try { startActivity(i); return; } catch(Exception e) {}
  }
  PendingIntent pi=PendingIntent.getActivity(this,2,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
  Notification n=new Notification.Builder(this,"despertar")
   .setSmallIcon(android.R.drawable.ic_media_play).setContentTitle("Admira Mix")
   .setContentText(MainActivity.t("Toca para abrir el player","Tap to open the player"))
   .setContentIntent(pi).setAutoCancel(true).setCategory(Notification.CATEGORY_ALARM).build();
  ((NotificationManager)getSystemService(NOTIFICATION_SERVICE)).notify(2,n);
 }
 @Override public void onDestroy() {
  activo=false; generacion++;
  try { if(conexion!=null) conexion.disconnect(); } catch(Exception e) {}
  super.onDestroy();
 }
}
