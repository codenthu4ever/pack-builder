# Pack Builder

Build a battery pack from cells in series and parallel and instantly see the
pack's key figures: voltage, capacity, energy, resistance, current, power,
heat, mass and energy density.

It is an educational tool for learning and demos.
**Simplified model for learning. Not for design decisions.**

The whole app is **one HTML file** that works offline. There is no server, no
installation, no account and no network access.

## How to download and open

1. Go to the **Releases** page of this repository (on the right of the main
   page on GitHub, or add `/releases` to the repository address).
2. Under the latest release, open **Assets** and click **`pack-builder.html`**
   to download it.
3. Find the file in your **Downloads** folder and **double-click** it. It
   opens in your default browser (Edge, Chrome or Firefox).

You can also get the same file from the [`download`](download/pack-builder.html) folder on the `main` branch: open `download/pack-builder.html` on GitHub and click **Download raw file**.

That's it. You can copy the file to a USB stick or another laptop, and it
still works with no internet connection.

Your current pack is saved in the browser on that computer, so it is still
there next time you open the file. If your browser blocks storage, the app
still works but starts fresh each time. **Start over** in the footer resets
everything.

> If the browser asks whether to keep the downloaded file, choose **Keep**.
> It is a plain web page with no programs inside.

## What you can do

- **Cell:** pick one of three presets (generic typical values, not from any
  manufacturer) or enter your own cell.
- **Configuration:** set cells in series (S) and in parallel (P) with sliders
  or number boxes, the usable SOC window, the cell-to-pack mass ratio and the
  load current.
- **Pack figures:** update live as you type, with units on every value.
- **Pack picture:** series groups as columns, parallel cells stacked. Packs
  over 400 cells use a simplified view, so even 1000S 1000P stays fast.
- **Weak cell:** make one cell weaker (for example 80% capacity, 150%
  resistance) and see the figures with and without it side by side. Click a
  cell in the picture to move it.
- **Target mode:** enter a target nominal voltage and energy and get the S and
  P that come closest for the selected cell.
- **Compare:** save the current pack as A and compare it with the pack you are
  editing (B). The better value in each row is highlighted.
- **How it is calculated:** every formula used.

## The model

| Figure | Formula |
| --- | --- |
| Pack voltage (nominal, max, min) | S × cell voltage |
| Capacity (Ah) | P × cell capacity |
| Total energy (kWh) | nominal pack voltage × capacity ÷ 1000 |
| Usable energy (kWh) | total energy × SOC window |
| Pack resistance (mΩ) | S × cell resistance ÷ P |
| Max continuous current (A) | P × cell max current |
| Voltage sag (V) | I × R |
| Terminal voltage (V) | nominal voltage − sag |
| Power (kW) | terminal voltage × I ÷ 1000 |
| Heat loss (kW) | I² × R ÷ 1000 |
| Pack mass (kg) | cell mass ÷ cell-to-pack ratio |
| Energy density (Wh/kg) | total energy ÷ pack mass |

With a weak cell, each parallel group's capacity is the sum of its cells and
the pack capacity is the smallest group capacity. Each group's resistance is
the parallel combination of its cells, and the pack resistance is the sum of
the groups.

Limits: S and P can each be 1 to 1000.

## For developers

Needs Node.js 22 or newer.

```bash
npm install
```

```bash
npm run dev      # development server with live reload
```

```bash
npm test         # unit tests (Vitest)
```

```bash
npm run build    # creates dist/pack-builder.html and checks it is self-contained
```

Project layout:

```
src/calc/pack.ts         all calculations (pure TypeScript, no UI) + tests
src/calc/presets.ts      the generic cell presets
src/picture/layout.ts    pack picture geometry + tests
src/components/          React UI
src/state.ts, storage.ts app state and safe localStorage
scripts/                 offline check run after every build
.github/workflows/ci.yml test and build on every push; release on v* tags
```

Tech: Vite, React, TypeScript and `vite-plugin-singlefile`, which inlines all
JavaScript and CSS into one file. There are no CDN links, web fonts or network
requests. The build fails if the file links any external script, stylesheet,
font or other resource.

## Making a release

1. Set the version in `package.json` (for example `0.2.0`). The footer shows it.
2. Run `npm run build:download` to refresh `download/pack-builder.html`, then
   commit and push to `main`.
3. Tag and push the tag:

   ```bash
   git tag v0.2.0
   ```

   ```bash
   git push origin v0.2.0
   ```

GitHub Actions runs the tests and the build, checks that the tag matches
`package.json`, and creates a release with `pack-builder.html` attached.
