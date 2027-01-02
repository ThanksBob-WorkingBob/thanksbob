// Ce qu'une commande demandée par l'IA peut faire, pour ne demander l'accord que quand il compte (réglage « Accès de Bob », demande du propriétaire).
// Rien n'est lancé ici. La règle est à sens unique : ce qui n'est pas compris se demande. Une variable, une commande dans une commande ou un programme inconnu ne sont donc jamais « courants ».
// Limite connue : un programme du dépôt (node x.js, npm test) fait ce qu'il veut une fois lancé. Le point de retour rend les fichiers du dépôt, pas ceux d'ailleurs.
import { lstatSync, readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';

/** 0 : lecture seule ; 1 : courante, dans le dépôt ; 2 : à demander. `r` dit pourquoi : efface, publie, internet, hors, inconnue. */
const LIT = { n: 0 }, COURANT = { n: 1 }, non = r => ({ n: 2, r }), INCONNUE = non('inconnue'), EFFACE = non('efface'), PUBLIE = non('publie'), INTERNET = non('internet'), HORS = non('hors');
// Ce qu'un outil refait tout seul : l'effacer ne perd rien.
const REFAIT = 'node_modules|dist|build|out|target|coverage|__pycache__|\\.next|\\.nuxt|\\.cache|\\.turbo|\\.pytest_cache|\\.parcel-cache|tmp', REFAITS = new RegExp(`^(${REFAIT})$`);
const DANGER = new RegExp(`\\b(sudo|doas|curl|wget|ssh|scp|sftp|rsync|shutdown|reboot|mkfs\\S*|dd|chown|killall|pkill|crontab|gh|aws|gcloud|kubectl|terraform|deploy|publish)\\b|\\brm\\s+(-\\w+\\s+)*-\\w*[rR]\\w*\\s+(?!["']?(\\./)?(${REFAIT})["']?/?(\\s|$|[;&|]))|\\brm\\b[^;&|\\n]*(\\.\\.|~|\\$|\\s/)|\\bgit\\s+(push|clean|reset\\s+--hard)|\\$HOME|\\beval\\b`);
// Du code écrit dans la commande elle-même (node -e, python -c) : seuls un calcul et l'affichage d'un texte simple passent. Une liste de mots interdits se contourne toujours ('chil'+'d_process').
const CALCUL = '[\\d\\s+\\-*/%().,]', TEXTE_SIMPLE = `'[\\w .,:!?-]*'|"[\\w .,:!?-]*"`, SIMPLE = new RegExp(`^(?:${CALCUL}+|\\s*(?:console\\.log|print)\\s*\\((?:${CALCUL}|${TEXTE_SIMPLE})*\\)\\s*;?\\s*)$`);
// Un programme du dépôt qui nomme un fichier de clés se demande : lancé, il pourrait l'écrire à l'écran, donc à l'IA.
const CLES = /['"`\/\\]\.env\b(?!\.(example|sample|template))|id_(rsa|dsa|ecdsa|ed25519)|\.(pem|p12|pfx|keystore)\b|\.ssh\b|\.(npmrc|netrc|pypirc|git-credentials)\b/i;
// Ce qui fait suivre les liens à une commande : elle peut alors sortir du dépôt sans qu'aucun mot ne le dise.
const SUIT = { grep: /^(-\w*[RS]|--deref)/, rg: /^(-\w*L|--follow)/, fd: /^(-\w*L|--follow)/, find: /^(-[HP]*L|-follow$)/, ls: /^(-\w*L|--deref|-[Ff][Oo][Ll])/, du: /^(-\w*[LD]|--deref)/, tree: /^-\w*l/, cp: /^(-\w*[LH]|--deref)/, diff: /^(-\w*r|--rec)/ }, MAX = 20000;
/** Une étoile, en règle. Large exprès : au moindre doute, tout correspond. */
const motif = x => x.includes('[') || x.split('*').length > 6 ? /^/ : new RegExp('^' + x.replace(/[.+^${}()|\]\\]/g, '\\$&').replace(/\*+/g, '.*').replace(/\?/g, '.') + '$', 'i');
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?([/?#]|$)/i;

// Ce qui lance des commandes sans repasser ici : les hooks de Git, les réglages et hooks des outils d'IA, les serveurs MCP du dépôt, les actions de GitHub, les tâches de VS Code. Y écrire se demande.
const LANCEUR = /(^|[\\/])(\.git|\.claude|\.husky)([\\/]|$)|(^|[\\/])\.mcp\.json$|(^|[\\/])\.github[\\/]workflows([\\/]|$)|(^|[\\/])\.vscode[\\/]tasks\.json$/i;
/** Un fichier du dépôt qui lance des commandes tout seul. */
export const lanceur = p => LANCEUR.test(String(p ?? ''));

// ---------- Les outils de fabrication et de vérification ----------
// Par outil, ce qui est permis et rien d'autre : une option qui n'est pas ici se demande. C'est ainsi que « make --eval », « rake -e », « cmake -E », « jest --config '{…}' » ou « cargo --config » ne passent plus.
// b : les options seules (ou collées à leur valeur) ; v : celles dont la valeur est un texte libre ; f : celles dont la valeur est un fichier ou un nom (jamais un réglage écrit sur place, ni l'entrée standard) ;
// s : les sous-commandes ; d : le deuxième mot, après une sous-commande ; n : ce que les autres mots doivent être (libres sinon : des fichiers, des filtres).
const COMMUN = /-h|--help|--version|-V|-v+|-q+|--verbose|--quiet|--silent|--(?:no-)?colou?rs?/, FICHIER = /^(?!\s*[{[])[^;|&$`<>\n]*$/, SIMPLE_VAL = /^[\w.,:+-]*$/;
// Une variable donnée à make ou à rake : un nom qui ne choisit ni le terminal ni un programme, une valeur sans espace ni signe du terminal.
const VAR = /(?!(?:SHELL|MAKE\w*|GNUMAKEFLAGS|PATH|ENV|BASH_ENV|IFS|CC|CXX|CPP|LD|AR|AS|RM|RUBYOPT|RUBYLIB|NODE_OPTIONS|PERL5\w+|PYTHON\w*|JAVA_TOOL_OPTIONS|_JAVA_OPTIONS|GIT_\w+|LD_\w+|DYLD_\w+|EDITOR|PAGER|\w*(?:CMD|COMMAND|WRAPPER|LAUNCHER|EXEC|SHELL))=)[A-Za-z_]\w*=[\w.,:\/+-]*/;
const C_CPP = { b: /-[cSEw]|-g[\w-]*|-O\w*|-W[a-z][\w=+-]*|-pedantic(?:-errors)?|-std=[\w+:]+|-f(?:no-)?(?:PIC|PIE|pic|pie|lto|openmp|omit-frame-pointer|exceptions|rtti|strict-aliasing|stack-protector(?:-\w+)?|sanitize=[\w,-]+|diagnostics-color(?:=\w+)?|color-diagnostics|visibility=\w+|permissive|common|inline|syntax-only|profile-arcs|test-coverage|max-errors=\d+|fast-math|wrapv|signed-char|unsigned-char)|-m(?:64|32|(?:arch|tune|cpu|fpu)=[\w.+-]+|avx\w*|sse[\w.]*)|-D\w+(?:=[\w.+-]*)?|-U\w+|-l[\w+.-]+|-pthread|-shared|-static|-pipe|-rdynamic|--coverage|-M[MDGP]*|-dumpversion|-dumpmachine|-print-[\w-]+|-[IL][\w.\/+-]+/, v: /-x|-D|-U|-l|-arch|-framework/, f: /-o|-I|-L|-isystem|-iquote|-include|-MF|-MT|-MQ/, n: /(?!@)[^]*/ };
const COUVERTURE = { b: /--all|-a|--check-coverage|--(?:no-)?clean|--per-file|--skip-full|--skip-empty|-s|--show-process-tree|--(?:no-)?cache|--(?:no-)?instrument|--(?:no-)?source-map|--produce-source-map|--exclude-after-remap|--exclude-node-modules|--100|--merge-async|--omit-relative|--allowExternal/, v: /-r|--reporter|--lines|--functions|--branches|--statements|-e|--extension|--watermarks/, f: /-n|--include|-x|--exclude|--src|-o|--report-dir|--reports-dir|-t|--temp-dir|--temp-directory|--cwd|--nycrc-path|-c|--config/ };
const SUR = Object.fromEntries(Object.entries({
  // Aucune option de tsc ni d'esbuild ne lance quoi que ce soit.
  tsc: { b: /--?[A-Za-z]+/, n: /(?!@)[^]*/ },
  esbuild: { b: /--(?!serve)[a-z][\w-]*(?::[^=]*)?(?:=[^]*)?/ },
  eslint: { b: /--fix|--fix-dry-run|--(?:no-)?cache|--debug|--no-eslintrc|--no-config-lookup|--no-ignore|--no-inline-config|--report-unused-disable-directives|--no-error-on-unmatched-pattern|--no-warn-ignored|--pass-on-no-patterns|--exit-on-fatal-error|--env-info|--print-config|--stats/, v: /--ext|--max-warnings|--fix-type|--rule|--global|--env|--cache-strategy|--report-unused-disable-directives-severity/, f: /-c|--config|-f|--format|-o|--output-file|--ignore-path|--ignore-pattern|--cache-location|--cache-file|--parser|--plugin|--rulesdir|--resolve-plugins-relative-to/ },
  prettier: { b: /--check|-c|--write|-w|--list-different|-l|--no-config|--no-editorconfig|--ignore-unknown|-u|--no-error-on-unmatched-pattern|--(?:no-)?cache|--single-quote|--no-semi|--jsx-single-quote|--bracket-same-line|--no-bracket-spacing|--use-tabs|--with-node-modules|--single-attribute-per-line|--experimental-[\w-]+/, v: /--tab-width|--print-width|--trailing-comma|--arrow-parens|--end-of-line|--prose-wrap|--quote-props|--log-level|--loglevel|--parser|--cache-strategy|--html-whitespace-sensitivity|--embedded-language-formatting|--config-precedence/, f: /--config|--ignore-path|--plugin|--cache-location|--stdin-filepath|--find-config-path|--file-info/ },
  stylelint: { b: /--fix|--cache|--allow-empty-input|--aei|--disable-default-ignores|--di|--report-[\w-]+|--rd|--risd|--rdd|--ignore-disables|--id|--quiet-deprecation-warnings/, v: /--max-warnings|--mw|--cache-strategy/, f: /-c|--config|--config-basedir|-i|--ignore-path|--ip|--ignore-pattern|-f|--formatter|--custom-formatter|--custom-syntax|-o|--output-file|--cache-location/ },
  biome: { s: /check|lint|format|ci|version|rage|explain/, b: /--write|--fix|--unsafe|--apply|--apply-unsafe|--staged|--changed|--no-errors-on-unmatched|--error-on-warnings|--(?:formatter|linter|organize-imports|assist)-enabled|--vcs-[\w-]+|--files-ignore-unknown|--json/, v: /--max-diagnostics|--diagnostic-level|--reporter|--since|--only|--skip|--log-level|--log-kind|--indent-style|--indent-width|--line-width|--quote-style/, f: /--config-path|--stdin-file-path/ },
  jest: { b: /--watch|--watchAll|--(?:no-)?coverage|--collectCoverage|--ci|--bail|-b|--runInBand|-i|--passWithNoTests|--detectOpenHandles|--detectLeaks|--forceExit|--(?:no-)?cache|--clearCache|--onlyChanged|-o|--lastCommit|--listTests|--json|--updateSnapshot|-u|--useStderr|--expand|-e|--noStackTrace|--errorOnDeprecated|--logHeapUsage|--showConfig|--showSeed|--findRelatedTests|--all|--randomize|--onlyFailures|-f|--(?:no-)?watchman|--injectGlobals|--(?:clear|reset|restore)Mocks|--resetModules|--workerThreads|--debug/, v: /-t|--testNamePattern|--testPathPatterns?|--testPathIgnorePatterns|--maxWorkers|-w|--testTimeout|--changedSince|--shard|--seed|--maxConcurrency|--coverageProvider|--coverageReporters|--coverageThreshold|--collectCoverageFrom|--selectProjects|--ignoreProjects|--bail|--workerIdleMemoryLimit/, f: /-c|--config|--rootDir|--roots|--coverageDirectory|--outputFile|--cacheDirectory|--env|--testEnvironment|--projects|--reporters/ },
  vitest: { b: /--run|--watch|-w|--coverage|--ui|--passWithNoTests|--globals|--dom|--changed|--(?:no-)?cache|--update|-u|--hideSkippedTests|--(?:no-)?isolate|--(?:no-)?file-parallelism|--(?:no-)?fileParallelism|--allowOnly|--typecheck|--(?:no-)?open|--(?:no-)?clearScreen|--expand-snapshot-diff|--logHeapUsage|--(?:coverage|sequence|typecheck|browser)\.[\w.]+/, v: /-t|--testNamePattern|--reporter|--pool|--environment|--testTimeout|--hookTimeout|--teardownTimeout|--bail|--retry|--shard|--project|--mode|--maxWorkers|--minWorkers|--maxConcurrency|--exclude|--changed|--browser|--slowTestThreshold|--logLevel|--(?:coverage|sequence|poolOptions|browser)\.[\w.]+/, f: /-c|--config|-r|--root|--dir|--outputFile(?:\.\w+)?|--workspace/ },
  mocha: { b: /--watch|-w|--bail|-b|--(?:no-)?exit|--recursive|--parallel|-p|--check-leaks|--forbid-only|--forbid-pending|--full-trace|--inline-diffs|--async-only|-A|--allow-uncaught|--dry-run|--fail-zero|--no-config|--no-package|--(?:no-)?diff|--sort|-S|--invert|-i|--no-timeouts?|-c|--delay/, v: /-g|--grep|-f|--fgrep|-t|--timeouts?|-s|--slow|--retries|-j|--jobs|-u|--ui|--extension|--watch-extensions/, f: /-R|--reporter|-O|--reporter-options?|--config|--package|--spec|--ignore|--exclude|--file|--watch-files|--watch-ignore|-r|--require|--import|--loader/ },
  ava: { b: /--watch|-w|--fail-fast|--serial|-s|--tap|-t|--update-snapshots|-u|--no-worker-threads/, v: /-m|--match|-T|--timeout|-c|--concurrency/, f: /--config/ },
  c8: COUVERTURE, nyc: COUVERTURE,
  playwright: { s: /test|show-report|merge-reports|show-trace/, b: /--headed|--debug|--ui|--list|--forbid-only|--fully-parallel|--pass-with-no-tests|--update-snapshots|-u|-x|--last-failed|--only-changed|--no-deps|--ignore-snapshots|--fail-on-flaky-tests/, v: /-g|--grep|--grep-invert|--project|--workers|-j|--retries|--timeout|--global-timeout|--max-failures|--repeat-each|--reporter|--shard|--trace|--browser|--update-snapshots|--ui-port|--only-changed|--update-source-method/, f: /-c|--config|--output|--tsconfig/ },
  cypress: { s: /run|open|verify|info|version/, b: /--headed|--headless|--e2e|--component|--no-exit|--(?:no-)?runner-ui/, v: /-b|--browser|-p|--port|-c|--config|-e|--env/, f: /-s|--spec|-C|--config-file|-P|--project|-r|--reporter|-o|--reporter-options/ },
  webpack: { b: /--watch|-w|--progress|--json|--analyze|--(?:no-)?hot|--(?:no-)?open|--bail|--profile|--no-stats|--no-devtool|--no-watch|--fail-on-warnings|--merge|-m|--disable-interpret|--no-cache|--(?:no-)?optimization-minimize|--(?:no-)?live-reload|--history-api-fallback|--compress/, v: /--mode|--env|--node-env|--target|-t|--devtool|-d|--stats|--name|--port|--config-name|--define-process-env-node-env|--output-filename|--output-public-path/, f: /-c|--config|--entry|-o|--output-path|--context|--static|--static-directory/ },
  vite: { b: /--(?:no-)?open|--cors|--strictPort|--force|--ssr|--ssrManifest|--manifest|--(?:no-)?emptyOutDir|--watch|-w|--(?:no-)?minify|--sourcemap|--(?:no-)?clearScreen|--debug|-d|--profile|--host=(?:localhost|127\.0\.0\.1)/, v: /--port|--mode|-m|--base|--logLevel|-l|--target|--filter|-f|--minify|--sourcemap|--assetsInlineLimit/, f: /-c|--config|--outDir|--assetsDir|--ssr/ },
  rollup: { b: /-w|--watch|-c|--compact|--(?:no-)?treeshake|--(?:no-)?strict|--failAfterWarnings|-m|--sourcemap|--bundleConfigAsCjs/, v: /-f|--format|-n|--name|-e|--external|-g|--globals|--environment|--exports|--logLevel|--sourcemap|--validate/, f: /-i|--input|-o|--file|-d|--dir|--config/ },
  parcel: { b: /--no-cache|--no-source-maps|--no-autoinstall|--no-hmr|--open|--no-optimize|--no-scope-hoist|--no-content-hash|--lazy|--detailed-report|--profile/, v: /-p|--port|--target|--log-level|--public-url|--hmr-port|--reporter/, f: /--dist-dir|--cache-dir|--config/ },
  next: { s: /dev|build|start|lint|info|typegen|export/, b: /--turbo|--turbopack|--webpack|--debug|-d|--profile|--no-lint|--no-mangling|--experimental-[\w-]+|--fix|--strict|--no-cache/, v: /-p|--port|--max-warnings|--ext|--format/, f: /--dir|--file|-c|--config|--cache-location|--output-file/ },
  nuxt: { s: /dev|build|generate|preview|start|typecheck|prepare|analyze|info|cleanup/, b: /--no-clear|--open|-o/, v: /-p|--port|--logLevel/, f: /--cwd|--dotenv|--envName/ },
  astro: { s: /dev|build|preview|check|sync|info/, b: /--open|--watch|--force|--devOutput/, v: /--port|--mode|--base|--site|--minimumFailingSeverity|--minimumSeverity/, f: /--config|--root|--outDir|--tsconfig/ },
  'svelte-check': { b: /--watch|--fail-on-warnings|--preserveWatchOutput|--no-tsconfig/, v: /--output|--threshold|--compiler-warnings|--diagnostic-sources|--ignore/, f: /--tsconfig|--workspace/ },
  turbo: { s: /run|watch|ls|query|daemon|build|test|lint|dev|typecheck|check|check-types|type-check|format|start|clean|e2e|ci/, b: /--parallel|--continue|--force|--no-cache|--(?:no-)?daemon|--dry|--dry-run|--graph|--affected|--summarize|--only/, v: /--filter|-F|--concurrency|--output-logs|--log-order|--env-mode|--ui|--log-prefix|--cache-workers|--global-deps|--verbosity|--cache/, f: /--cwd|--cache-dir|--root-turbo-json|--profile/ },
  nx: { s: /run|run-many|affected|show|list|report|graph|reset|daemon|format|format:check|format:write|build|test|lint|serve|e2e|typecheck|dev|start|preview|storybook|build-storybook|component-test|check/, b: /--parallel|--skip-nx-cache|--skipNxCache|--all|--uncommitted|--untracked|--prod|--watch|--ci|--coverage|--nx-bail|--nxBail|--skip-sync|--graph|--json|--web/, v: /-t|--targets?|-p|--projects?|--exclude|--base|--head|--configuration|-c|--parallel|--output-style|--outputStyle|--files|--testNamePattern|--testFile|--testPathPattern|--port/ },
  pytest: { b: /-x|--exitfirst|--lf|--last-failed|--ff|--failed-first|--nf|--new-first|-s|-l|--showlocals|--collect-only|--co|--cache-clear|--cache-show|--no-header|--no-summary|--strict-markers|--strict-config|--disable-warnings|--doctest-modules|--sw|--stepwise|--stepwise-skip|--setup-show|--setup-only|--setup-plan|--fixtures|--markers|-r\w+|--cov|--cov-branch|--no-cov|--pyargs|-pno:\w+|-p=no:\w+|-n\d+|-rA/, v: /-k|-m|-n|--maxfail|--tb|--durations|--durations-min|--cov|--cov-report|--cov-fail-under|--timeout|--color|-W|--pythonwarnings|--log-level|--log-cli-level|--import-mode|--junit-prefix|--dist|--reruns|--reruns-delay|--count|--capture/, f: /-c|--rootdir|--junitxml|--junit-xml|--basetemp|--ignore|--ignore-glob|--deselect|--confcutdir|--cov-config|--html/ },
  mypy: { b: /--strict|--ignore-missing-imports|--pretty|--(?:no-)?incremental|--check-untyped-defs|--(?:disallow|warn|show|hide|allow|implicit)-[\w-]+|--no-(?:implicit|strict|warn|color|error|namespace|site)-[\w-]+|--namespace-packages|--explicit-package-bases|--local-partial-types|--extra-checks/, v: /--python-version|--platform|--follow-imports|-p|--package|-m|--module|--exclude|--enable-error-code|--disable-error-code|--always-true|--always-false|--enable-incomplete-feature/, f: /--config-file|--cache-dir|--junit-xml|--(?:html|txt|cobertura-xml|any-exprs|linecount)-report|--custom-typeshed-dir/ },
  ruff: { s: /check|format|rule|linter|config|clean|version/, b: /--fix|--unsafe-fixes|--no-fix|--fix-only|--diff|--check|--watch|-w|--show-fixes|--show-settings|--show-files|--statistics|--no-cache|-n|--isolated|--(?:no-)?preview|--exit-zero|--exit-non-zero-on-fix|--(?:no-)?force-exclude|--(?:no-)?respect-gitignore|--add-noqa|-e|--all/, v: /--select|--ignore|--extend-select|--extend-ignore|--per-file-ignores|--fixable|--unfixable|--line-length|--target-version|--output-format|--exclude|--extend-exclude|--range/, f: /--config|--cache-dir|-o|--output-file|--stdin-filename/ },
  black: { b: /--check|--diff|--fast|--safe|-S|--skip-string-normalization|-C|--skip-magic-trailing-comma|--preview|--unstable|--pyi|--ipynb|-x/, v: /-l|--line-length|-t|--target-version|--include|--exclude|--extend-exclude|--force-exclude|--required-version|-W|--workers/, f: /--config|--stdin-filename/ },
  flake8: { b: /--count|--statistics|--show-source|--exit-zero|--benchmark|--isolated|--disable-noqa/, v: /--select|--ignore|--extend-select|--extend-ignore|--max-line-length|--max-complexity|--max-doc-length|--per-file-ignores|--exclude|--extend-exclude|--filename|--format|-j|--jobs|--indent-size/, f: /--config|--append-config|--output-file/ },
  isort: { b: /-c|--check|--check-only|--diff|--df|--atomic|--float-to-top|--only-modified|--om|--show-files|--skip-gitignore|--gitignore|--force-single-line-imports|--sl|--combine-as|--ca|--filter-files|--overwrite-in-place/, v: /--profile|-l|--line-length|-w|--multi-line|-m|--skip|-s|--skip-glob|--sg|--extend-skip|--extend-skip-glob|--py|--python-version|-j|--jobs|--src|--src-path|-p|--project|--known-[\w-]+|-o|--thirdparty|-t|--top/, f: /--settings-path|--sp|--settings-file|--settings/ },
  pylint: { b: /-E|--errors-only|--exit-zero|-r[yn]|-s[yn]|--list-msgs/, v: /--disable|-d|--enable|-e|--jobs|-j|--fail-under|--fail-on|--output-format|-f|--msg-template|--ignore|--ignore-patterns|--ignore-paths|--max-line-length|--confidence|--good-names|--recursive|--reports|--score|--py-version/, f: /--rcfile|--output/ },
  tox: { b: /-r|--recreate|-p|--parallel|--notest|--sdistonly|--skip-missing-interpreters|-a|--listenvs|-l|--listenvs-all|--showconfig|--skip-pkg-install|--develop|--no-provision/, v: /-e|-p|--parallel|-f|-m|--skip-env|--colored|--hashseed/, f: /-c|--conf|--workdir|--root|--result-json/ },
  coverage: { s: /run|report|html|xml|json|lcov|erase|combine|annotate|debug/, b: /-m|--show-missing|--skip-covered|--skip-empty|-i|--ignore-errors|--show-contexts|--pretty-print|-a|--append|--keep|--branch|-p|--parallel-mode|--timid/, v: /--fail-under|--include|--omit|--precision|--sort|--format|--contexts?|--title|--source|--concurrency/, f: /--rcfile|--data-file|-d|--directory|-o/ },
  cargo: { s: /build|b|check|c|test|t|run|r|bench|clippy|fmt|doc|d|clean|tree|metadata|version|nextest|verify-project|locate-project|pkgid|fix/, d: { nextest: /run|list|archive|show-config/ }, b: /--release|-r|--all|--workspace|--all-targets|--all-features|--no-default-features|--lib|--bins|--tests|--examples|--benches|--doc|--locked|--frozen|--offline|--no-run|--no-fail-fast|--keep-going|--check|--fix|--allow-dirty|--allow-staged|--no-deps|--open|--document-private-items|--timings|--ignore-rust-version|--dry-run|-j\d+/, v: /-p|--package|--exclude|--features|-F|--bin|--example|--test|--bench|--target|--profile|-j|--jobs|--color|--message-format|--edition|-D|-W|-A/, f: /--manifest-path|--target-dir|--out-dir|--lockfile-path/ },
  go: { s: /build|test|vet|fmt|run|list|version|env|doc|mod|generate|clean/, d: { mod: /tidy|verify|why|graph|vendor/ }, b: /-x|-race|-cover|-short|-a|-n|-json|-failfast|-trimpath|-work|-benchmem|-msan|-asan|-m|-u|-cache|-testcache|-ldflags=(?:-s|-w|-X[ =]?[\w.\/]+=[\w.+:-]*| )+/, v: /-run|-bench|-skip|-count|-timeout|-parallel|-p|-cpu|-tags|-covermode|-coverpkg|-benchtime|-fuzz|-fuzztime|-shuffle|-f|-vet|-mod|-buildmode|-buildvcs/, f: /-o|-coverprofile|-cpuprofile|-memprofile|-blockprofile|-mutexprofile|-trace|-outputdir|-C/ },
  gofmt: { b: /-[lwsde]+/, v: /-r/ },
  rustfmt: { b: /--check|--backup|-l|--files-with-diff/, v: /--edition|--emit|--color|--config|--style-edition/, f: /--config-path/ },
  rustc: { b: /-O|-g|--test|-C=?(?:opt-level|debuginfo|codegen-units|panic|lto|strip|overflow-checks|debug-assertions|target-cpu)=[\w.-]+/, v: /--edition|--crate-type|--crate-name|--emit|--cfg|--target|--explain|--cap-lints|-W|-A|-D|-F|--color|--error-format/, f: /-o|--out-dir|-L|--extern/, n: /(?!@)[^]*/ },
  gcc: C_CPP, 'g++': C_CPP, cc: C_CPP, 'c++': C_CPP, clang: C_CPP, 'clang++': C_CPP,
  make: { b: /-[ksnBiwdrRqpS]+|-[ksnBiwrR]*j\d*|-l[\d.]*|-O\w*|-C[\w.\/+-]+|--keep-going|--no-keep-going|--stop|--dry-run|--just-print|--recon|--always-make|--ignore-errors|--(?:no-)?print-directory|--debug|--no-builtin-rules|--no-builtin-variables|--question|--print-data-base|--output-sync|--trace|--warn-undefined-variables|--shuffle|--no-silent|--jobs/, v: /-j|--jobs|-l|--load-average|--max-load|--output-sync|--debug|--shuffle/, f: /-C|--directory|-f|--file|--makefile|-I|--include-dir|-o|--old-file|--assume-old|-W|--what-if|--new-file|--assume-new/, n: new RegExp(`(?!-)[\\w.%\\/@+-]+|${VAR.source}`) },
  cmake: { b: /--build|--fresh|--clean-first|-Wno-dev|-Wdev|-Werror=dev|-Wno-error=dev|--warn-uninitialized|-N|-L[AH]*|--debug-output|-j\d*|--parallel|-D\w+(?::\w+)?=(?:ON|OFF|TRUE|FALSE|YES|NO|\d+|Debug|Release|RelWithDebInfo|MinSizeRel)|-G=?(?:Ninja|Ninja Multi-Config|Unix Makefiles|Xcode|Visual Studio \d+ \d+|MinGW Makefiles|NMake Makefiles)/, v: /--target|-t|--config|--preset|-j|--parallel|--log-level|-A/, f: /-S|-B|--install-prefix|--graphviz/, n: /(?!-)[\w.\/\\:+][\w.\/\\:+-]*|-(?:j\d*|k\d*|v|s)|VERBOSE=1/ },
  ninja: { b: /-n|-k\d*|-j\d*|-l\d*|-d=?(?:stats|explain|keepdepfile|keeprsp)|-t=?(?:clean|compdb|targets|graph|query|commands|deps|cleandead|rules|inputs)/, v: /-j|-k|-l/, f: /-C|-f/, n: /(?!-)[\w.\/+:@-]+/ },
  dotnet: { s: /build|test|run|clean|format|pack|watch/, d: { watch: /run|test|build/ }, b: /--no-build|--no-restore|--no-incremental|--nologo|--no-dependencies|--force|--blame|--blame-crash|--blame-hang|--list-tests|--no-launch-profile|--verify-no-changes|--(?:no-)?self-contained|(?:-p|--property|\/p):(?:Configuration|Version|Platform|TreatWarningsAsErrors|WarningLevel|Nullable|Deterministic|ContinuousIntegrationBuild|CollectCoverage|CoverletOutputFormat)=[\w.-]+/, v: /-c|--configuration|-f|--framework|-r|--runtime|--filter|--verbosity|--logger|-l|--collect|--arch|-a|--os|--launch-profile|--severity|--diagnostics|--include|--exclude|--version-suffix/, f: /-o|--output|--results-directory|--settings|-s|--project|--artifacts-path/ },
  mvn: { b: /-B|--batch-mode|-X|-e|--errors|-o|--offline|-U|--update-snapshots|-T\d+C?|-ntp|--no-transfer-progress|-fae|--fail-at-end|-ff|--fail-fast|-fn|--fail-never|-am|--also-make|-amd|--also-make-dependents|-N|--non-recursive|-Dskip(?:Tests|ITs)(?:=\w+)?|-D[\w.]+\.skip(?:=\w+)?|-D(?:it\.)?test=[\w.*#,+!-]+|-Dstyle\.color=\w+|-DfailIfNoTests=\w+|-Drevision=[\w.-]+|-Dspring-boot\.run\.profiles=[\w,-]+/, v: /-pl|--projects|-P|--activate-profiles|-T|--threads|-rf|--resume-from/, f: /-f|--file|-s|--settings|-l|--log-file/, n: /clean|validate|initialize|generate-sources|process-resources|compile|test-compile|test|package|integration-test|verify|site|dependency:(?:tree|list|analyze|resolve)|help:[\w-]+|spotless:(?:check|apply)|checkstyle:check|versions:display-[\w-]+|surefire:test|failsafe:[\w-]+|jacoco:[\w-]+|spring-boot:run|quarkus:dev|compiler:compile|fmt:format|formatter:(?:format|validate)|javadoc:javadoc/ },
  gradle: { b: /--info|-i|--stacktrace|-s|--full-stacktrace|-S|--debug|-d|--warn|-w|--offline|--(?:no-)?daemon|--continue|--(?:no-)?parallel|--rerun-tasks|--refresh-dependencies|--dry-run|-m|--(?:no-)?build-cache|--(?:no-)?configuration-cache|--continuous|-t|--profile|--stop|--status|--no-scan|--configure-on-demand|--(?:no-)?watch-fs|-P\w[\w.]*(?:=[\w.,:-]*)?|-Dorg\.gradle\.(?:daemon|parallel|caching|console|warning\.mode|workers\.max|logging\.level)=[\w.]+/, v: /-x|--exclude-task|--tests|--console|--warning-mode|--max-workers|--priority/, f: /-p|--project-dir|-b|--build-file|-c|--settings-file|--project-cache-dir/, n: /:?[\w:.-]+/ },
  rspec: { b: /--(?:no-)?fail-fast|--only-failures|--next-failure|-n|--dry-run|--force-color|--tty|--(?:no-)?profile|-p|--backtrace|-b|--warnings|-w|--bisect/, v: /-e|--example|-E|--example-matching|-t|--tag|-f|--format|--order|--seed|--profile|-P|--pattern|--exclude-pattern|--fail-fast/, f: /-o|--out|-O|--options|-I|-r|--require|--default-path/ },
  rubocop: { b: /-a|--autocorrect|-A|--autocorrect-all|--auto-correct|--auto-correct-all|-x|--fix-layout|-l|--lint|--safe|-D|--display-cop-names|-E|--extra-details|-S|--display-style-guide|-P|--(?:no-)?parallel|-L|--list-target-files|-F|--fail-fast|-d|--debug|--force-exclusion|--auto-gen-config|--regenerate-todo|--show-cops|-n/, v: /--only|--except|-f|--format|--fail-level|--display-only-fail-level-offenses|--cache/, f: /-c|--config|-o|--out|--cache-root|-s|--stdin|-r|--require/ },
  rake: { b: /-T|--tasks|-A|--all|-D|--describe|-P|--prereqs|-n|--dry-run|-t|--trace|-s|-W|--where|-m|--multitask|-B|--build-all|-N|--no-search|--nosearch/, v: /-j|--jobs/, f: /-f|--rakefile|-R|--rakelibdir|--rakelib|-C|--directory/, n: new RegExp(`(?!-)[\\w:.\\/-]+(?:\\[[^\\]]*\\])?|${VAR.source}`) },
  phpunit: { b: /--testdox|--stop-on-[\w-]+|--fail-on-[\w-]+|--no-coverage|--no-configuration|--no-logging|--no-interaction|--display-[\w-]+|--process-isolation|--debug|--list-[\w-]+|--no-progress|--no-output|--no-results|--strict-coverage|--do-not-cache-result|--teamcity|--random-order|--reverse-order|--cache-result|--coverage-text|--path-coverage/, v: /--filter|--testsuite|--group|--exclude-group|--exclude-testsuite|--order-by|--random-order-seed|--columns|--test-suffix|--covers|--uses|--coverage-filter/, f: /-c|--configuration|--coverage-(?:html|clover|xml|cobertura|php|text)|--log-junit|--log-teamcity|--testdox-html|--testdox-text|--cache-directory|--cache-result-file|--bootstrap/ },
  phpstan: { s: /analyse|analyze|clear-result-cache|diagnose|list|help|dump-parameters/, b: /--no-progress|--debug|--xdebug|--(?:no-)?ansi|--generate-baseline|--allow-empty-baseline/, v: /-l|--level|--error-format|--memory-limit/, f: /-c|--configuration|-a|--autoload-file|-b|--generate-baseline/ },
  javac: { b: /-g(?::\w+)?|-nowarn|-deprecation|-Werror|-Xlint(?::[\w,-]+)?|-parameters|-proc:\w+|--enable-preview|-Xdiags:\w+|-implicit:\w+/, v: /--release|-source|--source|-target|--target|-encoding|-Xmaxerrs|-Xmaxwarns/, f: /-d|-cp|-classpath|--class-path|-sourcepath|--source-path|-s|--module-path|-p|--module-source-path/, n: /(?!@)[^]*/ },
  java: { b: /-ea|-esa|-da|-server|-Xm[xs]\w+|-Xss\w+|--enable-preview|-XX:[+-]\w+|-XX:(?!On)\w+=\w+|-showversion|--show-version|-D[\w.]+=[\w.,:\/-]*/, v: /--add-opens|--add-exports|--add-modules|-m|--module|--source/, f: /-cp|-classpath|--class-path|-jar|-p|--module-path/, n: /(?!@)[^]*/ },
  swift: { s: /build|test|run|package|[^-@][^]*\.swift/, d: { package: /clean|describe|dump-package|show-dependencies|resolve|reset|init|tools-version/ }, b: /--(?:no-)?parallel|--enable-code-coverage|--show-bin-path|--skip-build|--skip-update|--build-tests|--static-swift-stdlib|--enable-test-discovery|--list-tests|-l/, v: /-c|--configuration|--filter|--skip|--product|--target|--arch|--triple|--sanitize|-j|--jobs|--num-workers/, f: /--package-path|--build-path|--scratch-path|--cache-path|--xunit-output/ },
  swiftc: { b: /-O\w*|-g|-parse|-typecheck|-emit-[\w-]+|-warnings-as-errors|-suppress-warnings|-parse-as-library|-whole-module-optimization|-wmo|-static|-D\w+|-enable-testing|-l[\w+.-]+|-[ILF][\w.\/+-]+/, v: /-module-name|-swift-version|-target|-D|-framework/, f: /-o|-I|-L|-F|-sdk|-emit-module-path|-emit-objc-header-path|-import-objc-header|-module-cache-path/, n: /(?!@)[^]*/ },
  flutter: { s: /build|test|run|analyze|doctor|clean|devices|emulators|gen-l10n|format|drive|symbolize|logs|attach/, b: /--release|--debug|--profile|--coverage|--(?:no-)?pub|--web|--machine|--update-goldens|--no-test-assets|--(?:no-)?hot|--(?:no-)?fatal-infos|--(?:no-)?fatal-warnings|--obfuscate|--(?:no-)?tree-shake-icons|--headless|--no-codesign|--suppress-analytics|--no-version-check|--analyze-size|--split-per-abi/, v: /-d|--device-id|--flavor|--name|--plain-name|--tags|-x|--exclude-tags|--reporter|-r|--concurrency|-j|--build-name|--build-number|--dart-define|--target-platform|--web-renderer|--web-port|--total-shards|--shard-index|--test-randomize-ordering-seed|--base-href|--timeout|--platform/, f: /-t|--target|--coverage-path|--dart-define-from-file|--export-options-plist|--file-reporter|--split-debug-info|--output-dir|-o/ },
  dart: { s: /analyze|format|test|run|compile|fix|doc|info|[^-@][^]*\.dart/, b: /--(?:no-)?fatal-infos|--(?:no-)?fatal-warnings|--set-exit-if-changed|--fix|--apply|--dry-run|--coverage|--enable-asserts|--no-pub|--(?:no-)?chain-stack-traces|--release|--debug|--run-skipped|--validate/, v: /-n|--name|-N|--plain-name|-t|--tags|-x|--exclude-tags|-p|--platform|-j|--concurrency|-r|--reporter|--timeout|--total-shards|--shard-index|--test-randomize-ordering-seed|-l|--line-length|--page-width|--format|-D|--define|--code|--target-os/, f: /-o|--output|--coverage|--file-reporter|--packages/ },
  shellcheck: { b: /-x|--external-sources|-a|--check-sourced|-C\w*|--list-optional|--norc/, v: /-e|--exclude|-i|--include|-o|--enable|-s|--shell|-S|--severity|-f|--format|-W|--wiki-link-count/, f: /-P|--source-path|--rcfile/ },
  markdownlint: { b: /-f|--fix|-j|--json|--dot|--disable|--enable/, f: /-c|--config|-p|--ignore-path|-o|--output|-r|--rules|-i|--ignore|--configPointer/ },
}).map(([k, { b, v, f, s, d, n }]) => { const re = (x, plus) => x && new RegExp(`^(?:${plus ? plus.source + '|' : ''}${x.source})$`); return [k, { b: re(b, COMMUN), v: re(v), f: re(f), s: re(s), n: re(n), d: d && Object.fromEntries(Object.entries(d).map(([x, y]) => [x, re(y)])) }]; }));
// Les tâches d'un outil qui en lance (make, rake, gradle…) : un nom qui publie se demande, où qu'il soit sur la ligne.
const LANCE_TACHES = /^(make|rake|turbo|nx|gradle|mvn|ninja|tox)$/, TACHE_PUBLIE = /(^|[:_.-])(publish|deploy|release|push|upload)/i;
// Les variables qu'on peut donner à une commande sans rien changer à ce qu'elle lance.
const ENV_SUR = /^(NODE_ENV|CI|FORCE_COLOR|NO_COLOR|PORT|TZ|LANG|LC_ALL|HOST|PYTHONDONTWRITEBYTECODE|RUST_BACKTRACE)=[\w.:-]*$/;
// Un programme de node_modules/.bin qui n'est pas dans la table : ceux qui lancent ce qu'on leur donne, ceux qui effacent, et les options qui lancent du code.
const LANCEURS = /^(cross-env-shell|dotenv|dotenv-cli|env-cmd|concurrently|npm-run-all2?|run-s|run-p|wait-on|start-server-and-test|nodemon|onchange|chokidar|chokidar-cli|watch|zx|jiti|esno|esr|vite-node|babel-node|swc-node|sucrase-node|execa|pm2|forever|husky|lint-staged|patch-package|shx|shjs|del|del-cli|trash|trash-cli|cpx|cpy|cpy-cli|ncp|mkdirp)$/, LANCE = /^(-e|-x|-r|--(eval|print|exec[\w-]*|cmd|command|shell|require|import|loader|on-?[a-z]+))($|=)/;

/** Coupe une commande en morceaux : { mots: [{ t, g, h, c }], redir: [{ t, e }] }. null : une forme qu'on ne sait pas lire à coup sûr. */
export function morceaux(cmd, dial = 'sh') {
  let c = String(cmd).replace(/\r\n/g, '\n');
  if (/[^\S \t\n]/.test(c)) return null;   // une espace insécable sépare des mots pour nous, pas pour le terminal
  if (dial === 'ps' && /[\u2013-\u2015\u2018-\u201f]/.test(c)) return null;   // PowerShell les lit comme des tirets et des guillemets
  // Un texte donné tel quel (<<'FIN') n'est lu par personne : il s'en va. Il n'est reconnu qu'ici, mot après mot, là où le terminal le reconnaît aussi :
  // entre guillemets ou après « # », « <<'FIN' » n'est qu'un texte, et les lignes qui suivent sont de vraies commandes.
  const l = [], textes = []; let mots = [], redir = [], m = null, vers = null, texte = false;
  /** La fin du texte annoncé par « << » : la place du dernier caractère de sa ligne de fin, ou -1. `de` : le début d'une ligne. */
  const finTexte = (de, mot, tabs) => { for (let d = de; d <= c.length;) { let f = c.indexOf('\n', d); if (f < 0) f = c.length; let ligne = c.slice(d, f); if (tabs) ligne = ligne.replace(/^\t+/, ''); if (ligne === mot) return f - 1; d = f + 1; } return -1; };
  const mot = () => m ||= { t: '', g: false, h: false, c: false };
  const fini = () => { if (!m) return true; if (vers) { redir.push({ t: m.t, g: m.g, h: m.h, e: vers === 'e' }); vers = null; } else mots.push(m); m = null; return true; };
  const coupe = () => { fini(); if (vers) return false; if (mots.length || redir.length) l.push({ mots, redir, texte }); mots = []; redir = []; texte = false; return true; };
  const etend = x => x !== undefined && /[\w{(@*#?!$-]/.test(x);
  for (let i = 0; i < c.length; i++) {
    const x = c[i], y = c[i + 1];
    if (x === '"') {
      const h = dial === 'sh' && /^"\$\(cat[ \t]*<<(-?)[ \t]*(['"])(\w+)\2[ \t]*\n/.exec(c.slice(i, i + 200));
      if (h) { const f = finTexte(i + h[0].length, h[3], h[1]), s = f < 0 ? null : /^\n?[ \t]*\)"/.exec(c.slice(f + 1)); if (!s) return null; mot().c = true; m.t += 'TEXTE'; i = f + s[0].length; continue; }
      mot().c = true; let ferme = false;
      for (i++; i < c.length; i++) {
        const z = c[i];
        if (z === '"') { ferme = true; break; } if (z === '\n' && textes.length) return null;
        if (dial === 'sh') { if (z === '`' || z === '$' && etend(c[i + 1])) return null; if (z === '\\' && /[$`"\\\n]/.test(c[i + 1] || '')) { i++; if (c[i] !== '\n') m.t += c[i]; continue; } }
        else if (dial === 'ps' ? /[$`]/.test(z) : /[%\n]/.test(z)) return null;
        m.t += z;
      }
      if (!ferme) return null; continue;
    }
    if (x === "'" && dial !== 'cmd') { const j = c.indexOf("'", i + 1); if (j < 0 || textes.length && c.slice(i, j).includes('\n')) return null; mot().c = true; m.t += c.slice(i + 1, j); i = j; continue; }
    if (x === '\\' && dial === 'sh') { if (y === undefined || y === '\n' && textes.length) return null; i++; if (y !== '\n') { mot().t += y; m.c = true; } continue; }
    if (x === '\n') { if (dial === 'cmd' || !coupe()) return null; for (const h of textes.splice(0)) { const f = finTexte(i + 1, h.mot, h.tabs); if (f < 0) return null; i = f; } continue; }
    if (/\s/.test(x)) { fini(); continue; }
    if (dial === 'sh' ? /[`(){}]/.test(x) || x === '$' && (etend(y) || /['"]/.test(y || '')) : dial === 'ps' ? /[$`(){}@%,]/.test(x) : /[%^(),;!]/.test(x)) return null;
    if (x === '#' && !m && dial !== 'cmd') { while (i + 1 < c.length && c[i + 1] !== '\n') i++; continue; }
    if (x === ';') { if (!coupe()) return null; continue; }
    if (x === '|') { if (!coupe()) return null; if (y === '|' || y === '&' && dial === 'sh') i++; continue; }
    if (x === '&' && y !== '>') { if (!coupe()) return null; if (y === '&') i++; continue; }
    if (x === '>' || x === '<' || x === '&') {
      if (x === '&') i++;
      if (m && /^[\d*]$/.test(m.t) && !m.c && x !== '&') m = null; else fini(); if (vers) return null;   // le numéro d'une sortie : 2>
      if (x === '<' && y === '<') { const h = dial === 'sh' && /^<<(-?)[ \t]*(['"])(\w+)\2/.exec(c.slice(i, i + 200)); if (!h) return null; textes.push({ mot: h[3], tabs: !!h[1] }); texte = true; i += h[0].length - 1; continue; }
      if (x === '<') { if (y === '>' || y === '(' || y === '&') return null; vers = 'l'; continue; }
      if (c[i + 1] === '>' || c[i + 1] === '|') i++;
      if (/^&?[|!]/.test(c.slice(i + 1))) return null;   // zsh (Mac) : « >! fichier » écrit dans fichier, bash dans « ! »
      if (c[i + 1] === '&') { const d = /^&[012](?=[\s;|&)]|$)/.exec(c.slice(i + 1)); if (!d) return null; i += d[0].length; continue; }
      vers = 'e'; continue;
    }
    if (/[*?[]/.test(x)) mot().g = true;
    if (x === '~' && (!m || /[=:]$/.test(m.t))) mot().h = true;
    mot().t += x;
  }
  return coupe() && !textes.length ? l : null;
}

const vraiDe = (P, f) => { let d = f, reste = ''; for (let i = 0; i < 80; i++) { try { return P.join(realpathSync(d), reste); } catch { try { if (lstatSync(d).isSymbolicLink()) return null; } catch {} } const h = P.dirname(d); if (h === d) return f; reste = P.join(P.basename(d), reste); d = h; } return null; };   // null : un lien qui ne mène nulle part encore
const lireFichier = f => { try { const s = statSync(f); return s.isFile() && s.size < 400000 ? readFileSync(f, 'utf8') : null; } catch { return null; } };

/** `racines` : les dossiers ouverts, le premier est celui où la commande part. `dial` : sh, cmd (Windows) ou ps (PowerShell). */
export function juger(cmd, { racines, dial = 'sh', P = path, lire = lireFichier, vrai = f => vraiDe(P, f) } = {}, prof = 0) {
  const l = morceaux(cmd, dial); if (!l || prof > 2) return INCONNUE; if (!l.length) return LIT;
  const vraies = racines.map(vrai);
  let ici = racines[0], pire = LIT;
  const dans = (d, f) => { if (!d) return false; const x = P.relative(d, f); return x === '' || x !== '..' && !x.startsWith('..' + P.sep) && !P.isAbsolute(x); };
  const ou = t => P.resolve(ici, t);
  const dehors = f => { const v = vrai(f); return !v || !vraies.some(d => dans(d, v)); }, lien = f => { try { return lstatSync(f).isSymbolicLink(); } catch { return false; } };
  const contenu = d => { try { return readdirSync(d, { withFileTypes: true }); } catch { return []; } };
  /** Un lien qui sort du dépôt, quelque part là-dessous : pour les commandes qui suivent les liens. Trop de fichiers pour le savoir : oui. */
  const fuit = l => { const vus = new Set(), pile = [...l]; let reste = MAX; while (pile.length) { const d = vrai(pile.pop()); if (!d || !vraies.some(r => dans(r, d))) return true; if (vus.has(d)) continue; vus.add(d); for (const e of contenu(d)) { if (!--reste) return true; if (e.isDirectory() || e.isSymbolicLink()) pile.push(P.join(d, e.name)); } } return false; };
  /** Un mot qui désigne un endroit hors des dossiers ouverts. */
  const sort = w => {
    if (w.h || dial === 'ps' && /^\w{2,}:(?!\/\/)/.test(w.t)) return true; const t = w.t; if (!t || /^[a-z][a-z\d+.-]+:\/\//i.test(t) || t === '/dev/null' || dial !== 'sh' && /^nul$/i.test(t)) return false;
    const f = ou(t); if (!racines.some(d => dans(d, f))) return true;
    // Morceau par morceau, comme le système : « lien/../x » part de l'endroit où mène le lien, pas du dépôt, et une étoile peut tomber sur un lien.
    let ids = [P.isAbsolute(t) ? P.parse(f).root : ici], reste = MAX;
    for (const x of t.split(P.sep === '\\' ? /[\\/]+/ : /\/+/)) {
      if (!x || x === '.' || P.isAbsolute(t) && /^[a-z]:$/i.test(x)) continue;
      if (x === '..') { if (ids.some(lien)) return true; ids = ids.map(d => P.dirname(d)); continue; }
      if (w.g && x.includes('***')) return true;   // zsh y descend aussi dans les liens
      if (!w.g || !/[*?[]/.test(x)) { ids = ids.map(d => P.join(d, x)); continue; }
      const re = motif(x), suite = [];
      for (const pile = [...ids]; pile.length;) {
        const d = pile.pop(); if (dehors(d)) return true; if (x === '**') suite.push(d);
        for (const e of contenu(d)) {
          if (!--reste) return true; const g = P.join(d, e.name);
          if (x === '**' && e.isDirectory()) pile.push(g);
          if (re.test(e.name)) { if (e.isSymbolicLink() && dehors(g)) return true; suite.push(g); }
        }
      }
      ids = [...new Set(suite)];
    }
    return ids.some(dehors);
  };
  // Ce que la commande vient d'écrire elle-même : le lancer ensuite se demande, car le contenu relu serait l'ancien.
  // Un dossier compte pour ce qu'il contient (cp x/a.sh .), et les majuscules pour rien : Windows et Mac les confondent.
  const ecrits = new Set(), note = a => { for (const w of a) if (!opt(w)) ecrits.add(ou(w.t).toLowerCase()); }, vientDe = f => [...ecrits].some(d => dans(d, f.toLowerCase()));
  const opt = w => !w.c && w.t.startsWith('-') && w.t !== '-' || w.c && /^-/.test(w.t) || dial === 'cmd' && /^\/[a-z?]{1,2}(:[\w-]*)?$/i.test(w.t);
  /** Ce qu'un mot peut cacher comme chemin : lui-même, ce qui suit « = », ce qui est collé à une option. */
  const chemins = w => { const e = w.t.indexOf('='), r = []; if (!opt(w)) r.push(w); if (e > 0) r.push({ ...w, t: w.t.slice(e + 1) }); if (opt(w)) { const c = /^-+\w+?[:=]?((?:\/|\.\.|~|[a-z]:[\\/]).*)$/i.exec(w.t); if (c) r.push({ ...w, t: c[1], h: c[1][0] === '~' }); } return r; };
  const GIT = LANCEUR, git = w => GIT.test(w.t) || [ou(w.t), vrai(ou(w.t))].some(f => f && [...racines, ...vraies].some(d => d && dans(d, f) && GIT.test(P.relative(d, f))));
  const horsDe = a => a.some(w => chemins(w).some(sort));
  /** La destination est dans un dossier qu'un outil refait (dist, tmp…) : ce qu'on y déplace s'efface ensuite sans demander. */
  const versRefait = a => { const v = a.filter(w => !opt(w)).at(-1); if (!v) return false; const f = ou(v.t), d = racines.find(x => dans(x, f)); return !!d && P.relative(d, f).split(/[\\/]+/).some(x => REFAITS.test(x)); };

  const PROG = {
    // ---------- Git ----------
    git(a) {
      let i = 0, d = ici; const retour = ici;
      for (; i < a.length && opt(a[i]); i++) { if (/^(--no-pager|-P)$/.test(a[i].t)) continue; if (a[i].t === '--version') return LIT; if (a[i].t === '-C' && a[i + 1]) { if (sort(a[++i])) return HORS; d = ou(a[i].t); continue; } return INCONNUE; }
      const s = a[i]?.t, r = a.slice(i + 1), o = r.filter(opt).map(w => w.t), n = r.filter(w => !opt(w)), a1 = n[0]?.t; if (!s) return LIT;
      ici = d;
      try {
        const sansTexte = /^(commit|tag|merge|stash|notes)$/.test(s) ? r.filter((w, k) => !(k && /^(-\w*m|--message)$/.test(r[k - 1].t)) && !/^--message=/.test(w.t)) : /^(log|shortlog|rev-list)$/.test(s) ? r.filter((w, k) => !/^--(grep|author|format|pretty|since|until|date)/.test(w.t) && !(k && /^(--(grep|author|format|since|until|date)|-S|-G)$/.test(r[k - 1].t)) && !/^-[SGL]/.test(w.t)) : s === 'grep' ? r.filter(w => w !== n[0]) : r;
        if (horsDe(sansTexte)) return HORS; if (r.some(w => w.t.includes('::'))) return INCONNUE;
        const o1 = x => o.some(y => x.test(y));
        if (/^(status|log|diff|show|rev-parse|ls-files|ls-tree|blame|describe|shortlog|cat-file|merge-base|rev-list|name-rev|grep|count-objects|for-each-ref|show-ref|check-ignore|diff-tree|diff-index)$/.test(s)) return o1(/^--ou/) || s === 'grep' && o1(/^(--op|-[a-z]*O)/) ? INCONNUE : LIT;
        if (s === 'reflog') return !a1 || a1 === 'show' ? LIT : EFFACE;
        if (s === 'branch') return !o1(/^(?!(-[arv]+|--(all|remotes|list|show-current|verbose|merged|no-merged|contains)(=.*)?)$)/) && (!n.length || o1(/^--(list|merged|no-merged|contains)/)) ? LIT : o.every(x => /^(-d|-m|--delete|--move|--track|-t|--no-track|-q)$/.test(x)) ? COURANT : EFFACE;
        if (s === 'tag') return !n.length && o.every(x => /^(-l|--list|-n\d*)$/.test(x)) || o1(/^(-l|--list)$/) ? LIT : o.every(x => /^(-a|-m|-am|--annotate|--message(=.*)?)$/.test(x)) ? COURANT : EFFACE;
        if (s === 'remote') return !a1 && o.every(x => /^(-v|--verbose)$/.test(x)) || a1 === 'get-url' ? COURANT : INCONNUE;
        if (s === 'config') return /^--get$/.test(o[0] || '') && o.length === 1 && n.length === 1 && /^user\.(name|email)$/.test(a1) ? LIT : INCONNUE;
        if (s === 'worktree') return a1 === 'list' ? LIT : a1 === 'add' && !o1(/^(-\w*[fB]|--f)/) ? COURANT : EFFACE;
        if (s === 'stash') return /^(list|show)$/.test(a1 || '') ? LIT : !a1 || /^(push|save|pop|apply)$/.test(a1) ? COURANT : EFFACE;
        if (s === 'mv' && versRefait(n)) return EFFACE;
        if (/^(add|commit|mv|init)$/.test(s)) return s === 'init' && o1(/^--(te|se)/) || s === 'mv' && o1(/^(-\w*f|--f)/) ? INCONNUE : COURANT;
        if (/^(merge|cherry-pick|revert)$/.test(s)) return o1(/^(-s|--str|-X)/) ? INCONNUE : COURANT;
        if (s === 'switch') return o1(/^(--f|--di|-\w*[fC])/) ? EFFACE : COURANT;
        if (s === 'checkout') return r.some(w => w.t === '--') || o1(/^(?!(-b|-q|--quiet|--track|-t|--detach)$)/) || !n.length || n.length > (o1(/^-b$/) ? 2 : 1) || !o1(/^-b$/) && n.some(w => w.g || w.t === '.' || existe(ou(w.t))) ? EFFACE : COURANT;
        if (s === 'restore') return o1(/^(--staged|-S)$/) && o.every(x => /^(--staged|-S|-q|--quiet)$/.test(x)) ? COURANT : EFFACE;
        if (s === 'reset') return o.every(x => /^(--soft|--mixed|-q|--quiet|--)$/.test(x)) ? COURANT : EFFACE;
        if (s === 'rm') return o.includes('--cached') || o.every(x => /^(-q|--quiet|--)$/.test(x)) && n.length <= 5 && !n.some(w => w.g) && n.every(w => lire(ou(w.t)) !== null) ? COURANT : EFFACE;
        if (/^(fetch|pull)$/.test(s)) return o.every(x => /^(--all|--tags|--no-tags|--prune|-p|--ff-only|--rebase|--no-rebase|--no-edit|-q|--quiet|-v|--verbose|--depth=\d+|--autostash)$/.test(x)) && n.every(w => /^[\w./-]+$/.test(w.t)) ? COURANT : INCONNUE;
        if (/^(push|send-email|request-pull)$/.test(s)) return PUBLIE; if (/^(clone|submodule|lfs)$/.test(s)) return INTERNET;
        return /^(clean|rebase|gc|prune|filter-branch|filter-repo|update-ref)$/.test(s) ? EFFACE : INCONNUE;
      } finally { ici = retour; }
    },
    // ---------- Node et ses paquets ----------
    node(a) {
      if (a.length === 1 && /^(-v|--version)$/.test(a[0].t)) return LIT;
      for (let i = 0; i < a.length; i++) {
        const t = a[i].t;
        if (!opt(a[i])) return horsDe(a.slice(i)) ? HORS : lance(ou(a[i].t));
        if (/^(-e|-p|-pe|--eval|--print)$/.test(t)) return a[i + 1] && SIMPLE.test(a[i + 1].t) && !horsDe(a.slice(i + 2)) ? COURANT : INCONNUE;
        if (t === '--test' && !a.slice(i).some(w => opt(w) && !/^--(test|experimental-[\w-]+|no-warnings)/.test(w.t))) return horsDe(a.slice(i + 1)) ? HORS : COURANT;
        if (!/^(-c|--check|--watch|--no-warnings|--enable-source-maps|--trace-[\w-]+|--experimental-[\w-]+|--max-old-space-size=\d+|--input-type=module)$/.test(t)) return INCONNUE;
      }
      return INCONNUE;
    },
    npm(a, nom) {
      if (a.length === 1 && /^(-v|--version)$/.test(a[0].t)) return LIT;
      if (a[0] && opt(a[0]) && !/^(-s|--silent)$/.test(a[0].t)) return INCONNUE; if (a[0] && opt(a[0])) a = a.slice(1);
      let s = a[0]?.t, r = a.slice(1); if (!s) return nom === 'npm' ? LIT : INTERNET;   // « yarn » et « pnpm » seuls installent
      if (/^(exec|x|dlx)$/.test(s)) return PROG.npx(r);
      if (/^(publish|deploy|login|logout|adduser|token|owner|access|dist-tag|unpublish|deprecate|version|release)$/.test(s)) return PUBLIE;
      if (/^(ls|list|ll|outdated|why|explain|fund)$/.test(s)) return r.some(opt) && r.some(w => /^(-g|--global|--prefix|--location)/.test(w.t)) ? HORS : COURANT;
      if (/^(i|install|in|ci|clean-install|add|update|up|upgrade|link|rebuild|audit|create|init|import|patch|dedupe|cache|store|global|set|config|get|uninstall|remove|rm|un|prune)$/.test(s)) return /^(set|config|get|cache|store)$/.test(s) ? INCONNUE : INTERNET;
      const k = /^(run|run-script|rum)$/.test(s) ? r[0]?.t : /^(test|t|tst|start)$/.test(s) ? s.replace(/^t(st)?$/, 'test') : nom === 'npm' ? null : s; if (k === null) return INCONNUE; if (k === undefined) return LIT;
      if (k === r[0]?.t) r = r.slice(1); const fin = r.findIndex(w => w.t === '--'), av = fin < 0 ? r : r.slice(0, fin);
      if (av.some(w => opt(w) && !/^(-s|--silent|-w|--workspace(=.*)?|--workspaces|--if-present|--watch|--run|--coverage|--ci|--fix)$/.test(w.t))) return INCONNUE;
      const pj = P.join(ici, 'package.json'), p = vientDe(pj) ? '?' : lire(pj); let sc = {}; try { sc = JSON.parse(p || '{}').scripts || {}; } catch { return INCONNUE; }
      if (!/^(run|run-script|rum|test|t|tst|start)$/.test(s) && !sc[k]) return INCONNUE;
      if (/(^|[:_-])(publish|deploy|release|push|upload)([:_-]|$)/i.test(k)) return PUBLIE;
      return [sc['pre' + k], sc[k], sc['post' + k]].some(x => typeof x === 'string' && DANGER.test(x)) ? INCONNUE : horsDe(r) ? HORS : COURANT;
    },
    npx(a) {
      while (a[0] && /^(-y|--yes|--no-install|--no)$/.test(a[0].t)) a = a.slice(1);
      const k = a[0]?.t; if (!k || opt(a[0]) || !/^[\w.-]+$/.test(k)) return INTERNET;
      return ['', '.cmd'].some(x => existe(P.join(racines[0], 'node_modules', '.bin', k + x))) ? auMoins(commande(a, true, true)[0]) : INTERNET;   // rejugé comme une commande : « npx nyc curl … » ne passe pas parce que nyc est là
    },
    python(a) {
      const t = a[0]?.t; if (a.length === 1 && /^(-V|--version)$/.test(t)) return LIT;
      if (t === '-c') return a[1] && SIMPLE.test(a[1].t) && !horsDe(a.slice(2)) ? COURANT : INCONNUE;
      if (t === '-m') { const k = a[1]?.t, r = a.slice(2); if (k === 'pip') return PROG.pip(r); if (/^(pytest|mypy|black|ruff|flake8|isort|pylint|coverage|tox)$/.test(k || '')) return outil(r, k); return /^(unittest|json\.tool|venv|compileall|py_compile|doctest)$/.test(k || '') ? horsDe(r) ? HORS : COURANT : INCONNUE; }
      if (!t || opt(a[0]) && t !== '-u') return INCONNUE; if (t === '-u') a = a.slice(1);
      return !a.length || opt(a[0]) ? INCONNUE : horsDe(a) ? HORS : lance(ou(a[0].t));
    },
    pip: a => /^(list|show|freeze|check)$/.test(a[0]?.t || '') ? COURANT : INTERNET,
    script: a => !a.length || opt(a[0]) ? /^(-v|--version)$/.test(a[0]?.t || '') ? LIT : INCONNUE : horsDe(a) ? HORS : lance(ou(a[0].t)),
    sh(a) {
      if (a.length === 2 && /^-l?c$/.test(a[0].t)) return juger(a[1].t, { racines: [ici, ...racines], dial: 'sh', P, lire, vrai }, prof + 1);
      if (a[0]?.t === '-n') a = a.slice(1); if (!a.length || opt(a[0])) return INCONNUE; return horsDe(a) ? HORS : lance(ou(a[0].t), true);
    },
    // ---------- Fichiers ----------
    rm(a) {
      const o = a.filter(opt), n = a.filter(w => !opt(w)); if (!n.length || o.some(w => !/^-[fivdrR]+$|^--$/.test(w.t))) return EFFACE;
      if (n.some(w => w.g)) return EFFACE; if (n.some(sort)) return HORS; const rec = o.some(w => /[rR]/.test(w.t));
      return n.length > 5 || n.some(w => racines.some(d => ou(w.t) === d) || (rec || lire(ou(w.t)) === null && existe(ou(w.t))) && !REFAITS.test(P.basename(ou(w.t)))) ? EFFACE : COURANT;
    },
    chmod: a => a.length > 1 && /^([ugoa]*\+x|[67][0-7][0-7])$/.test(a[0].t) && !a.some((w, i) => i && (opt(w) || w.g)) ? horsDe(a.slice(1)) ? HORS : COURANT : INCONNUE,
    ecrit: a => a.some(w => /^--(ta|su|ba)/.test(w.t)) ? INCONNUE : horsDe(a) ? HORS : (note(a), COURANT),
    sed(a) {
      const s = [], n = []; let p = false, i = false, e = false;
      for (let k = 0; k < a.length; k++) { const t = a[k].t; if (opt(a[k])) { if (t === '-n') p = true; else if (/^-i(\.\w+)?$/.test(t)) { i = true; if (a[k + 1]?.t === '') k++; } else if (t === '-e' && a[k + 1]) { e = true; s.push(a[++k].t); } else if (!/^-[Er]$/.test(t)) return INCONNUE; } else n.push(a[k]); }
      if (!e && n.length) s.push(n.shift().t); if (i) note(n); if (!s.length || horsDe(n)) return s.length ? HORS : INCONNUE;
      return s.every(x => /^(\d+|\$)(,(\d+|\$))?[pd]$/.test(x) || /^(\d+(,(\d+|\$))?)?s([/|#,@:!])(?:\\.|(?!\4)[^\\\n])*\4(?:\\.|(?!\4)[^\\\n])*\4[gIip\d]*$/.test(x)) ? i ? COURANT : LIT : INCONNUE;
    },
    awk(a) {
      while (a[0] && opt(a[0])) { if (/^-F.+$/.test(a[0].t)) a = a.slice(1); else if (/^-[Fv]$/.test(a[0].t)) a = a.slice(2); else return INCONNUE; }
      return !a.length || /system|getline|[|>@]|ENVIRON|ARGV|ARGC|\/inet/.test(a[0].t) ? INCONNUE : horsDe(a.slice(1)) ? HORS : LIT;
    },
    jq(a) { const n = a.filter(w => !opt(w)); return a.some(w => opt(w) && !/^-[a-zA-Z]*$|^--(raw-output|compact-output|slurp|arg|exit-status|null-input|sort-keys)$/.test(w.t)) || a.some(w => /^-\w*[fL]/.test(w.t)) || !n.length || /\benv\b|\$ENV|input_filename|\binclude\b|\bimport\b/i.test(n[0].t) ? INCONNUE : horsDe(n.slice(1)) ? HORS : LIT; },
    find: a => a.some(w => w.t === '-delete') ? EFFACE : a.some(w => /^-(exec|ok|fprint|fls)/.test(w.t)) ? INCONNUE : horsDe(a.filter((w, i) => !(i && /^-(i?name|i?path|i?regex|i?wholename)$/.test(a[i - 1].t)))) ? HORS : LIT,
    grep(a) { const e = a.some(w => /^(-\w*[ef]$|--(regexp|file))/.test(w.t)), i = a.findIndex(w => !opt(w)); return a.some(w => /^--(pre|hostname-bin)($|=)/.test(w.t)) ? INCONNUE : horsDe(e ? a : a.filter((w, k) => k !== i)) ? HORS : LIT; },
    curl: a => { const n = a.filter(w => !opt(w)); return n.length && n.every(w => LOCAL.test(w.t)) && a.every(w => !opt(w) || /^(-[sSiIfv]+|--(silent|show-error|fail|head|include))$/.test(w.t)) ? COURANT : INTERNET; },
  };
  const existe = f => { try { lstatSync(f); return true; } catch { return lire !== lireFichier && lire(f) !== null; } };
  /** Un outil de fabrication ou de vérification : il travaille dans le dépôt, avec les réglages du dépôt. */
  const auMoins = r => r.n ? r : COURANT;
  const outil = (a, nom, local) => {
    const s = a.find(w => !opt(w))?.t || '', R = SUR[nom];
    if (/^(publish|deploy|release|release:\w+|upload|push|login|logout|sync|site-deploy)$/i.test(s) || LANCE_TACHES.test(nom) && a.some(w => !opt(w) && TACHE_PUBLIE.test(w.t))) return PUBLIE;
    if (/^(install|add|get|update|upgrade|fetch|download|global|pub|package|restore|tool|new|migrate|db)$/.test(s) && !(/^(swift|mvn)$/.test(nom) && s === 'package')) return INTERNET;
    if (nom === 'go' && a.some(w => /@/.test(w.t) || /^-(exec|toolexec|overlay|modfile)/.test(w.t)) || nom === 'cargo' && a.some(w => /^--(config|git)/.test(w.t))) return INTERNET;
    if (horsDe(a)) return HORS;
    if (!R) {   // un programme de node_modules/.bin que la table ne connaît pas
      if (!local) return INCONNUE;
      if (nom === 'cross-env') { let i = 0; while (a[i] && ENV_SUR.test(a[i].t)) i++; return a[i] ? auMoins(commande(a.slice(i), true)[0]) : INCONNUE; }
      if (nom === 'rimraf') return a.length && a.every(w => !opt(w) && !w.g && REFAITS.test(P.basename(ou(w.t)))) ? COURANT : EFFACE;
      return LANCEURS.test(nom) || a.some(w => LANCE.test(w.t)) ? INCONNUE : COURANT;
    }
    const pos = []; let fin = false;
    for (let i = 0; i < a.length; i++) {
      const w = a[i], t = w.t, mot = fin || !opt(w);
      if (t === '-') return INCONNUE;   // l'entrée standard : ce qui y arrive serait lu comme un réglage ou un programme
      // Ce qui enveloppe une autre commande ne la rend pas courante : elle est rejugée, par le même juge.
      if (/^(c8|nyc)$/.test(nom) && mot && !pos.length && !/^(report|check-coverage|merge|instrument)$/.test(t)) return auMoins(commande(a.slice(i), true)[0]);
      if (nom === 'coverage' && pos[0]?.t === 'run' && (mot || t === '-m')) return auMoins(PROG.python(a.slice(i)));
      if (mot) { pos.push(w); continue; }
      if (t === '--') { fin = true; continue; }
      if (R.b.test(t)) continue;
      const e = t.indexOf('='), o = e > 0 ? t.slice(0, e) : t, val = e > 0 ? t.slice(e + 1) : a[i + 1]?.t;
      if (e > 0 && R.b.test(o) && SIMPLE_VAL.test(val)) continue;
      if (e < 0 && a[i + 1] && R.b.test(t + '=' + val)) { i++; continue; }   // « -t clean », « -C opt-level=3 » : la valeur aussi est dans la liste
      const libre = R.v?.test(o);
      if (!libre && !R.f?.test(o) || val === undefined || val === '-' || !libre && !FICHIER.test(val)) return INCONNUE;
      if (e < 0) i++;
    }
    if (nom === 'swift' && !pos.length) return INCONNUE;   // seul, il lit un programme sur son entrée
    if (R.s && pos.length && !R.s.test(pos[0].t) || R.d?.[pos[0]?.t] && !R.d[pos[0].t].test(pos[1]?.t || '')) return INCONNUE;
    if (R.n && !pos.slice(R.s ? 1 : 0).every(w => R.n.test(w.t))) return INCONNUE;
    return COURANT;
  };
  /** Un script du dépôt : ce qu'il contient est relu, car il en dit plus que son nom. */
  const lance = (f, sh) => { const t = vientDe(f) ? null : lire(f); if (t === null || CLES.test(t)) return INCONNUE; return (sh || /\.(sh|bash|zsh|bat|cmd|ps1)$/i.test(f) || /^#!.*\b(ba|z|da|k)?sh\b/.test(t)) && !/^(gradlew|mvnw)(\.\w+)?$/.test(P.basename(f)) && DANGER.test(t) ? INCONNUE : COURANT; };
  const lit = (a, mauvais) => mauvais && a.some(w => mauvais.test(w.t)) ? INCONNUE : horsDe(a) ? HORS : LIT, OUTILS = /^(tsc|eslint|prettier|stylelint|biome|jest|vitest|mocha|ava|c8|nyc|playwright|cypress|webpack|vite|rollup|esbuild|parcel|next|nuxt|astro|svelte-check|turbo|nx|pytest|mypy|ruff|black|flake8|isort|pylint|tox|coverage|cargo|go|gofmt|rustc|rustfmt|gcc|g\+\+|cc|c\+\+|clang|clang\+\+|make|cmake|ninja|dotnet|mvn|gradle|rspec|rubocop|rake|phpunit|phpstan|javac|java|swift|swiftc|flutter|dart|shellcheck|markdownlint)$/;

  const un = ({ mots, redir, texte }) => {
    for (const w of redir) { if (sort(w)) return HORS; if (w.e && (git(w) || w.g)) return INCONNUE; }
    note(redir.filter(w => w.e));
    const ecrit = redir.some(w => w.e && !/^(\/dev\/null|nul)$/i.test(w.t));
    let a = mots; while (a[0] && !a[0].c && a[0].t === '!') a = a.slice(1);
    while (a[0] && dial === 'sh' && /^[A-Za-z_]\w*=/.test(a[0].t)) { if (!ENV_SUR.test(a[0].t)) return INCONNUE; a = a.slice(1); }
    const [r, k] = commande(a); if (k === undefined) return r.n ? r : ecrit ? COURANT : LIT;
    if (texte && r.n < 2 && !/^(cat|tee|git|wc|head|tail|grep|egrep|fgrep|rg|sed|tr|cut|sort|uniq|nl|jq|column)$/.test(k)) return INCONNUE;
    return r.n === 0 && ecrit ? COURANT : r;
  };
  /** Une commande, mot après mot : [ce qu'elle vaut, son nom]. `dedans` : enveloppée par une autre (nyc, c8, npx) ; `local` : son programme est dans node_modules/.bin. */
  const commande = (a, dedans, local) => {
    while (a[0]?.t === 'time' || a[0]?.t === 'timeout' && /^\d+[smh]?$/.test(a[1]?.t || '')) a = a.slice(a[0].t === 'time' ? 1 : 2);
    if (!a.length) return [LIT]; const w = a[0]; if (w.g || w.h || opt(w)) return [INCONNUE];
    let k = w.t; a = a.slice(1); if (dial !== 'sh' || P.sep === '\\') k = k.toLowerCase().replace(/\.(exe|cmd|bat)$/, '');
    const r = (() => {
      const suit = SUIT[/^[ef]grep$/.test(k) ? 'grep' : /^(dir|gci|get-childitem)$/.test(k) ? 'ls' : k]; if (suit && a.some(x => suit.test(x.t)) && fuit([ici, ...a.filter(x => !opt(x)).map(x => ou(x.t)).filter(existe)])) return HORS;
      if (/[\\/]/.test(k)) return sort(w) ? HORS : horsDe(a) ? HORS : lance(ou(w.t));
      if (k === 'cd' || k === 'chdir' || k === 'set-location') { if (dedans) return INCONNUE; if (dial === 'cmd') a = a.filter(x => !/^\/d$/i.test(x.t)); if (a.length !== 1 || opt(a[0]) || a[0].t === '-' || sort(a[0])) return HORS; if (a[0].g || git(a[0])) return INCONNUE; ici = ou(a[0].t); return LIT; }
      if (/^(echo|printf|write-output|write-host|true|false|sleep|start-sleep|:)$/.test(k)) return a.some(x => x.h) ? HORS : k === 'printf' && a[0]?.t === '-v' ? INCONNUE : LIT;
      if (k === 'set' && dial === 'sh') return a.length && a.every(x => /^[-+][euxo]+$|^pipefail$/.test(x.t)) ? LIT : INCONNUE;
      if (/^(ls|dir|gci|get-childitem|cat|type|gc|get-content|head|tail|wc|stat|du|df|pwd|get-location|which|where|whoami|date|uname|basename|dirname|realpath|readlink|diff|cmp|comm|cut|tr|nl|test|\[|column|md5sum|sha1sum|sha256sum|shasum|test-path|get-item|measure-object|select-object|findstr)$/.test(k)) return lit(k === 'tr' || k === 'cut' || k === 'findstr' ? a.filter((x, i) => k !== 'tr' && !(k === 'findstr' && x === a.find(y => !opt(y)))) : a, k === 'date' ? /^(-\w*s|--s)/ : null);
      if (k === 'sort') return dial === 'sh' ? lit(a, /^(-\w*[oT]|--(o|com|te|files0))/) : INCONNUE; if (k === 'uniq') return a.filter(x => !opt(x)).length > 1 ? INCONNUE : lit(a); if (k === 'tree') return lit(a, /^-\w*o/); if (k === 'file') return lit(a, /^(-\w*C|--com)/); if (k === 'fd') return lit(a, /^(-\w*[xX]|--exec)/);
      if (/^(grep|egrep|fgrep|rg)$/.test(k)) return PROG.grep(a); if (/^(awk|gawk|mawk)$/.test(k)) return PROG.awk(a);
      if (/^(npm|pnpm|yarn|bun)$/.test(k)) return k === 'bun' && /\.\w+$/.test(a[0]?.t || '') ? PROG.script(a) : PROG.npm(a, k); if (/^(npx|bunx)$/.test(k)) return PROG.npx(a);
      if (/^(python[\d.]*|py)$/.test(k)) return PROG.python(a); if (/^pip[\d.]*$/.test(k)) return PROG.pip(a); if (/^(bash|sh|zsh|dash)$/.test(k)) return dial === 'sh' ? PROG.sh(a) : INCONNUE;
      if (/^(tsx|ts-node|ruby|php|perl)$/.test(k)) return PROG.script(a); if (/^(git|node|sed|jq|find|curl|rm|chmod)$/.test(k)) return k === 'find' && dial !== 'sh' ? INCONNUE : PROG[k](a);
      if (/^(cp|mv)$/.test(k) && a.some(x => /^(-\w*t|--(ta|pa))/.test(x.t))) return INCONNUE;   // la destination n'est plus le dernier mot
      if (/^(cp|copy)$/.test(k)) {   // copier vers un dossier écrit à travers les liens qui y sont déjà
        const n = a.filter(x => !opt(x)), v = n.length > 1 ? n.at(-1) : null, rec = a.some(x => opt(x) && /^(-\w*[aRr]|--(rec|arc))/.test(x.t));
        if (v && !sort(v) && (rec || a.some(x => x.g) ? fuit((rec ? n : [v]).map(x => x.g ? P.dirname(ou(x.t.slice(0, x.t.search(/[*?[]/)) + 'x')) : ou(x.t)).filter(existe)) : n.slice(0, -1).some(x => dehors(P.join(ou(v.t), P.basename(ou(x.t))))))) return HORS;
      }
      if (/^(mv|move)$/.test(k) && versRefait(a)) return EFFACE;
      if (/^(mkdir|md|touch|cp|copy|mv|move|tee)$/.test(k)) return a.some(git) ? INCONNUE : PROG.ecrit(a);
      if (/^(rmdir|rd|del|erase|unlink|remove-item|ri|shred|truncate)$/.test(k)) return EFFACE;
      if (/^(gh|glab|vercel|netlify|firebase|wrangler|fly|flyctl|heroku|twine|docker|aws|gcloud|az|kubectl|terraform|ssh|scp|rsync)$/.test(k)) return PUBLIE;
      if (/^(wget|brew|apt|apt-get|dnf|yum|pacman|snap|winget|choco|scoop|gem|bundle|composer|poetry|uv|uvx|pipx|conda|rustup|nvm|corepack|invoke-webrequest|iwr|invoke-restmethod|irm)$/.test(k)) return INTERNET;
      if (/^(sudo|su|doas|chown|mount|systemctl|launchctl|reg|schtasks|crontab)$/.test(k)) return HORS;
      return OUTILS.test(k) ? a.length === 1 && /^(-v|-V|--version)$/.test(a[0].t) ? LIT : outil(a, k) : local ? outil(a, k, true) : INCONNUE;
    })();
    return [r.n === 1 && a.some(x => chemins(x).some(git)) ? INCONNUE : r, k];
  };
  for (const x of l) { const r = un(x); if (r.n === 2) return r; if (r.n > pire.n) pire = r; }
  return pire;
}

// ---------- Le dossier de données de Working Bob ----------
// Ses réglages, ses discussions et son coffre : aucune IA n'y touche, même en accès complet. Le coffre est chiffré ; ceci évite déjà qu'une commande simple aille le chercher.
// Limite connue, comme plus haut : un programme écrit exprès peut y aller sans le nommer. C'est pour cela que les clés y sont chiffrées et que la commande d'un programme inconnu se demande.
const TROUSSEAU = /\b(?:secret-tool|kwallet-query|keyctl)\b|\bsecurity\s+(?:find|dump|export|unlock)-|ProtectedData\b|CryptUnprotectData|Get-StoredCredential|\bcoffre\.json\b/i;
const RECURSIF = /(?:^|[\s;|&(])(?:(?:e|f|z)?grep|rg|ag|ack|tar|zip|7za?|rsync|cp|scp|robocopy|xcopy|findstr|Select-String|sls|Copy-Item|Compress-Archive)(?:\.exe)?\s|\bfind\b.*(?:-exec|-delete|xargs)/i;
/** Cette commande vise-t-elle le dossier de données ? `donnees` : ce dossier et l'ancien ; `cwd` : où elle part ; `sauf` : le sous-dossier où travaille une discussion sans dépôt (un chemin, ou ses différentes écritures) ; `maison` : le dossier personnel ; `env` : les variables de l'ordinateur. */
export function viseDonnees(cmd, { donnees, cwd, sauf = '', maison, env = process.env, win = process.platform === 'win32' }) {
  const t = String(cmd); if (TROUSSEAU.test(t)) return true;
  const P = win ? path.win32 : path.posix, bas = x => win || process.platform === 'darwin' ? x.toLowerCase() : x, bouts = x => bas(P.normalize(x)).split(/[\\/]/).filter(Boolean), cibles = donnees.map(bouts), noms = new Set(donnees.map(d => bas(P.basename(d))).filter(n => n.length > 5)), libres = [sauf].flat().filter(Boolean).map(bouts), permis = b => libres.some(l => l.every((s, k) => b[k] === s));
  const variables = x => x.replace(/^~(?=$|[\\/])/, () => maison).replace(/\$\{?env:(\w+)\}?|%(\w+)%|\$\{(\w+)(?:[:-][^}]*)?\}|\$(\w+)/gi, (m, a, b, c, d) => { const k = a || b || c || d; return k.toUpperCase() === 'HOME' || k.toUpperCase() === 'USERPROFILE' ? maison : env[k] ?? env[Object.keys(env).find(y => y.toUpperCase() === k.toUpperCase())] ?? m; });
  const mots = [...t.matchAll(/(?:"[^"]*"|'[^']*'|\\[^]|[^\s;|&<>()"'\\])+/g)].map(([m]) => win ? m.replace(/["']/g, '') : m.replace(/"((?:\\.|[^"])*)"|'([^']*)'|\\([^])/g, (x, a, b, c) => a ?? b ?? c));
  let la = [cwd]; // « WORKIN~1 » est aussi « Working Bob » : Windows garde un nom court à côté du vrai. Ses deux premières lettres suffisent pour refuser.
  const court = (a, b) => win && /^[^~]{2,6}~\d+(\.|$)/.test(a) && b.replace(/ /g, '').startsWith(a.slice(0, 2)), pareil = (a, b) => a === b || court(a, b) || /[*?[{]/.test(a) && motif(bas(a)).test(b);
  for (const [i, brut] of mots.entries()) for (const m of brut.includes('=') ? [brut, brut.slice(brut.indexOf('=') + 1)] : [brut]) {
    const v = variables(m), va = /^(cd|pushd|chdir|Set-Location|sl)$/i.test(mots[i - 1] || ''); if (!v || v.startsWith('-') && !v.includes('/')) continue;
    const ici = la.map(d => P.resolve(d, v)); if ((va || /[\\/]/.test(v)) && bouts(v).some(s => noms.has(s)) && !ici.every(x => permis(bouts(x)))) return true;
    for (const x of ici) { const b = bouts(x); if (permis(b)) continue; for (const c of cibles) {
      const e = b.indexOf('**'), n = Math.min(e < 0 ? b.length : e, c.length); if (!c.slice(0, n).every((s, k) => pareil(b[k], s))) continue; if (e >= 0) return true;
      if (b.length >= c.length && !(b.length === 1 && c.length > 1) || (va ? false : RECURSIF.test(t) && /[\\/~$%.]/.test(m) && P.resolve(cwd, v) !== P.resolve(cwd))) return true;
    } } if (va) la = [...la, ...ici].slice(-6);
  }
  return false;
}
