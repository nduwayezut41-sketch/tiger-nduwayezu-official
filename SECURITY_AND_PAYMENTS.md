# Umutekano, ibanga n'ama paiement

## Umutekano
- HTTPS gusa.
- Password hashing na bcrypt.
- JWT ifise igihe gito; production ikeneye refresh-token rotation.
- Rate limiting, input validation, request size limits.
- Database permissions nkeya, encrypted backups, secret manager.
- MFA kuri owner na delegated admins.
- Audit logs ku guhindura roles no ku bikorwa bikomeye.

## Ibiganiro
Private conversations zishobora gusomwa n'abazigize gusa muri API. Nta admin read-all endpoint iri muri code. Moderation ikwiye gukoresha user reports, access limited kandi ibimenyeshwa abakoresha. Ntituvuge ko ibiganiro bifise end-to-end encryption tutarashiraho E2EE nyayo yasuzumwe.

## Paiement
Lumicash, EcoCash, Visa/Mastercard, bank transfer n'izindi Mobile Money bizosaba merchant onboarding, API docs, test credentials na production credentials. Payment confirmation igomba kuva kuri server webhook yemejwe n'umutanga service. Ntukizere screenshot canke client-side success. Ntubike card PAN/CVV; koresha PCI-compliant processor.

## Ingingo nyen'urubuga ategerezwa guhitamwo
- Commission percentage.
- Igiciro c'abonnement y'ukwezi.
- Amafaranga akoreshwa (BIF, USD n'ayandi).
- Refund/dispute policy.
- Ibisabwa ku bamenyekanisha ibidandazwa n'ibicuruzwa bibujijwe.
