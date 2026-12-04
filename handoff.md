# Handoff — Crypto&FX

Document de passation technique pour reprendre, lancer, maintenir et faire évoluer l'application **Crypto&FX**.

---

## 1. Vue d'ensemble du projet

**Crypto&FX** est une application web permettant de consulter, suivre, comparer et convertir des devises traditionnelles (fiat) et des cryptomonnaies à partir de données de marché réelles.

### Stack imposée et respectée
- **Frontend :** React 18, JavaScript uniquement (aucun TypeScript), Vite 6, Tailwind CSS v4, Lucide React, Recharts, Axios.
- **Backend :** Python 3.10+, FastAPI, Uvicorn, HTTPX, Pydantic, `python-dotenv` (un seul service REST modulaire).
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
│   ├── main.py               # Application FastAPI, CORS, gestionnaires d'erreurs
│   ├── config.py             # Chargement .env (backend/.env ou .env racine)
│   ├── cache.py              # Cache mémoire TTL (avec mode secours is_stale)
│   ├── market_data.py        # Clients Frankfurter API v2 & CoinGecko API v3
│   ├── converter.py          # Logique de conversion fiat/crypto
│   ├── notifications.py      # Évaluation des alertes locales contre les cours réels
│   └── routes.py             # Endpoints REST /api/*
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js        # Proxy /api -> http://127.0.0.1:8000
    └── src/
        ├── main.jsx
        ├── App.jsx           # Shell applicatif, navigation, vérification périodique des alertes
        ├── index.css         # Variables CSS des thèmes Sombre & Clair
        ├── api/client.js     # Client Axios et extraction des messages d'erreur
        ├── context/ThemeContext.jsx
        ├── utils/format.js   # Formatage nombres, devises, pourcentages, dates
        ├── utils/storage.js  # Lecture/écriture localStorage (préférences & alertes)
        ├── components/
        │   ├── Sidebar.jsx   # Rail d'icônes sticky + tooltips + toggle thème + barre mobile
        │   ├── AssetChart.jsx
        │   └── StateViews.jsx
        └── pages/
            ├── DashboardPage.jsx
            ├── CurrenciesPage.jsx
            ├── CryptoPage.jsx
            ├── ConverterPage.jsx
            ├── NotificationsPage.jsx
            └── SettingsPage.jsx
```

---

## 3. Sources de données et endpoints API

### Sources externes (côté backend uniquement)
- **Devises traditionnelles :** `https://api.frankfurter.dev/v2` (`/currencies` filtré sur `type == "currency"`, `/rates`). Aucune clé API requise.
- **Cryptomonnaies :** `https://api.coingecko.com/api/v3` (`/coins/markets`, `/coins/{id}/market_chart`). Clé Demo optionnelle via `COINGECKO_API_KEY` (`x-cg-demo-api-key`).
- **Cache mémoire (`backend/cache.py`) :** TTL par défaut de `60s` pour les cours, `300s` pour les historiques, `3600s` pour le catalogue fiat. En cas d'indisponibilité temporaire d'une API externe avec cache expiré disponible, la réponse inclut `is_stale: true` et un champ `warning` affiché dans l'UI.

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
- **Navigation :** Sidebar verticale compacte (`64px`, sticky sur `h-screen`) contenant uniquement les icônes Lucide demandées (`layout-dashboard`, `globe`, `bitcoin`, `arrow-left-right`, `bell`, `settings`) avec tooltips au survol et bouton thème en bas ; barre de navigation inférieure sur mobile (`< md`).
- **Thèmes :**
  - **Sombre :** `#123052` (fond), `#17466A` (surfaces), `#35B9B0` (accent turquoise), `#A5E5D9` (menthe / hausse), `#F28C82` (corail / baisse / alerte), `#F3F8F7` (texte).
  - **Clair :** `#F3F8F7` (fond), `#FFFFFF` / `#E7F1F4` (surfaces), `#123052` (texte), `#1D9A92` (accent contrasté).
- **Persistance (`localStorage`) :**
  - `cryptofx_preferences` : thème, devise de référence par défaut, nombre de décimales, vérification automatique des alertes.
  - `cryptofx_alerts` : alertes de prix locales.
  - **Limitation importante :** la surveillance des alertes fonctionne uniquement lorsque l'application est ouverte dans le navigateur (pas de surveillance en arrière-plan navigateur fermé).

---

## 5. Lancement en local

### Backend
```powershell
cd backend
.\.venv\Scripts\python main.py
```
*(Si l'environnement virtuel n'est pas encore créé : `python -m venv .venv`, installer `requirements.txt`, et copier `backend\.env.example` vers `backend\.env` si besoin.)*

Le backend écoute par défaut sur `http://127.0.0.1:8000` (Swagger UI : `http://127.0.0.1:8000/docs`).

### Frontend
```powershell
cd frontend
npm install
npm run dev
```
Le frontend démarre par défaut sur `http://localhost:5173` (ou le port libre suivant si `5173` est occupé ; lors de la session actuelle, Vite a démarré sur `http://localhost:5176`).

---

## 6. État des vérifications effectuées

- **Build frontend :** `npm --prefix frontend run build` réussi sans erreur (`vite build`).
- **Tests API backend :** 16/16 vérifications réussies sur le serveur FastAPI en cours d'exécution (`/api/health`, `/api/market/summary`, `/api/fiat`, `/api/fiat/history`, `/api/crypto`, `/api/crypto/bitcoin/history`, `/api/assets`, 4 types de conversions sur `/api/convert`, erreurs `400`/`404`/`422`, `/api/notifications/check`).
- **Tests navigateur E2E :** toutes les fonctionnalités vérifiées dans le navigateur (navigation des 6 pages, sidebar sticky et tooltips, recherche/filtres/tris/graphiques Devises & Cryptomonnaies, conversions et validations d'erreurs, création/activation/désactivation/suppression d'alertes et synchronisation du badge, persistance thème + préférences après rechargement, affichage mobile `390x844`), avec `0` erreur console et `HTTP 200` sur l'ensemble des appels `/api/*`.

---

## 7. Points d'attention pour la suite

- **Quotas CoinGecko :** sans clé `COINGECKO_API_KEY`, l'API publique CoinGecko applique une limitation dynamique (~5–30 req/min). Si des erreurs `429` apparaissent en usage intensif, renseigner une clé Demo gratuite dans `backend/.env` ou augmenter `CACHE_TTL_RATES_SECONDS`.
- **Variables d'environnement :** ne jamais commiter `.env` ou `backend/.env` (déjà exclus dans `.gitignore`).
- **Port Vite :** si `5173` est déjà utilisé sur le poste de développement, vérifier le port affiché par Vite dans le terminal et mettre à jour `CORS_ORIGINS` dans `backend/.env` si les requêtes ne passent pas par le proxy Vite `/api`.
