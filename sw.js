// Compteur de belote : garde l’application disponible sans connexion
const CACHE = "belote-1";
const FICHIERS = ["./", "./index.html", "./manifest.webmanifest", "./icone-180.png", "./icone-192.png", "./icone-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(noms => Promise.all(noms.filter(n => n.startsWith("belote-") && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});

const garder = (requete, reponse) => {
  if (reponse.ok || reponse.type === "opaque") {
    const copie = reponse.clone();
    caches.open(CACHE).then(c => c.put(requete, copie));
  }
  return reponse;
};

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);

  // Les polices changent rarement : la copie locale d’abord
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(rep => garder(r, rep))));
    return;
  }
  if (u.origin !== location.origin) return;

  // Le reste : la version en ligne d’abord (pour recevoir les mises à jour), la copie si pas de réseau
  const copie = () => caches.match(r, { ignoreSearch: true })
    .then(m => m || (r.mode === "navigate" ? caches.match("./index.html") : undefined));
  const reseau = fetch(r).then(rep => garder(r, rep));
  const tropLent = new Promise(ok => setTimeout(ok, 4000)).then(copie).then(m => m || reseau);
  e.respondWith(Promise.race([reseau, tropLent]).catch(() => copie()));
});
