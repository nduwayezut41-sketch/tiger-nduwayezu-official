# TIGER NDUWAYEZU OFFICIAL
Iyi ni codebase y'intango (MVP foundation) ya marketplace, accounts, chat, admin na payments.

**Ntiri live production website.** Kugira ikore kuri Internet hakenewe hosting, domaine, PostgreSQL, HTTPS, email/SMS service, security review n'amasezerano/API credentials z'abatanga uburyo bwo kuriha.

## Dosiye
- `public/index.html`, `styles.css`, `app.js`: frontend.
- `server/server.js`, `package.json`, `.env.example`: backend/API.
- `database/schema.sql`: PostgreSQL schema.
- `docs/IGITABU_CYUMUKORESHA.md`: insiguro y'ibice.
- `docs/DEPLOYMENT.md`: uko deploy ikorwa.
- `docs/SECURITY_AND_PAYMENTS.md`: umutekano n'uburyo bwo kuriha.

## Kugerageza frontend
Fungura `public/index.html` muri Chrome. Iyi ni demo; nta konti, ubutumwa canke amahera bibikwa.

## Backend
Koresha Node.js 20+ na PostgreSQL. Kopi `server/.env.example` uyite `.env`, shiramwo secrets zawe, kora database, ukoreshe `database/schema.sql`, hanyuma muri `server/` ukoreshe `npm install` na `npm start`.

## Ibitari vyarangira
Payment APIs, email/phone verification, password reset, image upload, product moderation UI, refunds, tests, monitoring, legal policies n'umutekano review.
