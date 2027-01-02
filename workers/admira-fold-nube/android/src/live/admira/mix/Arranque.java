package live.admira.mix;
import android.content.*;
public class Arranque extends BroadcastReceiver {
 @Override public void onReceive(Context c, Intent i) {
  String a=i==null?"":i.getAction();
  if(Intent.ACTION_BOOT_COMPLETED.equals(a)||Intent.ACTION_MY_PACKAGE_REPLACED.equals(a)) Escucha.iniciar(c);
 }
}
