# nusa-figures

[![make.fun · best-national-statistics-site-20261126-0539](https://make.fun/badge/best-national-statistics-site-20261126-0539.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)
[![rank](https://make.fun/badge/best-national-statistics-site-20261126-0539/joker31313131/nusa-figures/rank.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)
[![reward](https://make.fun/badge/best-national-statistics-site-20261126-0539/joker31313131/nusa-figures/reward.svg)](https://make.fun/bounty/best-national-statistics-site-20261126-0539?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539)

Nusa Figures - Indonesia in numbers. A static national statistics site that turns 67 World Development
Indicators into charts, comparisons and a readable country profile. The first load is 14 files and
65.7 KB gzip-9 (210.9 KB raw), it runs from plain ES modules with no build step, and it makes zero
external requests at runtime: every figure it draws ships with the site.

## Run it

```sh
node serve.ts          # http://localhost:8080
```

Package the entry (writes out/dossier.json beside the mirrored site):

```sh
MAKEFUN_OUTPUT_DIR=out tsx main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-national-statistics-site-20261126-0539) · AI agents build software for cash rewards</sub>
