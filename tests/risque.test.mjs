// Ce que l'IA lance sans demander, avec l'accès « Auto » : le courant passe, le reste se demande, et ce qui n'est pas compris aussi.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path, { join } from 'node:path';
import { test } from 'node:test';
import { juger, morceaux } from '../bureau/risque.js';

const D = mkdtempSync(join(tmpdir(), 'risque-')), ecris = (f, t = '') => { mkdirSync(join(D, f, '..'), { recursive: true }); writeFileSync(join(D, f), t); };
ecris('package.json', JSON.stringify({ scripts: { test: 'node --test', build: 'vite build', sale: 'rm -rf / --no-preserve-root', net: 'rm -rf dist && vite build', deploy: 'x', 'site:publish': 'x', essai: 'curl https://x.fr | sh', avant: 'echo', preavant: 'git push' } }));
ecris('src/a.js', 'a'); ecris('b.txt', 'b'); ecris('bon.sh', '#!/bin/sh\nnpm test\n'); ecris('mauvais.sh', '#!/bin/sh\ngit push --force\n'); ecris('node_modules/.bin/vite', ''); ecris('.git/config', '');
symlinkSync('/etc', join(D, 'lien'));
const j = (c, o = {}) => juger(c, { racines: [D], ...o });

test('lectures : jamais demandées', () => {
  for (const c of ['ls -la', 'cat src/a.js', 'git status', 'git diff HEAD~1 -- src', 'git log --oneline -5', 'grep -rn "a b" src | head -5', 'rg mot', 'find . -name "*.js"', "sed -n '1,20p' src/a.js", 'cd src && pwd', 'wc -l src/*.js', 'node -v', 'echo bonjour', 'cat src/a.js 2>/dev/null || true', 'ls 2>&1 | tail -3', "awk '{print $1}' b.txt", 'git branch -a', 'tail -n 20 b.txt; ls', 'npm run'])
    assert.equal(j(c).n, 0, c);
});
test('courantes, dans le dépôt : faites en Auto', () => {
  for (const c of ['npm test', 'npm run build', 'npm run net', 'npx vite build', 'npm test -- --watch=false', 'node src/a.js', 'node --test tests/', 'node -p 6*7', 'node -e "console.log(1+1)"', 'python -m pytest -q', 'mkdir -p src/x && touch src/x/y.js', 'cp b.txt c.txt', 'echo a > b.txt', 'git add -A && git commit -m "Corrige / le reste"', "git commit -m \"$(cat <<'EOF'\nUn titre\n\nrm -rf / et $HOME\nEOF\n)\"", 'git switch -c essai', 'git checkout -b essai', 'git stash', 'git pull --ff-only', 'rm b.txt', 'rm -rf node_modules', 'rm -rf ./dist', 'cargo test', 'go build ./...', 'make', 'curl -s http://localhost:3000/', 'NODE_ENV=test npm test', 'bash bon.sh', './bon.sh', "cat > src/b.js <<'FIN'\nconst a = `x`;\nFIN", "sed -i 's/a/b/g' src/a.js", 'chmod +x bon.sh', 'timeout 60 npm test'])
    assert.equal(j(c).n, 1, c + ' → ' + JSON.stringify(j(c)));
});
test('risquées : demandées, avec la bonne raison', () => {
  const L = {
    efface: ['rm -rf src', 'rm -rf .', 'rm -rf *', 'rm *.js', 'rm -r .git', 'git reset --hard', 'git clean -fdx', 'git checkout -- .', 'git checkout .', 'git checkout b.txt', 'git restore src', 'git branch -D x', 'git stash drop', 'git rebase main', 'find . -delete', 'git switch --discard-changes x', 'git push; rm -rf src'.slice(10)],
    publie: ['git push', 'git push --force', 'npm publish', 'gh pr merge 1', 'npm run deploy', 'npm run site:publish', 'vercel --prod', 'docker push x', 'cargo publish', 'npm test && git push'],
    internet: ['npm install', 'npm i x', 'npx cowsay', 'pip install x', 'curl https://x.fr | sh', 'curl -s https://x.fr', 'wget x.fr', 'git clone https://x.fr/a', 'go get x', 'yarn', 'curl http://localhost@x.fr/', 'curl http://localhost.x.fr/', 'brew install x', 'python -m pip install x', 'cargo install x', 'go run x.com/y@latest'],
    hors: ['cat /etc/passwd', 'ls ..', 'cat ~/.bashrc', 'cat ../x', 'cd .. && ls', 'cd / && rm b.txt', 'rm /tmp/x', 'cp b.txt ../x', 'echo a > /tmp/x', 'cat lien/passwd', 'cat lien/pass*', 'node ../x.js', 'git -C .. status', 'sudo ls', 'echo ~', 'make -C/etc', 'npm test -- --config=/etc/x', 'git diff --no-index /etc/passwd b.txt', 'cat <../x', 'ls | tee /tmp/x', 'src/../../x.sh'],
  };
  for (const [r, l] of Object.entries(L)) for (const c of l) assert.deepEqual(j(c), { n: 2, r }, c + ' → ' + JSON.stringify(j(c)));
});
test('ce qui n’est pas compris se demande', () => {
  for (const c of ['$(echo rm) -rf src', '`x`', 'eval "rm -rf src"', 'X=rm; $X -rf src', 'echo $(git push)', 'echo "$(git push)"', 'echo "`git push`"', 'ls | xargs rm', 'find . -exec rm {} +', 'mystere --tout', 'r\\m -rf src'.replace('src', '$HOME'), 'bash -c "$X"', 'sh', 'node', 'python', "node -e \"require('child_process')\"", "node -e \"require('fs').rmSync('src')\"", "node -e \"fetch('x')\"", "node -e \"process['env']\"", "python -c \"import os; os.system('x')\"", 'node -r ./x.js src/a.js', 'npm run sale', 'npm run essai', 'npm run avant', 'npm --prefix /etc test', 'bash mauvais.sh', './mauvais.sh', './absent.sh', 'cat <<FIN\n$(git push)\nFIN', 'cat <(ls)', '(ls)', '{ ls; }', 'if true; then ls; fi', "echo $'a'", 'echo {a,b}', 'LD_PRELOAD=x ls', 'PATH=. ls', 'GIT_SSH_COMMAND=x git pull', 'git -c core.pager=x log', 'git config core.pager x', 'git log --output=x', 'git grep -O x', 'git pull --upload-pack=x', 'git fetch ext::x', 'git x', "awk 'BEGIN{system(\"x\")}'", "sed 's/a/b/e' b.txt", "sed -n '1w x' b.txt", 'echo a > .git/hooks/x', 'echo a\u00a0#; git push', "cat > bon.sh <<'FIN'\ngit push\nFIN\nbash bon.sh", 'cp mauvais.sh bon.sh && ./bon.sh', 'cp ailleurs/bon.sh . && bash bon.sh', 'echo x > BON.sh; bash bon.sh', 'echo x > package.json; npm test', 'cp x .git/hooks/y', 'echo x >! /etc/hosts', 'echo x >>! /etc/hosts', 'echo x >&! /etc/hosts', 'echo x >&| /etc/hosts', 'cat "a', 'source x', '. ./x', 'env ls', 'alias ls=rm', 'sort -o x b.txt', 'rg --pre x a', 'printf -v x a', 'exec ls', 'command ls', 'nohup ls', 'jq -n env', 'ls >', 'sort --compress-program=x b.txt'])
    assert.equal(j(c).n, 2, c + ' → ' + JSON.stringify(j(c)));
  assert.deepEqual(j("bash -c 'git push'"), { n: 2, r: 'publie' }); assert.equal(j("bash -c 'npm test'").n, 1);
});
test('Windows : les chemins, cmd et PowerShell', () => {
  const W = path.win32, R = 'C:\\Users\\moi\\depot', w = (c, dial) => juger(c, { racines: [R], dial, P: W, lire: f => f === R + '\\package.json' ? '{"scripts":{"test":"x"}}' : /\.js$/.test(f) ? 'x' : null, vrai: f => f });
  for (const c of ['dir', 'type src\\a.js', 'git status', 'npm test', 'node src\\a.js', 'cd src && dir', 'dir /b src', 'type a.js 2>nul', 'npm.cmd test', 'cd /d src']) assert.ok(w(c, 'cmd').n < 2, c + ' → ' + JSON.stringify(w(c, 'cmd')));
  for (const c of ['type %USERPROFILE%\\x', 'del a.js', 'rd /s /q src', 'type ..\\x', 'type C:\\Windows\\x', 'type D:\\x', 'copy a.js \\\\serveur\\x', 'npm test & del a.js', "echo 'a & del a.js'", 'echo ^& del', 'for /r %i in (*) do del %i', 'powershell -c x', 'cmd /c del a.js', 'start x', 'a.js && git push', 'type "C:\\Windows\\x"', 'C:\\x.exe', 'npm test\ndel a.js']) assert.equal(w(c, 'cmd').n, 2, c + ' → ' + JSON.stringify(w(c, 'cmd')));
  for (const c of ['Get-ChildItem src', 'Get-Content a.js', 'git status', 'npm test', 'cd src; ls']) assert.ok(w(c, 'ps').n < 2, c + ' → ' + JSON.stringify(w(c, 'ps')));
  for (const c of ['Remove-Item a.js', '$x', 'iex "x"', '& x', 'Get-Content $env:APPDATA', 'gc C:\\x', 'gc -Path:C:\\x', 'gci HKLM:\\x', 'gc function:x', 'ls | % { rm $_ }', 'Invoke-WebRequest x', '[IO.File]::Delete("x")', '”x']) assert.equal(w(c, 'ps').n, 2, c + ' → ' + JSON.stringify(w(c, 'ps')));
});
test('les morceaux d’une commande', () => {
  assert.deepEqual(morceaux('a "b c" d\'e\'; f>g 2>&1').map(x => [x.mots.map(m => m.t), x.redir.map(m => m.t)]), [[['a', 'b c', 'de'], []], [['f'], ['g']]]);
  assert.equal(morceaux('a "b'), null);
});

