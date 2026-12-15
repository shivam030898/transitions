# transitions

Rebuilt by Shivam. Fifteen anime web effects, one page each, in plain HTML / CSS / JS (no build step):

1. Glass Shatter — `shatter/`
2. Action Spiral — `spiral.html`
3. Dynamic Hand — `hand.html`
4. Infinite Gallery — `gallery.html`
5. Zero Gravity — `gravity.html`
6. 3D Environment — `environment.html`
7. Dust Hologram — `hologram.html`
8. Portfolio Zoom — `zoom.html`
9. Sliced Letters — `sliced.html`
10. Curtain Lift — `curtain.html`
11. Gradient Sweep — `sweep.html`
12. Spinning Cube — `cube.html`
13. Blurred Clip — `blur.html`
14. Hero Drop — `drop.html`
15. Transition Lab (all of 8–14 plus shatter, with a picker) — `transitions.html`

Effects 8–15 share one engine: `lib/transitions.js` + `lib/transitions.css`. Each page is a thin wrapper;
`window.TX = { only: 'zoom' }` pins a page to one transition. Art for them lives in `images/anime/`.

Open `index.html` for the block menu, or run `python3 -m http.server` in this folder.

Artwork © its original artists.
