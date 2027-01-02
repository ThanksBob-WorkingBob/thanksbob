// Les services dont Working Bob reconnaît une clé : son nom de variable, sa forme, la seule adresse où elle part, et la page où la trouver.
// Ce fichier existe en deux exemplaires identiques, docs/js/ et bureau/ : la page et l'ordinateur s'en servent chacun de leur côté (tests/coffre.test.mjs le vérifie).
// i : son logo ; n : son nom ; v : le nom de variable habituel ; nom : les noms de variable qui lui vont ; h : son adresse ; f : la forme de ses clés ; ou : où la trouver. Sans `h`, la clé est donnée au programme.
const S = (i, n, v, nom, h, f, ou = '') => ({ i, n, v, nom, h: h ? 'https://' + h : '', f, ou: ou && 'https://' + ou });
export const CONNUS = [
  S('anthropic', 'Anthropic', 'ANTHROPIC_API_KEY', /ANTHROPIC|CLAUDE/, 'api.anthropic.com', /sk-ant-[\w-]{20,}/, 'platform.claude.com/settings/keys'),
  S('openrouter', 'OpenRouter', 'OPENROUTER_API_KEY', /OPEN_?ROUTER/, 'openrouter.ai', /sk-or-[\w-]{20,}/, 'openrouter.ai/keys'),
  S('openai', 'OpenAI', 'OPENAI_API_KEY', /OPEN_?AI/, 'api.openai.com', /sk-(?:proj-|svcacct-|admin-)[\w-]{20,}|sk-[A-Za-z0-9]{40,}/, 'platform.openai.com/api-keys'),
  S('deepseek', 'DeepSeek', 'DEEPSEEK_API_KEY', /DEEPSEEK/, 'api.deepseek.com', /sk-[0-9a-f]{32}/, 'platform.deepseek.com/api_keys'),
  S('groq', 'Groq', 'GROQ_API_KEY', /GROQ/, 'api.groq.com', /gsk_\w{20,}/, 'console.groq.com/keys'),
  S('grok', 'xAI', 'XAI_API_KEY', /XAI|GROK/, 'api.x.ai', /xai-[\w-]{20,}/, 'console.x.ai'),
  S('gemini', 'Gemini', 'GEMINI_API_KEY', /GEMINI|GOOGLE_(?:GENERATIVE_)?AI/, 'generativelanguage.googleapis.com', null, 'aistudio.google.com/apikey'),
  S('google', 'Google', 'GOOGLE_API_KEY', /GOOGLE_(?:MAPS_)?API/, 'maps.googleapis.com', /AIza[\w-]{35}/, 'console.cloud.google.com/apis/credentials'),
  S('mistral', 'Mistral', 'MISTRAL_API_KEY', /MISTRAL/, 'api.mistral.ai', null, 'console.mistral.ai/api-keys'),
  S('elevenlabs', 'ElevenLabs', 'ELEVENLABS_API_KEY', /ELEVEN_?(?:LABS)?/, 'api.elevenlabs.io', /sk_[0-9a-f]{48}/, 'elevenlabs.io/app/settings/api-keys'),
  S('stripe', 'Stripe', 'STRIPE_SECRET_KEY', /STRIPE_(?!WEBHOOK)/, 'api.stripe.com', /[sr]k_(?:live|test)_\w{16,}/, 'dashboard.stripe.com/apikeys'),
  S('hf', 'Hugging Face', 'HF_TOKEN', /HUGGING_?FACE|(?:^|_)HF_/, 'huggingface.co', /hf_[A-Za-z0-9]{30,}/, 'huggingface.co/settings/tokens'),
  S('github', 'GitHub', 'GITHUB_TOKEN', /GITHUB|(?:^|_)GH_/, 'api.github.com', /github_pat_\w{20,}|gh[pousr]_\w{30,}/, 'github.com/settings/tokens'),
  S('gitlab', 'GitLab', 'GITLAB_TOKEN', /GITLAB/, 'gitlab.com', /glpat-[\w-]{20,}/, 'gitlab.com/-/user_settings/personal_access_tokens'),
  S('notion', 'Notion', 'NOTION_TOKEN', /NOTION/, 'api.notion.com', /ntn_\w{30,}|secret_[A-Za-z0-9]{43}/, 'www.notion.so/profile/integrations'),
  S('slack', 'Slack', 'SLACK_BOT_TOKEN', /SLACK_(?!WEBHOOK)/, 'slack.com', /xox[abeoprs]-[\w-]{10,}/, 'api.slack.com/apps'),
  S('resend', 'Resend', 'RESEND_API_KEY', /RESEND/, 'api.resend.com', /re_[A-Za-z0-9]{8,}_\w{16,}/, 'resend.com/api-keys'),
  S('sendgrid', 'SendGrid', 'SENDGRID_API_KEY', /SENDGRID/, 'api.sendgrid.com', /SG\.[\w-]{16,}\.[\w-]{16,}/, 'app.sendgrid.com/settings/api_keys'),
  S('replicate', 'Replicate', 'REPLICATE_API_TOKEN', /REPLICATE/, 'api.replicate.com', /r8_[A-Za-z0-9]{30,}/, 'replicate.com/account/api-tokens'),
  S('cloudflare', 'Cloudflare', 'CLOUDFLARE_API_TOKEN', /CLOUDFLARE|(?:^|_)CF_API/, 'api.cloudflare.com', null, 'dash.cloudflare.com/profile/api-tokens'),
  S('vercel', 'Vercel', 'VERCEL_TOKEN', /VERCEL/, 'api.vercel.com', null, 'vercel.com/account/tokens'),
  S('linear', 'Linear', 'LINEAR_API_KEY', /LINEAR/, 'api.linear.app', /lin_api_\w{30,}/, 'linear.app/settings/account/security'),
  S('npm', 'npm', 'NPM_TOKEN', /NPM_/, '', /npm_[A-Za-z0-9]{36}/, 'www.npmjs.com/settings/~/tokens'),
  S('aws', 'Amazon Web Services', 'AWS_SECRET_ACCESS_KEY', /AWS_/, '', /(?:AKIA|ASIA)[0-9A-Z]{16}/),
  S('postgresql', 'Base de données', 'DATABASE_URL', /DATABASE|POSTGRES|MYSQL|MONGO|REDIS|(?:^|_)DB_/, '', /(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?):\/\/[^\s/:@]*:[^\s@]{3,}@[^\s"'`]+/),
  S('', '', 'PRIVATE_KEY', /(?!)/, '', /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]{40,}?-----END [A-Z ]*PRIVATE KEY-----/),
];
/** Le service d'un nom de variable, ou rien. */
export const parNom = v => CONNUS.find(s => s.nom.test(String(v).toUpperCase())) || null;
/** Le service qu'un nom écrit désigne (« ElevenLabs », « la clé Stripe »). */
export const parService = t => { const x = String(t).toLowerCase().replace(/[^a-z0-9]/g, ''); return x.length < 3 ? null : CONNUS.find(s => s.n && s.h && x.includes(s.n.toLowerCase().replace(/[^a-z0-9]/g, ''))) || null; };
export const parHote = h => CONNUS.find(s => s.h && s.h === 'https://' + h) || null;
/** Les clés reconnues dans un texte : [{ s : le service, v : la clé }]. Une forme trop vague (Mistral, Cloudflare…) n'y est pas : mieux vaut en manquer une que d'alarmer pour rien. */
export function trouver(t) {
  const l = []; for (const s of CONNUS) if (s.f) for (const [v] of String(t).matchAll(new RegExp(`(?<![\\w-])(?:${s.f.source})(?![\\w])`, 'g'))) if (!l.some(x => x.v.includes(v)) && !/(?:x{6,}|\*{3,}|(.)\1{11,}|\.\.\.|example|exemple)/i.test(v)) l.push({ s, v });
  return l;
}
// Ce qu'un outil ou une adresse fait, d'après ses mots. Payer, rembourser et virer se demandent à chaque fois ; envoyer et effacer ne passent jamais pour une lecture.
export const PAIE = /(?:^|[^a-z])(?:pay|pays|paying|payments?|payouts?|paid|refund(?:s|ed|ing)?|charges?|checkout|purchas\w*|buy|transfer(?:s|red|ring)?|withdraw\w*|payment_intents?|tip|donat\w*|wire|subscribe|paie[rz]?|payer|paiements?|rembours\w*|vir(?:er|ements?)|achet\w*|acheter|pagar|pagos?|reembols\w*|bezahl\w*|zahl(?:en|ung)\w*|überweis\w*)(?![a-z])/i;
export const AGIT = /(?:^|[^a-z])(?:send|sends|sent|sending|post|posts|publish\w*|delete[sd]?|deleting|remov\w*|destroy\w*|eras\w*|purg\w*|drop|wipe|trash|cancel\w*|archiv\w*|creat\w*|updat\w*|modif\w*|edits?|write[sn]?|insert\w*|invit\w*|shar(?:e|es|ing)|upload\w*|deploy\w*|execut\w*|run|revok\w*|approv\w*|merge[sd]?|assign\w*|replac\w*|renam\w*|mov(?:e|es|ing)|envoy\w*|envoi|effac\w*|supprim\w*|publi(?:er|e)|cré(?:er|e)|modifi\w*|enviar?|borrar?|eliminar?|senden|löschen)(?![a-z])/i;
/** Les mots d'un nom d'outil : « sendEmail » et « send_email » se lisent pareil. */
export const mots = t => String(t ?? '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_\-./:]+/g, ' ');
