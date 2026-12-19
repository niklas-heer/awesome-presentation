# awesome-presentation

[Browse the talks](https://talks.nheer.io/#demo). Step through 117 slides on Git, C++ operators, Linux servers and transactions, or read the [2016](https://talks.nheer.io/#dvocc16) and [2017](https://talks.nheer.io/#dvoc17) Caddy session notes.

![The talks player showing the first slide of the Git deck](docs/screenshot.png)

See the [website guide](website/README.md) for the player, old slide links and deployment.

## Usage

Pick a deck on the right, then use Left and Right, the slider or a swipe to change slides. F toggles fullscreen. The chain button copies a link to the current slide, such as [slide 4 of the Git deck](https://talks.nheer.io/#git/4).

## Run locally

You need Node.js 24 or later. The build writes the site to `website/dist`, and any static file server can show it:

```sh
node website/build.mjs
node --test website/unit.test.mjs
python3 -m http.server --directory website/dist 8000
```

Then open <http://localhost:8000/#demo>. The [website guide](website/README.md#build-and-test) covers the browser tests and Cloudflare routing.

## Why this project
It is always better to share things and this is a way to share my talks with the world and hopefully someone can get use out of it. Enjoy! :)

## Original presentation stack

* UI Framework: https://getmdl.io/
* Jquery: http://jquery.com/
* Icons: http://fontawesome.io/
* Presentations: http://lab.hakim.se/reveal-js/#/
* JS preprocessor language: http://coffeescript.org/
* CSS preprocessor language: http://stylus-lang.com/

## Licences
All presentation are released under [Creative Commons Attribution-ShareAlike 4.0 International License](http://creativecommons.org/licenses/by-sa/4.0/).
<br>
The source code of this project is released under the [GNU GPLv3](http://www.gnu.org/licenses/gpl-3.0.txt).
<br>
The work of third parties remain under their original licences.
