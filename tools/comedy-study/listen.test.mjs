import test from 'node:test';
import assert from 'node:assert/strict';
import {listeningPage} from './listen.mjs';

const line='voice/yaml-a.wav\t师父\t"</script>\\n教我"\n';
const ok='check: OK /a b/episode.yml (1 scene(s), 1 spoken take(s))\n';

test('listen uses completed recording sheet, escapes script and lists each local take',()=>{
  const html=listeningPage('npm run\n'+line+ok);
  assert.match(html,/src="voice\/yaml-a.wav"/);
  assert.match(html,/师父/);
  assert.match(html,/&lt;\/script&gt;\n教我/);
});
test('listen rejects truncated, unsafe, ambiguous and empty sheets',()=>{
  for(const sheet of [line,ok,line.replace('yaml-a','../a')+ok,line+line+ok,line+ok.replace('1 spoken','2 spoken')])
    assert.throws(()=>listeningPage(sheet));
});
