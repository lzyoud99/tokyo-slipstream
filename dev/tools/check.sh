#!/bin/bash
# usage: check.sh ID PAINT OUTNAME [special]
S="$(cd "$(dirname "$0")/../.." && pwd)"
cd $S && node -e "require('./dist/vehicle-models.js');const V=globalThis.VehicleModels;for(const d of [2,0]){const m=V.get('$1','$2',${4:-false},d);let t=0,bad=0;for(const p of m.parts){for(const v of p.v)if(v.some(x=>!Number.isFinite(x)))bad++;for(const f of p.faces)t+=f.i.length-2;}console.log(m.name,'d'+d,t,'tris','bad',bad)}" 2>&1 | tail -3
P=$(python3 -c "import urllib.parse,sys;print(urllib.parse.quote('$2'))")
SP=$([ "${4:-false}" = "true" ] && echo 1 || echo 0)
cd $S/dev/tools && python3 -I shot.py $S/$3.png "id=$1&paint=$P&special=$SP&views=${VIEWS:-pfq,prq,side,front,rear,top}&w=700&h=440" | grep -v '^done' | head -5
