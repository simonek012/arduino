# python3 build.py -> ../index.html + ../android/assets/index.html
import os
Z=os.path.dirname(os.path.abspath(__file__));r=lambda f:open(os.path.join(Z,f),encoding='utf-8').read()
js=lambda f:r(f).replace('</script','<\\/script')
h='''<!DOCTYPE html><html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Párty hry: Podvodník a Čelovka</title><meta name="theme-color" content="#10233b"><link rel="manifest" href="manifest.webmanifest"><link rel="icon" href="ikona-192.png"><link rel="apple-touch-icon" href="ikona-192.png">
<style>'''+r('styl.css')+'</style></head><body><main id="app"></main>\n'
for f in ['mqtt.min.js','qrcode.js']: h+='<script>'+js(f)+'</script>\n'
import json
zoz=lambda f:json.dumps([x for x in r(f).splitlines() if x.strip()],ensure_ascii=False)
h+='<script>const NIKDY2='+zoz('nikdy.txt')+',KTO2='+zoz('kto.txt')+';\n'+js('slova.js')+js('app.js').split('/* ================= SPOJENIE')[0]+'let peer=null;\n'+js('net-mqtt.js')+'\n/* ================= SPOJENIE'+js('app.js').split('/* ================= SPOJENIE')[1].replace('let peer=null,','let ',1)+'</script></body></html>\n'
for o in ['../index.html','../android/assets/index.html']: open(os.path.join(Z,o),'w',encoding='utf-8').write(h)
