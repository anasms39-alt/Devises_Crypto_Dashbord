# Handoff — Crypto&FX

Document de passation technique pour reprendre, lancer, maintenir et faire évoluer l'application **Crypto&FX**.

---

## 1. Vue d'ensemble du projet

**Crypto&FX** est une application web permettant de consulter, suivre, comparer et convertir des devises traditionnelles (fiat) et des cryptomonnaies à partir de données de marché réelles.

### Stack technique
- **Frontend :** HTML5, CSS3, JavaScript natif (modules ES, sans React, sans Vite, sans bundler ni dépendance Node.js), graphiques SVG interactifs en JS pur (`js/chart.js`), icônes Lucide SVG intégrées (`js/icons.js`), client HTTP `fetch()` (`js/api.js`).
- **Backend :** Python 3.10+, FastAPI, Uvicorn, HTTPX, Pydantic, `python-dotenv` (un seul service REST modulaire qui sert aussi les fichiers statiques de `frontend/`).
- **Persistance locale :** `localStorage` uniquement (aucune base de données, aucune authentification, aucun Docker, aucune couche IA).

---

## 2. Architecture et fichiers

```text
tech_web/
├── .gitattributes
├── .gitignore
├── README.md
├── handoff.md
├── backend/
│   ├── .env.example          # Modèle de configuration (sans clés secrètes)
│   ├── requirements.txt      # Dépendances Python du backend
│   ├── main.py               # Application FastAPI, CORS, montage statique frontend/
│   ├── config.py             # Chargement .env (backend/.env ou .env racine)
│   ├── cache.py              # Cache mémoire TTL (avec mode secours is_stale)
│   ├── market_data.py        # Clients Frankfurter API v2 & CoinGecko API v3
│   ├── converter.py          # Logique de conversion fiat/crypto
│   ├── notifications.py      # Évaluation des alertes locales contre les cours réels
│   └── routes.py             # Endpoints REST /api/*
└── frontend/
    ├── index.html
    ├── css/
    │   └── styles.css        # Variables CSS des thèmes Sombre & Clair + responsive
    └── js/
        ├── app.js            # Shell applicatif, navigation, vérification périodique des alertes
        ├── api.js            # Appels fetch() vers FastAPI et extraction des erreurs
        ├── chart.js          # Graphique aire/courbe SVG interactif avec tooltip
        ├── format.js         # Formatage nombres, devises, pourcentages, dates, échappement HTML
        ├── icons.js          # Icônes SVG Lucide intégrées
        ├── storage.js        # Lecture/écriture localStorage (préférences & alertes)
        ├── ui.js             # États de chargement, erreur, vide, avertissement, source
        └── pages/
            ├── dashboard.js
            ├── currencies.js
            ├── crypto.js
            ├── converter.js
            ├── notifications.js
            └── settings.js
```

---

## 3. Sources de données et endpoints API

### Sources externes (côté backend uniquement)
- **Devises traditionnelles :** `https://api.frankfurter.dev/v2` (`/currencies` filtré sur `type == "currency"`, `/rates`). Aucune clé API requise.
- **Cryptomonnaies :** `https://api.coingecko.com/api/v3` (`/coins/markets`, `/coins/{id}/market_chart`). Clé Demo optionnelle via `COINGECKO_API_KEY` (`x-cg-demo-api-key`).
- **Cache mémoire (`backend/cache.py`) :** TTL par défaut de `60s` pour les cours, `300s` pour les taux de change et les historiques, `3600s` pour le catalogue fiat. En cas d'indisponibilité temporaire d'une API externe avec cache expiré disponible, la réponse inclut `is_stale: true` et un champ `warning` affiché dans l'UI.
- **Démarrage et performances (`backend/main.py`) :** le `lifespan` FastAPI lance un préchauffage du cache en arrière-plan (taux USD/MAD, top 50 crypto, historique Bitcoin). `/api/market/summary` interroge Frankfurter et CoinGecko en parallèle, et `fetch_crypto_markets` applique un *stale-while-revalidate* : les données expirées sont servies immédiatement pendant qu'une tâche d'actualisation tourne en arrière-plan. Les données crypto (cours et historiques) sont mises en cache dans la devise native CoinGecko (palier 50/100 pour les cours) puis converties à la volée : USD et MAD partagent le même appel, et un verrou par clé de cache (*single-flight*) empêche les appels simultanés en double.
- **Devise MAD :** CoinGecko ne supporte pas `vs_currency=mad`. Le backend interroge donc CoinGecko en USD puis convertit les cours avec le taux USD → MAD de Frankfurter (`market_data._resolve_crypto_vs_currency`). Les réponses exposent `converted_from`, `conversion_rate` et `conversion_source`, affichés dans l'UI par un badge « Prix convertis depuis USD ».

