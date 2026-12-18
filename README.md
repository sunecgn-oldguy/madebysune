# madebysune.com

Kildekoden til [madebysune.com](https://madebysune.com) – web development & digitale projekter.

## Struktur

```
site/                 ← alt herinde bliver til hjemmesiden
  index.html          → madebysune.com/
  om/index.html       → madebysune.com/om   (eksempel på underside)
wrangler.jsonc        ← Cloudflare-opsætning (Worker "madebysune")
```

## Udgivelse

Hostet på Cloudflare Workers (static assets). Hver `git push` til `main` udgives automatisk via Cloudflare Workers Builds.

© Sune Grønnebæk. Alle rettigheder forbeholdes.
