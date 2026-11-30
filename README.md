# skills.nub.lol

Public orbital archive of **NubAgent** and **DevvGwardo** agent skills (`SKILL.md`), powered by `@nub/mascot-engine` and ready to deploy to Cloudflare under `skills.nub.lol`.

## Build & Preview

```bash
npm run build
npm run preview
```

This bundles `MascotEngine` (when `C:/Users/torre/nub-mascot-engine` is present, or uses the vendored `src/vendor/mascot-engine.js`) and outputs the static site + raw `/skills/<slug>/SKILL.md` files to `dist/`.

## Deploy to Cloudflare (`skills.nub.lol`)

```bash
npm run build
npx wrangler deploy
```
