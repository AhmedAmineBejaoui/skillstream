<!-- portfolio-language-guide -->
# skillstream

**English** · [Deutsch](#deutsch) · [Français](#français)

Explore the skillstream source code and existing documentation. · TypeScript

<details>
<summary>Deutsch</summary>

## Deutsch

Quellcode und vorhandene Dokumentation von skillstream entdecken. · TypeScript

</details>

<details>
<summary>Français</summary>

## Français

Découvrir le code source et la documentation existante de skillstream. · TypeScript

</details>

---

# SkillStream — TypeScript Backend

An Express-based backend project organized around API development, database access and supporting integrations.

## Technology stack

- **Language/runtime:** TypeScript, Node.js
- **API:** Express
- **Database:** MySQL via `mysql2`
- **Validation and security libraries:** Zod, Helmet, rate limiting, bcrypt, JSON Web Tokens
- **Integrations present in dependencies:** Stripe, Nodemailer
- **API documentation tooling:** Swagger JSDoc and Swagger UI
- **Build tooling:** esbuild, TypeScript

## Getting started

**Requirements:** Node.js, npm and a configured MySQL instance.

```bash
git clone https://github.com/AhmedAmineBejaoui/skillstream.git
cd skillstream
npm install
```

Create a local `.env` with the required application and database settings. **Do not reuse any credentials found in version-controlled files; rotate any previously exposed secrets.**

```bash
npm run dev
```

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development backend via nodemon |
| `npm run build` | Bundle backend into `dist/` with esbuild |
| `npm start` | Run compiled backend with production environment |
| `npm run check` | Run TypeScript type checking |
| `npm run schema:verify` | Verify database schema |
| `npm run schema:check` | Run schema checks |
| `npm run docs:serve` | Start API docs server |

## Project structure

- `server/` — Express backend
- `shared/` — shared definitions
- `uploads/`, `videos/` — repository directories for media-related assets

## Review notes

The presence of a dependency does **not** guarantee a fully configured, deployed integration. Test authentication, payments and data handling before any public deployment.

**Author:** [Ahmed Amin Bejaoui](https://github.com/AhmedAmineBejaoui)

## Security boundaries
- Public registration creates student accounts only. An existing authorized administrative process must provision privileged accounts; review any previously created privileged users before using these controls.
- Creating blog posts and sending newsletter campaigns require an authenticated administrator. Payment confirmation is scoped to the authenticated order owner, returning not found for another user's order.
- API logs contain method, static route template, response status and duration, without raw URLs, tokens, bodies, or error objects. Unexpected 5xx failures return a generic message. If investigating historical logs, restrict access and follow your organization's incident procedures.
- Focused regression tests: `node --test tests/security.test.mjs` (Node 24). Real MySQL, Stripe, mail and deployment compatibility must still be verified separately in a test environment.
