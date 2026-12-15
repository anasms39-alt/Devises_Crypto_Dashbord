# Crypto&FX

Application web simple, claire et fonctionnelle permettant de consulter, suivre, comparer et convertir des devises traditionnelles et des cryptomonnaies.

---

## Structure du projet

```text
tech_web/
├── .gitattributes
├── .gitignore
├── README.md                 # Documentation et instructions de lancement
├── handoff.md                # Document de passation technique
├── backend/                  # API REST FastAPI + service du frontend statique
│   ├── .env.example
│   ├── requirements.txt
│   ├── main.py               # Point d'entrée FastAPI, CORS et fichiers statiques
│   ├── config.py             # Configuration et chargement .env
│   ├── cache.py              # Cache mémoire simple avec TTL
│   ├── market_data.py        # Client Frankfurter API v2 & CoinGecko API v3
│   ├── converter.py          # Logique de conversion devises / cryptos
│   ├── notifications.py      # Évaluation des alertes par rapport aux cours réels
│   └── routes.py             # Endpoints REST (/api/*)
└── frontend/                 # Interface pure HTML, CSS & JavaScript (sans React ni Vite)
    ├── index.html
    ├── css/
    │   └── styles.css        # Mise en page responsive, thèmes sombre et clair
    └── js/
        ├── app.js            # Navigation, thèmes, cycle des alertes
        ├── api.js            # Appels HTTP fetch() vers FastAPI
        ├── chart.js          # Graphiques interactifs SVG en JS pur
        ├── format.js         # Formatage des montants, pourcentages et dates
        ├── icons.js          # Icônes SVG Lucide intégrées
        ├── storage.js        # Persistance localStorage (préférences & alertes)
        ├── ui.js             # Composants d'état (chargement, erreur, vide, source)
        └── pages/
            ├── dashboard.js
            ├── currencies.js
            ├── crypto.js
            ├── converter.js
            ├── notifications.js
            └── settings.js
```

---

## Sources de données financières

- **Devises traditionnelles :** [Frankfurter API v2](https://api.frankfurter.dev/v2) (données de la BCE et banques centrales, sans clé API requise).
- **Cryptomonnaies :** [CoinGecko API v3](https://api.coingecko.com/api/v3) (cours, variation 24h, capitalisation, volume et historique). Une clé CoinGecko Demo optionnelle peut être renseignée dans `backend/.env`.

> **Devise MAD :** CoinGecko ne cote pas nativement les cryptomonnaies en dirham marocain. Lorsque MAD est sélectionné (Dashboard, Cryptomonnaies ou Paramètres), le backend récupère les cours en USD puis les convertit avec le taux USD → MAD fourni par Frankfurter. Un badge « Prix convertis depuis USD » indique le taux appliqué.

---

## Performances et cache

- **Préchargement au démarrage :** le backend préchauffe en arrière-plan les taux USD/MAD, le top 50 crypto (USD et MAD) et l'historique Bitcoin, afin que le premier affichage du Dashboard soit immédiat.
- **Requêtes parallèles :** `/api/market/summary` interroge Frankfurter et CoinGecko simultanément au lieu de les enchaîner.
- **Cache mémoire :** cours crypto 60 s, taux de change 300 s, historiques 300 s, catalogue des devises 1 h.
- **Mutualisation des appels CoinGecko :** les cours et historiques sont mis en cache dans la devise native (USD) puis convertis à la volée vers MAD/EUR, et les requêtes simultanées identiques sont fusionnées (single-flight). Un démarrage ne déclenche plus que 2 à 3 appels CoinGecko au lieu de 6, ce qui réduit fortement les erreurs `429`.
- **Stale-while-revalidate :** une fois le cache expiré, les dernières données connues sont renvoyées immédiatement (`is_stale: true`) et actualisées en arrière-plan : le Dashboard ne reste plus bloqué pendant un appel à CoinGecko.
- **Cache navigateur :** le Dashboard conserve le dernier résumé réussi dans `sessionStorage` et l'affiche instantanément lors d'un rechargement, puis le met à jour.

---

## Installation et lancement en local

### Prérequis

- Python 3.10+ *(aucun Node.js ou outil de build frontend requis)*

### Lancement

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python main.py
```

Le serveur FastAPI démarre sur `http://127.0.0.1:8001` (port configurable dans `backend/.env` via `BACKEND_PORT`) :
- **Application web :** `http://127.0.0.1:8001/`
- **Documentation API (Swagger) :** `http://127.0.0.1:8001/docs`

> ⚠️ **N'ouvrez pas `frontend/index.html` directement** (double-clic, URL `file://`) : les navigateurs bloquent les requêtes `file://` vers le backend local. Si le fichier est ouvert ainsi, l'application affiche un message expliquant comment démarrer le serveur et utiliser `http://127.0.0.1:8001/`.

*(Optionnel : vous pouvez aussi servir `frontend/` avec n'importe quel serveur HTTP statique, ex. `python -m http.server 5500 --directory frontend` ; `js/api.js` pointe automatiquement vers `http://127.0.0.1:8001/api`.)*

---

## Fonctionnalités

1. **Dashboard** : vue globale des devises et cryptomonnaies, indicateurs clés, graphiques interactifs SVG et date de mise à jour.
2. **Devises** : taux de change internationaux, recherche, filtres, tri et graphique d'évolution historique.
3. **Cryptomonnaies** : top 50 cryptos, prix, variation 24h, capitalisation, volume, recherche, tri et graphique d'évolution.
4. **Convertisseur** : conversion devise ↔ devise, crypto ↔ devise et crypto ↔ crypto à partir des taux réels, avec inversion rapide.
5. **Notifications** : alertes de prix locales stockées dans `localStorage` (surveillées uniquement lorsque l'application est ouverte dans le navigateur).
6. **Paramètres** : thème sombre/clair, devise de référence (USD, EUR, GBP, CHF, JPY, MAD), décimales et fréquence de vérification des alertes locales.
