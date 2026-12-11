# Configura il progetto Android generato da Capacitor: orizzontale, schermo intero, icone, versione
import os, re, shutil, glob
A = 'android/app/src/main'
m = open(f'{A}/AndroidManifest.xml').read()
m = m.replace('<activity', '<activity android:screenOrientation="sensorLandscape"', 1)
open(f'{A}/AndroidManifest.xml', 'w').write(m)
st = open(f'{A}/res/values/styles.xml').read()
extra = '<item name="android:windowFullscreen">true</item><item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item><item name="android:windowBackground">@android:color/black</item>'
st = re.sub(r'(<style name="AppTheme.NoActionBar"[^>]*>)', r'\1' + extra, st)
st = re.sub(r'(<style name="AppTheme.NoActionBarLaunch"[^>]*>)', r'\1<item name="android:windowFullscreen">true</item>', st)
open(f'{A}/res/values/styles.xml', 'w').write(st)
for d in glob.glob('build/icons/mipmap-*'):
    dst = f'{A}/res/{os.path.basename(d)}'
    os.makedirs(dst, exist_ok=True)
    for f in os.listdir(d): shutil.copy(f'{d}/{f}', f'{dst}/{f}')
shutil.rmtree(f'{A}/res/mipmap-anydpi-v26', ignore_errors=True)
act = glob.glob(f'{A}/java/**/MainActivity.java', recursive=True)[0]
open(act, 'w').write('''package com.agonyapp.thepassengers;

import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    super.onCreate(savedInstanceState);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    hide();
  }
  @Override
  public void onWindowFocusChanged(boolean hasFocus) {
    super.onWindowFocusChanged(hasFocus);
    if (hasFocus) hide();
  }
  private void hide() {
    getWindow().getDecorView().setSystemUiVisibility(
      View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
      View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
  }
}
''')
n = os.environ.get('GITHUB_RUN_NUMBER', '1')
g = open('android/app/build.gradle').read()
g = re.sub(r'versionCode \d+', f'versionCode {n}', g)
g = re.sub(r'versionName "[^"]*"', f'versionName "1.0.{n}"', g)
# firma sempre con la stessa chiave (build/debug.keystore): così gli aggiornamenti si installano sopra
sign = """android {
    signingConfigs {
        debug {
            storeFile file('../../build/debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
    }
"""
g = g.replace('android {', sign, 1)
open('android/app/build.gradle', 'w').write(g)
print('Android configurato, versione 1.0.' + n)
