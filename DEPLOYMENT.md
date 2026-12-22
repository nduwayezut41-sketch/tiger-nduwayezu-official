# Gushira TIGER kuri Internet

1. Rondera hosting ishigikira Node.js 20+ na PostgreSQL.
2. Gura domaine, hanyuma uyihuze na hosting.
3. Shiramwo HTTPS certificate.
4. Kora PostgreSQL database n'umukoresha afise permissions nkeya.
5. Koresha `psql "$DATABASE_URL" -f database/schema.sql`.
6. Muri `server/`, kopiya `.env.example` uyite `.env`; shiramwo DATABASE_URL, JWT_SECRET ndende, FRONTEND_ORIGIN na NODE_ENV=production.
7. Koresha `npm install`, hanyuma `npm start`.
8. Gerageza `/api/health`, registration/login, product endpoints n'ibikorwa vy'umutekano.
9. Imbere yo gutangaza: email/SMS verification, MFA ya owner/admin, backups, monitoring, restore tests, security audit, privacy policy na terms of service.

Ntushire `.env` muri public repository. Ntukoreshe secrets z'akarorero kuri production.
