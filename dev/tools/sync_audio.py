"""Embed dist/engine-audio.js into dist/game.js (ENGINE_WORKLET_SRC). The game loads the
worklet from that embedded copy, so run this after every edit to engine-audio.js."""
import pathlib
d=pathlib.Path(__file__).resolve().parents[2]/'dist'
src=(d/'engine-audio.js').read_text().replace('\\','\\\\').replace('`','\\`').replace('${','\\${')
g=(d/'game.js').read_text();i=g.index('ENGINE_WORKLET_SRC=`')+len('ENGINE_WORKLET_SRC=`');j=g.index('`',i)
while g[j-1]=='\\':j=g.index('`',j+1)
(d/'game.js').write_text(g[:i]+src+g[j:]);print('embedded',len(src),'chars')
