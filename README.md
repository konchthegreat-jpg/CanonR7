# PROJECT REBEL — Canon EOS R7 experience

A four-chapter, scroll-driven study of the Canon EOS R7, built with vanilla
ES modules and Three.js. Apple's design language leads: clear hierarchy,
restrained surfaces, Liquid Glass reserved for floating layers — dressed in
the Rebel palette (signal red `#D83D4D`, antique gold `#D7B77B`, NV green
`#76B900`, graphite `#171B1D`) with vintage gold page framing.

## Chapters

| Page | Chapter | What it does |
| --- | --- | --- |
| `index.html` | Overview | Hero with the claw-cut REBEL mark on a streaked red field; a 41-frame scroll-linked explosion of the R7 (`assets/frames/`); three scroll-driven spec phases — sensor stack, lens cutaway with aperture iris, and a golden-hour tripod vista — chained by a red pulse spine; vintage gold page borders; continue gate into Mechanics. |
| `mechanics.html` | Mechanics | A working bench model. Orbit within limits; slider extends the 18–150 mm lens; flash head raises; the side-hinged LCD swings 0/70/180° with a Canon-style UI; test shutter. |
| `teardown.html` | Teardown | The full camera exploded in 3D with 14 tracking callout labels — sensor + IBIS, focal-plane shutter, DIGIC X board, RF mount, EVF, vari-angle LCD, battery, dual SD, chassis. Scroll or slider drives separation. |
| `expedition.html` | Expedition | First person on a rocky summit at golden hour. Look around (drag / arrow keys), press **E** to peek into the viewfinder, **Space** to release the shutter. The frame flashes onto the articulating screen (5 s) and the EVF (3 s), then deletes itself. |

## Running

Static site — serve the root and open `index.html`:

```bash
python3 -m http.server 8000
# http://localhost:8000
```

## Stack

- Three.js 0.170 via CDN import map (no build step)
- Fonts: Storia (display/navigation), Space Grotesk (body), IBM Plex Mono (data)
- Original parametric R7 model built from primitives (`js/scenes/kit.js`), shared
  by chapters 2–4

## Accessibility & motion

- `prefers-reduced-motion` disables smooth scrubbing, idle float, scroll-reactive type and the pulse spine
- Visible focus rings on gold; skip links; labelled controls; `aria-current` navigation
- Text minimums and contrast follow Apple's numbers on the graphite surfaces

Not affiliated with Canon Inc. Frames, renders and copy are original work.
