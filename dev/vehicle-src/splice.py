import sys
import os
W=os.path.join(os.path.dirname(os.path.abspath(__file__)),'')
DIST=os.path.join(W,'..','..','dist','vehicle-models.js')
vm=open(DIST).read()
gen=open(W+'fleet-gen.js').read();cars=open(W+'fleet-cars.js').read()+'\n'+open(W+'fleet-cars2.js').read()+'\n'+open(W+'fleet-cars3.js').read()+'\n'+open(W+'fleet-cars4.js').read()+'\n'+open(W+'bikes.js').read()
marker='/* ===== FLEET (generated bodies) ===== */';end='/* ===== END FLEET ===== */'
if marker in vm:
    a=vm.index(marker);b=vm.index(end)+len(end);vm=vm[:a]+vm[b:]
i=vm.index('function build(id,paint=')
vm=vm[:i]+marker+'\n'+gen+'\n'+cars+'\n'+end+'\n'+vm[i:]
open(DIST,'w').write(vm)
