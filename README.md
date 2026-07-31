# Vigie — API de vision (extraction automatique du DIPA)

Petit backend Next.js qui expose un seul endpoint :

```
POST /api/analyser-dipa
Body JSON : { "image": "<base64 sans préfixe data:>", "mediaType": "image/jpeg" }
Réponse   : { "champs": { ninea, rc, carteImpExp, reference, ... } }
```

Il envoie la photo à l'API vision de Claude (Anthropic) avec un prompt qui
force une réponse JSON structurée correspondant aux champs du formulaire DIPA
utilisés dans `vigie-fraude.html`.

## 1. Configurer la clé API

Créez une clé sur https://console.anthropic.com, puis :

```bash
cp .env.example .env.local
# éditez .env.local et collez votre clé
```

## 2. Tester en local

```bash
npm install
npm run dev
```

Testez avec curl (remplacez `<BASE64>` par une image encodée) :

```bash
curl -X POST http://localhost:3000/api/analyser-dipa \
  -H "Content-Type: application/json" \
  -d '{"image":"<BASE64>","mediaType":"image/jpeg"}'
```

## 3. Déployer sur Vercel

Même flux que vos autres projets (Outam) :

```bash
git init
git add .
git commit -m "Vigie vision API"
git remote add origin https://<TOKEN>@github.com/<votre-user>/vigie-vision-api.git
git push -u origin main
```

Puis sur vercel.com :
1. **New Project** → **Import** le repo `vigie-vision-api`
2. Dans **Environment Variables**, ajoutez `ANTHROPIC_API_KEY` avec votre clé
3. **Deploy**

Vous obtenez une URL du type `https://vigie-vision-api.vercel.app`.

## 4. Brancher la démo HTML dessus

Dans `vigie-fraude.html`, tout en haut du `<script>`, ajoutez :

```js
const API_ANALYSE_DIPA = 'https://vigie-vision-api.vercel.app/api/analyser-dipa';
```

Et remplacez le contenu de `remplirDepuisPhotoSimulee()` / le handler de
l'input photo par un vrai appel `fetch` vers cette URL avec l'image en
base64 — je peux faire cette modification directement si vous déployez
l'API et me donnez l'URL obtenue.

## Sécurité

- La clé Anthropic reste côté serveur (variable d'environnement Vercel) —
  jamais exposée au navigateur.
- CORS est ouvert à `*` par défaut dans `route.ts` pour que le fichier HTML
  statique (hébergé ailleurs) puisse appeler l'API. Restreignez-le à votre
  domaine exact une fois en production.
