# Talks archive

[Open the player](https://talks.nheer.io/#demo) and use Left and Right, the slider or a swipe to change slides. Home and End go to the first and last slides. F toggles fullscreen. The chain button copies a link to the current slide.

## Content and old links

The build reads the four German Reveal.js decks under [public/talks](../public/talks/). It keeps the 117 slides in order, gives each deck a new cover and shows all fragments together. It uses the repository’s Git transfer diagram in place of the old remote image. Slide credits still link to their sources. The player runs without third-party scripts or fonts.

| Deck | Slides | Direct link |
| --- | ---: | --- |
| Introduction to Git | 42 | [Git](https://talks.nheer.io/#git/1) |
| C++ operators | 18 | [C++](https://talks.nheer.io/#cpp/1) |
| Linux servers | 27 | [Linux](https://talks.nheer.io/#linux/1) |
| Transaction patterns | 30 | [Transactions](https://talks.nheer.io/#transactions/1) |

Read the Caddy summaries for [DevOps Camp Compact 2016](https://talks.nheer.io/#dvocc16) and [DevOps Camp 2017](https://talks.nheer.io/#dvoc17). Treat old examples and links as historical material.

Cloudflare serves each original deck URL with or without `.html`. For example, [this Git bookmark](https://talks.nheer.io/talks/2016_03_03-git.html#/2/1) opens slide four. Reveal counted horizontal and vertical positions from zero. The new [slide links](https://talks.nheer.io/#git/4) count from one. The build preserves old asset paths and generates the internal rewrites in `dist/_redirects`. Keep `html_handling` set to `none` so both spellings return 200.

## Build and test

Run these commands from the repository root with Node.js 24 or later. Only the browser checks need test packages.

```sh
node website/build.mjs
node --test website/unit.test.mjs
npm install --prefix website --no-save --package-lock=false playwright@1.63.0 axe-core@4.10.3
website/node_modules/.bin/playwright install chromium webkit
node website/browser.test.cjs
COUNTER_SERVICE=sample-counters node website/deploy.mjs --dry-run
```

The build writes `website/dist`. To test Cloudflare routing locally, start Wrangler and run the live checks in another terminal.

```sh
npx wrangler@4.173.1 dev -c website/wrangler.jsonc --infer-origin-from-routes=false --port 48136
TALKS_ORIGIN=http://127.0.0.1:48136 node website/browser.test.cjs --live
```

## Deployment and rollback

Deploy the private counter Worker first. Set `COUNTER_SERVICE` to its name in the environment. The deployment script creates the ignored service binding to `TalksMetrics` and publishes the `talks` Worker.

```sh
node website/deploy.mjs
node website/browser.test.cjs --live
```

For the initial switch, check the route `talks.nheer.io/*`, then enable the Cloudflare proxy on the existing CNAME. Preserve its Netlify target. Leave both DevOps Camp domains alone. The live checks block counter requests and test eight legacy URLs with slide fragments.

To roll back, restore the previous working Worker version. To return to Netlify, verify its page, deck URLs and certificate for `talks.nheer.io` first. Then switch only that CNAME back to DNS only. Keep the Worker available while old DNS answers expire.

## Counts and credits

The browser sends an empty POST for each action at most once per load. The actions are `view`, `open` (deck selection), `slide`, `session`, `fullscreen`, `source` and `github`. The private receiver gets only the action. The browser sends no slide numbers, text, cookies or referrers. Do Not Track, Global Privacy Control and browser automation skip counting.

Niklas Heer’s slides and their adaptations use [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The site code uses [GPLv3](../LICENSE). Bricolage Grotesque uses the [SIL Open Font License](public/bricolage-grotesque-LICENSE.txt). Third-party work keeps its original licences.
