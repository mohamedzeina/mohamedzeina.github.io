# mohamedzeina.github.io

My portfolio, at **[mohamedzeina.github.io](https://mohamedzeina.github.io)**. The site is built to look like a terminal you boot up and then drive. It's hand-written HTML, CSS and JavaScript, with no framework and no build step, and it's served by GitHub Pages.

## What's in it

- **Boot loader.** A short, skippable intro opens automatically once per tab session. Run `reboot` for the full hold-to-boot sequence. Reduced-motion users skip both.
- **Ground control.** Five simulated drones fly over a fictional strait in 3D. Drag to orbit, or select a drone to follow it. Select one for altitude, speed and heading. Choose Manual control to fly the selected drone from a chase camera with WASD, turn with left/right and climb or descend with up/down. Hold the on-screen buttons on touchscreens. Fly through the nine rings for a timed lap; your best time stays in your browser. Release to hover and use Escape or Return to auto to rejoin the route. The pause button freezes the simulation, and reduced motion starts it paused. The 3D view loads after the page is up, or on phones after the first tap or scroll; without WebGL, on slow devices, or with Save-Data on, a 2D map with the same controls takes its place. All flight data stays local.
- **Sections as panels.** About, work, education, projects and contact are tabs inside one page, and the address bar follows them (`/#projects`). Switching between them animates with the View Transitions API.
- **Project links.** Share a project directly with a URL like `/#projects/castle-rysen`. The project list, mobile picker, skills links and terminal use the same slugs.
- **Terminal.** <kbd>⌘K</kbd>, <kbd>Ctrl K</kbd> or <kbd>/</kbd> opens a small shell with suggestions as you type, <kbd>Tab</kbd> completion and command history. It has `help`, `ls`, `cd`, `open`, `cat resume`, `email` and more.
- **Keyboard shortcuts.** <kbd>1</kbd>–<kbd>5</kbd> jump to a section, <kbd>←</kbd> <kbd>→</kbd> page between sections, <kbd>↑</kbd> <kbd>↓</kbd> move through lists, and <kbd>?</kbd> shows the full list.
- **Castle Rysen.** Run `open castle-rysen` in the terminal. Use Expand to zoom and scroll the map. Explore 22 devices, selected IOS configuration lines and the subnet plan for the Coffee Shop and Fallout Shelter. Diagnostics replays Packet Tracer pings and models HSRP failover locally. I built the network from scratch over three months in NetworkChuck Academy’s Fall Into CCNA course.
- **Product tours.** Hearsay and Noblecart use media from their project documentation. Dispatches uses the app’s React views rendered with fictional posts and profiles. Select a view, expand it, then click the image to zoom.
- **Live data.** All of it is fetched in the visitor's browser and cached for 15 minutes:
  - the repo I pushed to most recently (GitHub API);
  - weekly npm downloads of my packages;
  - GitHub contributions in the last year.
- **Analytics.** [GoatCounter](https://www.goatcounter.com) counts each section as a page view, plus a few events: terminal command names (never what was typed), secrets found, outbound links, resume and email clicks. It sets no cookies and collects no personal data, so there's no consent banner.
- **Contact brief.** Visitors can copy the address or draft an email with a topic and an optional message.
- **404 page.** It works as a shell too: `cd projects` takes you back into the site.
- **UI sounds.** Generated with Web Audio and off by default. The full boot loader hums while you hold Space and whooshes open, and the terminal clicks as you type. The speaker button in the status bar, or `sound on` in the terminal, enables them. Browsers stay silent until the visitor's first key press or tap.
- There are also a few things left for you to find.

## Layout

```
index.html        the whole site: panels, dialogs, an inline SVG icon sprite
404.html          stand-alone terminal 404 (GitHub Pages serves it for any missing path)
css/style.css     all styles
js/sound.js       UI sounds
js/boot.js        boot loader; window.mzBoot resolves when the site is up
js/main.js        panels, shortcuts, status bar, contact brief
js/cmd.js         the terminal
js/flight.js      ground control simulation, controls and the 2D map
js/flight3d.js    its 3D view: terrain, drones and camera, all modelled in code
js/vendor/        Three.js, trimmed to the parts flight3d.js uses
js/live.js        GitHub and npm data
fonts/            JetBrains Mono and Space Grotesk, served from the site, latin and latin-ext subsets
js/tours.js       product galleries and expanded viewer
img/previews/     project screenshots, recordings and posters
scripts/vendor-three.sh  rebuilds js/vendor/ (only to upgrade Three.js or import more of it)
scripts/stamp.sh  adds a file hash to each CSS/JS link
tests/            browser tests (npm test)
resume.tex / .pdf the resume, and its LaTeX source
```

## Running it locally

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

Opening `index.html` straight from disk mostly works. Browsers block fonts loaded over `file://`, though, so use a local server.

## Tests

```sh
npm install   # once: puppeteer-core, which drives your installed Chrome
npm test      # everything, about two minutes
npm test -- terminal   # only files whose name matches
```

The tests drive Chrome against a local server that handles missing pages the way GitHub Pages does. The GitHub and npm APIs answer with fixed sample data, so a run is offline-safe and never hits rate limits. They cover the boot loader, shortcuts, the terminal's autocomplete, live data, sound, fonts, the 404 page, phone layouts and the status bar at 14 widths. They also check that the `?v=` hashes are current. If Chrome isn't in the usual place, set `CHROME_PATH`.

## Deploying

Push to `main`, and GitHub Pages publishes the site within a minute or so.

Pages tells browsers they can keep files for 10 minutes. Before you commit a change to the CSS or JS, run:

```sh
sh scripts/stamp.sh
```

This stamps each `<link>` and `<script>` in `index.html` with a hash of its file (`style.css?v=1a2b3c4d`), so visitors get the new version on their next reload. The hash only changes when the file does.

## Notes

- **Accessibility.** Everything works from the keyboard, panels move focus where it should go, and `prefers-reduced-motion` turns off the animations. Lighthouse gives the site 100 for accessibility, best practices and SEO, and 93 / 100 for performance on mobile / desktop.
- **Third-party requests.** The only ones are GoatCounter and the live-data calls to GitHub, npm and [github-contributions-api](https://github.com/grubersjoe/github-contributions-api). If any of them fails, the page keeps its fallback text.
