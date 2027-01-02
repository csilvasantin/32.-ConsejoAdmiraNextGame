package live.admira.mix;

import android.app.*;
import android.content.*;
import android.graphics.Color;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.util.Locale;
import org.json.JSONObject;

public class MainActivity extends Activity {
 static volatile boolean visible = false;
 static final String BASE = "https://www.admira.live";
 WebView web;
 boolean esperandoPermiso = false;

 static boolean en() { return Locale.getDefault().getLanguage().equals("en"); }
 static String t(String es, String en) { return en() ? en : es; }
 static SharedPreferences prefs(Context c) { return c.getSharedPreferences("admira-mix", MODE_PRIVATE); }

 @Override public void onCreate(Bundle b) {
  super.onCreate(b);
  if (Build.VERSION.SDK_INT >= 27) { setShowWhenLocked(true); setTurnScreenOn(true); }
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON |
    WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON | WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
  inmersivo();
  tratar(getIntent());
 }
 @Override protected void onNewIntent(Intent i) {
  super.onNewIntent(i); setIntent(i); tratar(i);
 }
 void tratar(Intent i) {
  Uri u = i == null ? null : i.getData();
  if (u != null && "admiramix".equals(u.getScheme()) && "vincular".equals(u.getHost())) {
   final String codigo = u.getQueryParameter("codigo");
   i.setData(null);
   if (codigo == null || !codigo.matches("^mix-fold[58]\\.[a-f0-9]{64}$")) { configuracion(); return; }
   final String nombre = codigo.startsWith("mix-fold5.") ? "Fold 5" : "Fold 8";
   configuracion();
   new AlertDialog.Builder(this)
    .setTitle(t("Vincular este teléfono", "Link this phone"))
    .setMessage(t("¿Vincular este teléfono como ", "Link this phone as ") + nombre + "?")
    .setNegativeButton(t("Cancelar", "Cancel"), null)
    .setPositiveButton(t("Vincular", "Link"), (d, w) -> vincular(codigo))
    .show();
   return;
  }
  if (prefs(this).getString("token", "").isEmpty()) { configuracion(); return; }
  Escucha.iniciar(this);
  if (prefs(this).getBoolean("configurando", false) && (i == null || !i.getBooleanExtra("despertar", false))) {
   configuracion(); return;
  }
  mostrarPlayer(i != null && i.getBooleanExtra("despertar", false));
 }
 void vincular(final String codigo) {
  new Thread(() -> {
   try {
    JSONObject b = new JSONObject(); b.put("codigo", codigo);
    JSONObject r = Escucha.pedir(BASE + "/api/fold-nube-canje", "", b.toString());
    final String token = r.getString("token");
    if (!token.matches("^mix-fold[58]\\.[a-f0-9]{64}$")) throw new Exception("credencial");
    final String equipo = token.split("\\.")[0];
    JSONObject actual = Escucha.pedir(BASE + "/fold-mix/api/ordenes", token, null);
    long seq = actual.optLong("seq", 0);
    prefs(this).edit().putString("token", token).putString("equipo", equipo).putLong("seq", seq)
      .putBoolean("activo", true).putBoolean("configurando", true).apply();
    runOnUiThread(() -> {
     Escucha.reiniciar(this);
     if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED)
      requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1);
     configuracion();
     if (!Settings.canDrawOverlays(this)) permiso();
    });
   } catch (Exception e) {
    runOnUiThread(() -> new AlertDialog.Builder(this)
      .setMessage(t("No se pudo vincular. Vuelve a la página de configuración de admira.live e inténtalo de nuevo.",
                    "Could not link. Return to the admira.live setup page and try again."))
      .setPositiveButton("OK", null).show());
   }
  }).start();
 }
 void permiso() {
  esperandoPermiso = true;
  try {
   startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getPackageName())));
  } catch (Exception e) {
   startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION));
  }
 }
 @Override protected void onResume() {
  super.onResume();
  visible = web != null && !prefs(this).getBoolean("configurando", false);
  inmersivo();
  if (esperandoPermiso) { esperandoPermiso = false; configuracion(); }
 }
 @Override protected void onPause() { visible = false; super.onPause(); }
 void inmersivo() {
  getWindow().getDecorView().setSystemUiVisibility(
   View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
   View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
   View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
 }
 void liberarWeb() {
  if (web != null) {
   try { web.stopLoading(); web.loadUrl("about:blank"); web.destroy(); } catch (Exception e) {}
   web = null;
  }
 }
 Button boton(LinearLayout l, String texto, View.OnClickListener f) {
  Button b = new Button(this); b.setText(texto); b.setAllCaps(false); b.setOnClickListener(f); l.addView(b); return b;
 }
 void configuracion() {
  liberarWeb(); visible = false;
  ScrollView scroll = new ScrollView(this);
  LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.setPadding(36, 48, 36, 48);
  l.setBackgroundColor(Color.rgb(230,230,230)); scroll.addView(l);
  TextView titulo = new TextView(this); titulo.setText("Admira Mix"); titulo.setTextSize(28); titulo.setTextColor(Color.BLACK); l.addView(titulo);
  TextView texto = new TextView(this); texto.setTextSize(17); texto.setTextColor(Color.BLACK); texto.setPadding(0,24,0,24); l.addView(texto);
  final String token = prefs(this).getString("token", "");
  if (token.isEmpty()) {
   texto.setText(t("Abre la configuración en Chrome, inicia sesión y activa el despertar automático de este Fold.",
                   "Open setup in Chrome, sign in and activate automatic wake for this Fold."));
   boton(l, t("Abrir configuración", "Open setup"), v -> {
    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(BASE + "/fold-mix/configurar?lang=" + (en() ? "en" : "es")));
    i.setPackage("com.android.chrome");
    try { startActivity(i); } catch (Exception e) { i.setPackage(null); startActivity(i); }
   });
  } else {
   String nombre = "mix-fold5".equals(prefs(this).getString("equipo","")) ? "Fold 5" : "Fold 8";
   boolean permiso = Settings.canDrawOverlays(this);
   texto.setText(t("Vinculado como ", "Linked as ") + nombre + ".\n\n" +
     (permiso ? t("El despertar automático está permitido.", "Automatic wake is allowed.") :
                t("Permite mostrar sobre otras aplicaciones para abrir el player automáticamente.", "Allow display over other apps to open the player automatically.")) +
     "\n\n" + t("En Samsung, configura la batería de Admira Mix como «Sin restricciones».",
               "On Samsung, set Admira Mix battery usage to «Unrestricted»."));
   if (!permiso) boton(l, t("Permitir mostrar sobre otras aplicaciones", "Allow display over other apps"), v -> permiso());
   boton(l, t("Ajustes de batería", "Battery settings"), v ->
     startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()))));
   boton(l, t("Listo: abrir player", "Done: open player"), v -> {
    prefs(this).edit().putBoolean("configurando",false).putBoolean("activo",true).apply();
    Escucha.iniciar(this); mostrarPlayer(false);
   });
   boton(l, t("Dejar en segundo plano", "Keep in background"), v -> {
    prefs(this).edit().putBoolean("configurando",false).putBoolean("activo",true).apply();
    Escucha.iniciar(this); moveTaskToBack(true);
   });
   boton(l, t("Desvincular", "Unlink"), v -> new AlertDialog.Builder(this)
    .setMessage(t("¿Desvincular este teléfono?", "Unlink this phone?"))
    .setNegativeButton(t("Cancelar", "Cancel"), null)
    .setPositiveButton(t("Desvincular", "Unlink"), (d,w) -> {
      new Thread(() -> { try { Escucha.pedir(BASE + "/fold-mix/api/salir", token, "{}"); } catch(Exception e) {} }).start();
      stopService(new Intent(this, Escucha.class));
      prefs(this).edit().clear().apply();
      CookieManager.getInstance().removeAllCookies(null);
      WebStorage.getInstance().deleteAllData();
      configuracion();
    }).show());
  }
  setContentView(scroll);
 }
 void mostrarPlayer(boolean despertar) {
  prefs(this).edit().putBoolean("configurando",false).apply();
  final String token = prefs(this).getString("token","");
  final String equipo = prefs(this).getString("equipo","");
  if (token.isEmpty()) { configuracion(); return; }
  if (web != null && visible && despertar) { inmersivo(); return; }
  CookieManager cm = CookieManager.getInstance();
  cm.setAcceptCookie(true);
  cm.setCookie(BASE, "__Host-admira_fold=" + token + "; Path=/; Max-Age=34560000; HttpOnly; Secure; SameSite=Lax");
  cm.flush();
  if (web == null) {
   web = new WebView(this);
   web.setBackgroundColor(Color.BLACK);
   WebSettings s = web.getSettings();
   s.setJavaScriptEnabled(true);
   s.setDomStorageEnabled(true);
   s.setMediaPlaybackRequiresUserGesture(false);
   s.setAllowFileAccess(false);
   s.setAllowContentAccess(false);
   s.setUserAgentString(s.getUserAgentString() + " AdmiraMix/1.0");
   web.setWebViewClient(new WebViewClient() {
    @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
     Uri u = r.getUrl();
     return !("https".equals(u.getScheme()) && "www.admira.live".equals(u.getHost()) && u.getPath() != null && u.getPath().startsWith("/fold-mix/"));
    }
    @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
     if (r.isForMainFrame()) {
      final WebView actual = v;
      v.postDelayed(() -> { if (web == actual) cargar(true); }, 10000);
     }
    }
   });
   web.addJavascriptInterface(new Object() {
    @JavascriptInterface public void cerrar() {
     runOnUiThread(() -> {
      liberarWeb(); visible = false; moveTaskToBack(true);
     });
    }
   }, "AdmiraMixAndroid");
   setContentView(web);
   cargar(true);
  } else {
   setContentView(web);
   if (despertar) cargar(true);
  }
  visible = hasWindowFocus();
  inmersivo();
 }
 void cargar(boolean iniciar) {
  if (web == null) return;
  web.loadUrl(BASE + "/fold-mix/?device=" + prefs(this).getString("equipo","") +
    "&lang=" + (en() ? "en" : "es") + (iniciar ? "&iniciar=1" : ""));
 }
 @Override public void onWindowFocusChanged(boolean foco) {
  super.onWindowFocusChanged(foco);
  visible = foco && web != null;
  if (foco) inmersivo();
 }
 @Override public void onBackPressed() {
  if (web != null) prefs(this).edit().putBoolean("configurando",true).apply();
  configuracion();
 }
 @Override protected void onDestroy() { liberarWeb(); super.onDestroy(); }
}
