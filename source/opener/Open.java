package o;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.widget.Toast;

/** Opens AnkiDroid as its own icon does, then closes. It can open nothing else. */
public class Open extends Activity {
  @Override protected void onCreate(Bundle saved) {
    super.onCreate(saved);
    Intent anki = getPackageManager().getLaunchIntentForPackage("com.ichi2.anki");
    if (anki != null) startActivity(anki);
    else Toast.makeText(this, "AnkiDroid is not installed.", Toast.LENGTH_LONG).show();
    finish();
  }
}
