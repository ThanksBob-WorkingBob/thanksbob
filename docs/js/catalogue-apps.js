// Les applications que Working Bob propose de relier, rangées par sujet (choix du propriétaire ; Zapier n'y est pas, à sa demande).
// Chaque adresse est celle de l'éditeur lui-même. `node outils/applications.mjs`, lancé sur GitHub, vérifie qu'elle répond et qu'on peut s'y connecter :
// celle qui échoue porte `non: 1` et ne se montre pas. Asana, Calendly, Box et Intercom attendent la confirmation de leur éditeur ; Slack et Figma n'acceptent que des applications inscrites chez eux.
// `argent` : elle peut payer, rembourser ou virer. `lo` : son logo est dans img/apps (simple-icons, domaine public).
import { L } from './langue.js';

export const SUJETS = () => [['e', L`Travail en équipe`], ['c', L`Création`], ['v', L`Vente, publicité et argent`], ['d', L`Développement`], ['r', L`Recherche et vie pratique`]];
/** Le sujet des applications livrées depuis le début (connexions.js). */
export const SUJET = { gmail: 'e', gagenda: 'e', gdrive: 'e', outlook: 'e', oagenda: 'e', notion: 'e', linear: 'e', clickup: 'e', fireflies: 'e', wix: 'c', paypal: 'v', github: 'd', hf: 'r' };
export const CATALOGUE = [
  { id: 'atlassian', n: 'Atlassian', s: 'e', d: L`Jira et Confluence`, url: 'https://mcp.atlassian.com/v1/mcp/authv2', lo: 1 },
  { id: 'monday', n: 'monday.com', s: 'e', d: L`Tableaux et tâches d’équipe`, url: 'https://mcp.monday.com/mcp' },
  { id: 'airtable', n: 'Airtable', s: 'e', d: L`Vos tableaux et vos données`, url: 'https://mcp.airtable.com/mcp', lo: 1 },
  { id: 'todoist', n: 'Todoist', s: 'e', d: L`Vos tâches`, url: 'https://ai.todoist.net/mcp', lo: 1 },
  { id: 'basecamp', n: 'Basecamp', s: 'e', d: L`Suivi de travaux en équipe`, url: 'https://mcp.basecamp.com/mcp', lo: 1 },
  { id: 'teamwork', n: 'Teamwork', s: 'e', d: L`Suivi de travaux pour les clients`, url: 'https://mcp.ai.teamwork.com' },
  { id: 'mural', n: 'Mural', s: 'e', d: L`Tableaux blancs partagés`, url: 'https://mcp-canvas.mural.co/mcp', lo: 1 },
  { id: 'evernote', n: 'Evernote', s: 'e', d: L`Vos notes`, url: 'https://mcp.evernote.com/mcp', lo: 1 },
  { id: 'craft', n: 'Craft', s: 'e', d: L`Documents et notes`, url: 'https://mcp.craft.do/my/mcp' },
  { id: 'anydo', n: 'Any.do', s: 'e', d: L`Tâches et rappels`, url: 'https://mcp.any.do/mcp' },
  { id: 'egnyte', n: 'Egnyte', s: 'e', d: L`Fichiers d’entreprise`, url: 'https://mcp-server.egnyte.com/mcp', lo: 1 },
  { id: 'pandadoc', n: 'PandaDoc', s: 'e', d: L`Devis et documents à signer`, url: 'https://mcp.pandadoc.com/v1/mcp' },
  { id: 'canva', n: 'Canva', s: 'c', d: L`Créer et modifier des visuels`, url: 'https://mcp.canva.com/mcp' },
  { id: 'webflow', n: 'Webflow', s: 'c', d: L`Votre site Internet`, url: 'https://mcp.webflow.com/mcp', lo: 1 },
  { id: 'elevenlabs', n: 'ElevenLabs', s: 'c', d: L`Voix, sons et musique`, url: 'https://api.us.elevenlabs.io/v1/mcp', lo: 1, non: 1 },   // elle demande une clé, pas une connexion (vérifié le 2 janvier 2027)
  { id: 'runway', n: 'Runway', s: 'c', d: L`Images et vidéos`, url: 'https://mcp.runwayml.com/mcp' },
  { id: 'cloudinary', n: 'Cloudinary', s: 'c', d: L`Images et vidéos de votre site`, url: 'https://asset-management.mcp.cloudinary.com/mcp', lo: 1 },
  { id: 'invideo', n: 'InVideo', s: 'c', d: L`Vidéos`, url: 'https://mcp.invideo.io/mcp' },
  { id: 'heygen', n: 'HeyGen', s: 'c', d: L`Vidéos avec un présentateur`, url: 'https://mcp.heygen.com/mcp/hyperframes/' },
  { id: 'lottiefiles', n: 'LottieFiles', s: 'c', d: L`Animations`, url: 'https://creator.mcp.lottiefiles.com/mcp', lo: 1 },
  { id: 'picsart', n: 'Picsart', s: 'c', d: L`Retouche d’images`, url: 'https://api.picsart.com/gen-ai/mcp', lo: 1 },
  { id: 'typeform', n: 'Typeform', s: 'c', d: L`Formulaires et réponses`, url: 'https://api.typeform.com/mcp', lo: 1 },
  { id: 'jotform', n: 'Jotform', s: 'c', d: L`Formulaires et réponses`, url: 'https://mcp.jotform.com/' },
  { id: 'sanity', n: 'Sanity', s: 'c', d: L`Contenu de votre site`, url: 'https://mcp.sanity.io', lo: 1 },
  { id: 'hubspot', n: 'HubSpot', s: 'v', d: L`Clients et ventes`, url: 'https://mcp.hubspot.com', lo: 1, non: 1 },   // n’accepte que des applications inscrites chez lui (vérifié le 2 janvier 2027)
  { id: 'close', n: 'Close', s: 'v', d: L`Clients et appels`, url: 'https://mcp.close.com/mcp' },
  { id: 'buffer', n: 'Buffer', s: 'v', d: L`Publications sur les réseaux`, url: 'https://mcp.buffer.com/mcp', lo: 1 },
  { id: 'beehiiv', n: 'beehiiv', s: 'v', d: L`Votre lettre d’information`, url: 'https://mcp.beehiiv.com/mcp' },
  { id: 'ahrefs', n: 'Ahrefs', s: 'v', d: L`Votre place dans les moteurs de recherche`, url: 'https://api.ahrefs.com/mcp/mcp' },
  { id: 'supermetrics', n: 'Supermetrics', s: 'v', d: L`Chiffres de vos publicités`, url: 'https://mcp.supermetrics.com/mcp' },
  { id: 'windsor', n: 'Windsor.ai', s: 'v', d: L`Chiffres de vos publicités`, url: 'https://mcp.windsor.ai/mcp', non: 1 },   // adresse introuvable (vérifié le 2 janvier 2027)
  { id: 'resend', n: 'Resend', s: 'v', d: L`Envoi de mails depuis votre site`, url: 'https://mcp.resend.com/mcp', lo: 1 },
  { id: 'stripe', n: 'Stripe', s: 'v', d: L`Clients, produits, paiements`, url: 'https://mcp.stripe.com', argent: 1, lo: 1 },
  { id: 'paddle', n: 'Paddle', s: 'v', d: L`Abonnements et paiements`, url: 'https://mcp.paddle.com/mcp', argent: 1, lo: 1 },
  { id: 'gocardless', n: 'GoCardless', s: 'v', d: L`Prélèvements`, url: 'https://mcp.gocardless.com/mcp', argent: 1 },
  { id: 'square', n: 'Square', s: 'v', d: L`Caisse et paiements`, url: 'https://mcp.squareup.com/mcp', argent: 1, lo: 1 },
  { id: 'qonto', n: 'Qonto', s: 'v', d: L`Compte professionnel`, url: 'https://mcp.qonto.com/mcp', argent: 1 },
  { id: 'gitlab', n: 'GitLab', s: 'd', d: L`Dépôts de code`, url: 'https://gitlab.com/api/v4/mcp', lo: 1 },
  { id: 'vercel', n: 'Vercel', s: 'd', d: L`Mise en ligne de sites`, url: 'https://mcp.vercel.com', lo: 1 },
  { id: 'cloudflare', n: 'Cloudflare', s: 'd', d: L`Hébergement de sites`, url: 'https://bindings.mcp.cloudflare.com/mcp', lo: 1 },
  { id: 'supabase', n: 'Supabase', s: 'd', d: L`Bases de données`, url: 'https://mcp.supabase.com/mcp', lo: 1 },
  { id: 'prisma', n: 'Prisma', s: 'd', d: L`Bases de données`, url: 'https://mcp.prisma.io/mcp', lo: 1 },
  { id: 'railway', n: 'Railway', s: 'd', d: L`Mise en ligne d’applications`, url: 'https://mcp.railway.com/', lo: 1 },
  { id: 'digitalocean', n: 'DigitalOcean', s: 'd', d: L`Serveurs`, url: 'https://mcp.digitalocean.com/mcp', lo: 1 },
  { id: 'flyio', n: 'Fly.io', s: 'd', d: L`Mise en ligne d’applications`, url: 'https://mcp.fly.io' },
  { id: 'sentry', n: 'Sentry', s: 'd', d: L`Erreurs de vos applications`, url: 'https://mcp.sentry.dev/mcp', lo: 1 },
  { id: 'newrelic', n: 'New Relic', s: 'd', d: L`Surveillance de vos applications`, url: 'https://mcp.newrelic.com/mcp', lo: 1 },
  { id: 'honeycomb', n: 'Honeycomb', s: 'd', d: L`Surveillance de vos applications`, url: 'https://mcp.honeycomb.io/mcp' },
  { id: 'posthog', n: 'PostHog', s: 'd', d: L`Usage de vos applications`, url: 'https://mcp.posthog.com/mcp', lo: 1 },
  { id: 'amplitude', n: 'Amplitude', s: 'd', d: L`Usage de vos applications`, url: 'https://mcp.amplitude.com/mcp' },
  { id: 'circleci', n: 'CircleCI', s: 'd', d: L`Essais automatiques du code`, url: 'https://mcp.circleci.com/v1/mcp', lo: 1 },
  { id: 'postman', n: 'Postman', s: 'd', d: L`Essais d’API`, url: 'https://mcp.postman.com/mcp', lo: 1 },
  { id: 'clerk', n: 'Clerk', s: 'd', d: L`Comptes de vos utilisateurs`, url: 'https://mcp.clerk.com/mcp', lo: 1 },
  { id: 'workos', n: 'WorkOS', s: 'd', d: L`Comptes de vos utilisateurs`, url: 'https://mcp.workos.com/mcp' },
  { id: 'context7', n: 'Context7', s: 'd', d: L`Documentations à jour`, url: 'https://mcp.context7.com/mcp' },
  { id: 'exa', n: 'Exa', s: 'r', d: L`Recherche sur Internet`, url: 'https://mcp.exa.ai/mcp' },
  { id: 'apify', n: 'Apify', s: 'r', d: L`Données de sites Internet`, url: 'https://mcp.apify.com/' },
  { id: 'wolfram', n: 'Wolfram', s: 'r', d: L`Calculs et données`, url: 'https://agenttools.wolfram.com/mcp', lo: 1, non: 1 },   // ne répond pas (vérifié le 2 janvier 2027)
  { id: 'scite', n: 'scite', s: 'r', d: L`Articles scientifiques`, url: 'https://api.scite.ai/mcp' },
  { id: 'deepl', n: 'DeepL', s: 'r', d: L`Traductions`, url: 'https://mcp.deepl.com/v1/mcp', lo: 1 },
  { id: 'trivago', n: 'trivago', s: 'r', d: L`Hôtels`, url: 'https://mcp.trivago.com/mcp', lo: 1 },
].filter(x => !x.non);
