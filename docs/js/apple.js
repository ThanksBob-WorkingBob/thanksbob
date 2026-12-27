// Retour d'une connexion commencée dans l'app Apple : on rend la réponse à l'app.
if (/[?#&]state=apple\./.test(location.search + location.hash) && location.protocol === 'https:') location.replace('thanksbob://retour' + location.search + location.hash);
