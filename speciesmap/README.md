# SpeciesMap 2.0 — map-first biodiversity explorer

SpeciesMap opens directly into a full-screen Leaflet map, initially centered on Kerala, India. Pan and zoom anywhere to explore reviewer-approved community sightings stored in the SpeciesMap backend.

## Features

- **Observation details drawer:** click any marker to inspect community review status, species name, date, approximate coordinates, report ID and available photo.
- **Species profile pages:** each marker links to `species.html`, which displays a community-based species summary from the SpeciesMap backend.
- **Source toggles:** reviewed community sightings are the only observation source displayed.
- **Reviewed community reports:** visitors submit a species, description, date, life group, coordinates and optional photo URL. Every report starts as `pending`; only approved reports appear on the public map.
- **Reviewer page:** `/admin.html` lists submissions and allows approval or rejection using a server-side token.
- **Privacy-minded map display:** community coordinates are rounded to three decimal places in the public API response. Exact submitted coordinates remain available only to reviewers.
- Existing map filters for broad life group and observation period, search, location centering and Kerala-first map view.


## Important review and safety notes

- This is an occurrence explorer, not live animal tracking or a complete species distribution map.
- Community submissions are not scientifically verified merely because a moderator approves them. Approval means a human reviewer has checked the submission against the project's review criteria.
- Reviewers should reject unclear reports and avoid publishing precise locations of threatened, rare or sensitive species. The current backend rounds all community coordinates to three decimal places, but a production system should add species-specific location masking, abuse prevention, image moderation, audit logs, and stronger reviewer authentication.
- The demo reviewer authentication uses a shared `ADMIN_TOKEN`. It is suitable for local testing, not a public multi-reviewer deployment. Use proper accounts/roles, HTTPS, rate limiting, backups and a managed database before launch.
- Species profiles summarize approved community reports only. Scientific taxonomy is not independently verified in this version.

## Main files

- `index.html` — map-first interface, community observation drawer and submission form
- `css/style.css` — map and responsive interface styling
- `js/app.js` — map, community data loading, filters, drawer and submission client
- `species.html`, `js/species.js` — species profile page
- `admin.html`, `js/admin.js` — reviewer interface
- `server.js` — dependency-free Node.js API, SQLite storage, validation, approved-only public endpoints and moderation endpoints
- `data/speciesmap.sqlite` — created on first server run


## Before publishing

Deploy the Node backend and frontend behind HTTPS, configure a strong secret through the hosting provider's environment settings, add authentication and role-based reviewer accounts, configure backups and abuse controls, and review each data provider's API and attribution policies. A small free hosting tier may be sufficient for a demo, but always check its current limits and sleep/storage policies.
