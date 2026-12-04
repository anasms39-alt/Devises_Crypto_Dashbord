# Crypto&FX

Application web simple, claire et fonctionnelle permettant de consulter, suivre, comparer et convertir des devises traditionnelles et des cryptomonnaies.

---

## Structure du projet

```text
tech_web/
├── .env.example              # Exemple de configuration environnement
├── README.md                 # Documentation et instructions de lancement
├── backend/                  # API REST FastAPI (un seul service modulaire)
│   ├── .env.example
│   ├── requirements.txt
│   ├── main.py               # Point d'entrée FastAPI et CORS
│   ├── config.py             # Configuration et chargement .env
│   ├── cache.py              # Cache mémoire simple avec TTL
│   ├── market_data.py        # Client Frankfurter API v2 & CoinGecko API v3
│   ├── converter.py          # Logique de conversion devises / cryptos
│   ├── notifications.py      # Évaluation des alertes par rapport aux cours réels
│   └── routes.py             # Endpoints REST (/api/*)
└── frontend/                 # Interface React + Vite + Tailwind CSS (JS uniquement)
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css         # Thèmes sombre et clair
        ├── api/client.js     # Appels HTTP Axios vers FastAPI
        ├── context/ThemeContext.jsx
        ├── utils/format.js
        ├── utils/storage.js  # Persistance localStorage (préférences & alertes)
        ├── components/
        │   ├── Sidebar.jsx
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

## Sources de données financières

- **Devises traditionnelles :** [Frankfurter API v2](https://api.frankfurter.dev/v2) (données de la BCE et banques centrales, sans clé API requise).
- **Cryptomonnaies :** [CoinGecko API v3](https://api.coingecko.com/api/v3) (cours, variation 24h, capitalisation, volume et historique). Une clé CoinGecko Demo optionnelle peut être renseignée dans `backend/.env`.

---

## Installation et lancement en local

### Prérequis

- Python 3.10+
- Node.js 18+ et npm

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python main.py
```

Le serveur API démarre sur `http://127.0.0.1:8000` (documentation Swagger : `http://127.0.0.1:8000/docs`).

### 2. Frontend (React + Vite)

Dans un second terminal :

```powershell
cd frontend
npm install
npm run dev
```

L'application web est accessible sur `http://localhost:5173`.

---

## Fonctionnalités

1. **Dashboard** : vue globale des devises et cryptomonnaies, indicateurs clés, graphiques interactifs et date de mise à jour.
2. **Devises** : taux de change internationaux, recherche, filtres, tri et graphique d'évolution historique.
3. **Cryptomonnaies** : top 50 cryptos, prix, variation 24h, capitalisation, volume, recherche, tri et graphique d'évolution.
4. **Convertisseur** : conversion devise ↔ devise, crypto ↔ devise et crypto ↔ crypto à partir des taux réels, avec inversion rapide.
5. **Notifications** : alertes de prix locales stockées dans `localStorage` (surveillées uniquement lorsque l'application est ouverte dans le navigateur).
6. **Paramètres** : thème sombre/clair, devise de référence, décimales et fréquence de vérification des alertes locales.