### Endpoints FastAPI (`backend/routes.py`)
- `GET /api/health` — État du service.
- `GET /api/market/summary?base=USD` — Résumé Dashboard (devises + top 50 cryptos).
- `GET /api/fiat?base=USD` — Taux des devises traditionnelles.
- `GET /api/fiat/history?base=USD&quote=EUR&days=30` — Historique d'une paire fiat (`7` à `365` jours).
- `GET /api/crypto?vs_currency=usd&limit=50` — Liste des principales cryptomonnaies.
- `GET /api/crypto/{coin_id}/history?vs_currency=usd&days=7` — Historique d'une cryptomonnaie.
- `GET /api/assets` — Catalogue combiné (devises + cryptos) pour le convertisseur et les alertes.
- `POST /api/convert` — Conversion (`from_id`, `from_type`, `to_id`, `to_type`, `amount`).
- `POST /api/notifications/check` — Évaluation d'une liste d'alertes locales par rapport aux cours en direct.

---

## 4. UI / UX et comportement clé

- **Six pages :** `Dashboard`, `Devises`, `Cryptomonnaies`, `Convertisseur`, `Notifications`, `Paramètres`.
- **Navigation :** Sidebar verticale compacte (`64px`, sticky sur `100vh`) contenant uniquement les icônes Lucide (`layout-dashboard`, `globe`, `bitcoin`, `arrow-left-right`, `bell`, `settings`) avec tooltips au survol et bouton thème en bas ; barre de navigation inférieure sur mobile (`< 768px`).
- **Thèmes :**
  - **Sombre :** `#123052` (fond), `#17466A` (surfaces), `#35B9B0` (accent turquoise), `#A5E5D9` (menthe / hausse), `#F28C82` (corail / baisse / alerte), `#F3F8F7` (texte).
  - **Clair :** `#F3F8F7` (fond), `#FFFFFF` / `#E7F1F4` (surfaces), `#123052` (texte), `#1D9A92` (accent contrasté).
- **Persistance (`localStorage`) :**
  - `cryptofx_preferences` : thème, devise de référence par défaut, nombre de décimales, vérification automatique des alertes.
  - `cryptofx_alerts` : alertes de prix locales.
  - **Limitation importante :** la surveillance des alertes fonctionne uniquement lorsque l'application est ouverte dans le navigateur (pas de surveillance en arrière-plan navigateur fermé).

---

## 5. Lancement en local

```powershell
cd backend
.\.venv\Scripts\python main.py
```
*(Si l'environnement virtuel n'est pas encore créé : `python -m venv .venv`, installer `requirements.txt`, et copier `backend\.env.example` vers `backend\.env` si besoin.)*

Ouvrir ensuite `http://127.0.0.1:8001/` dans le navigateur (documentation API : `http://127.0.0.1:8001/docs`, port configurable via `BACKEND_PORT`).

> **Ne pas ouvrir `frontend/index.html` en `file://` :** les navigateurs bloquent les requêtes d'une page `file://` vers le backend local. Dans ce cas, `index.html` affiche automatiquement un message d'aide renvoyant vers `http://127.0.0.1:8001/`.

---

## 6. Points d'attention

- **Quotas CoinGecko :** sans clé `COINGECKO_API_KEY`, l'API publique CoinGecko applique une limitation dynamique (~5–30 req/min). En cas d'erreurs `429`, renseigner une clé Demo gratuite dans `backend/.env` ou augmenter `CACHE_TTL_RATES_SECONDS`.
- **Variables d'environnement :** ne jamais commiter `.env` ou `backend/.env` (exclus dans `.gitignore`).
