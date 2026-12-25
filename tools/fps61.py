"""Build the standalone performance test from the exact game bundle."""
from pathlib import Path as P
import sys
root=P(__file__).resolve().parents[1]
src=P(sys.argv[1]) if len(sys.argv)>1 else root/'build/Rift-Armada-61.html'
out=P(sys.argv[2]) if len(sys.argv)>2 else root/'build/Armada_1061_FPS.html'
s=src.read_text()
i=s.rindex('(function boot() {')
j=s.index('</script>',i)
out.write_text(s[:i]+(root/'tools/fps61.js').read_text()+'\n'+s[j:])