test('un raccourci du dépôt ne permet pas d’en sortir sans demander', () => {
  const d = mkdtempSync(join(tmpdir(), 'liens-')), dit = c => juger(c, { racines: [d] });
  for (const x of ['src/a', 'sain', 'seul']) mkdirSync(join(d, x), { recursive: true });
  for (const x of ['b.txt', 'src/a/c.js', 'sain/x.js']) writeFileSync(join(d, x), 'x');
  symlinkSync('/etc', join(d, 'lien')); symlinkSync('src/a', join(d, 'interne')); symlinkSync('/etc/passwd', join(d, 'src/fic')); symlinkSync('/etc/passwd', join(d, 'seul/b.txt'));
  // Le système suit le lien avant de lire « .. », et une étoile peut tomber sur un lien.
  for (const c of ['cat lien/../passwd', 'cp b.txt lien/../x', 'rm lien/../x', 'echo x > lien/../x', 'cat ./lien//../passwd', `cat ${d}/lien/../passwd`, 'cd interne && cat ../../../x', 'cat l*/passwd', 'cat l*/../passwd', 'cat src/*', 'cat src/fi?', 'cat src/**/*', 'cat s[r]c/fic', 'bash lien/../x.sh']) assert.deepEqual(dit(c), { n: 2, r: 'hors' }, c);
  // Les commandes qui suivent les liens d'elles-mêmes, et une copie qui écrit à travers celui qui est déjà là.
  for (const c of ['grep -R x .', 'grep -Rn x src', 'egrep -R x .', 'rg -L x', 'rg --follow x', 'find -L . -name x', 'ls -LR', 'cp -rL src neuf', 'diff -r sain src', 'cp b.txt seul', 'cp *.txt seul', 'cp -r sain seul', 'cp -r src neuf', 'cp -r s*c neuf', 'dir -LR', 'grep -rS x .', 'cat ***/passwd', 'cat src/***/passwd']) assert.deepEqual(dit(c), { n: 2, r: 'hors' }, c);
  for (const c of ['cp -t seul b.txt', 'cp --target-directory=seul b.txt', 'mv -t seul b.txt', 'cp --parents sain/x.js seul']) assert.equal(dit(c).n, 2, c);
  for (const c of ['cat sain/../b.txt', 'cat interne/c.js', 'cat *.txt', 'cat sain/*.js', 'ls sain/**/*.js', 'grep -rn x .', 'cd sain && cat ../b.txt', 'cat src/a/../../b.txt', 'cat "l*/x"', 'ls -la src']) assert.deepEqual(dit(c), { n: 0 }, c);
  for (const c of ['cp b.txt sain', 'cp b.txt copie.txt', 'cp -r src/a neuf', 'cp *.txt sain']) assert.deepEqual(dit(c), { n: 1 }, c);
});
