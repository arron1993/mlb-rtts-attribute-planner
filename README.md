# MLB RTTS attribute planner

Works out which upgrade to buy next for hitters, pitchers and two-way players in
MLB The Show 26's Road to the Show. Enter your ratings, token prices and season stats, and it
ranks upgrades by value per token.

## Run it

```sh
npm start
```

Then open <http://localhost:8000>. It needs Python 3 for the local server and has
no packages to install. Opening `index.html` by double-clicking won't work,
because browsers block JavaScript modules from local files.

## Test it

```sh
npm test
```

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page |
| `css/styles.css` | All styling |
| `js/data.js` | Ratings, pitches, weights and problem buttons |
| `js/planner.js` | Ranking logic, with no page code |
| `js/storage.js` | Saving in the browser, and checking backup files |
| `js/main.js` | Draws the page and handles input |
| `tests/` | Tests for the ranking logic |

Choosing a pitching role, a position or both decides which ratings appear, using
each rating's `use` in `js/data.js`. Players can also leave out any rating.

To change how much a rating matters, edit its `weight` in `js/data.js`. The
weights are judgment calls, not game data.

Your numbers are saved in the browser you use (`localStorage`), so they don't
sync between devices. Use the backup buttons on the page to move them.

## Put it online

It's a static site with no build step, so any static host works, including GitHub
Pages.

This is a fan-made tool, not affiliated with MLB or the makers of the game.
