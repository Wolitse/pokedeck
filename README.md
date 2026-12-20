# PokéDeck

App perso : toutes les cartes du format Standard (image + texte), leur popularité en tournoi, et un deck builder avec vérification de légalité. Web app installable sur mobile (PWA).

## Sources
- Cartes : [TCGdex](https://tcgdex.dev) (anglais). Légalité = marques de régulation listées dans `src/format.json` + énergies de base + réimpressions au texte identique.
- Popularité : decklists du top 32 des tournois en ligne [Limitless](https://play.limitlesstcg.com) de 32+ joueurs sur les 30 derniers jours.
- Les données sont régénérées chaque lundi par la GitHub Action (`scripts/build-data.mjs`).

## Rotation / bans
Modifier `src/format.json` (`legalRegulationMarks`, `banned`), puis pousser.

## Dev
```bash
npm install
node scripts/build-data.mjs   # ~2 min
npm run dev
```

## Synchronisation (Supabase)
1. Créer un projet sur supabase.com (offre gratuite).
2. SQL Editor : exécuter `supabase/schema.sql`.
3. Authentication > URL Configuration : Site URL et Redirect URL = l'URL GitHub Pages de l'app.
4. Dans le repo GitHub : Settings > Secrets and variables > Actions > Variables : `SUPABASE_URL` et `SUPABASE_ANON_KEY`.
En local : mêmes valeurs dans `.env.local` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
