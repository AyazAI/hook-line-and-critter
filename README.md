# Hook, Line and Critter

**Draw a creature. Get the crochet pattern to make it as a stuffed toy.**

![A drawn monster is crocheted stitch by stitch, sewn together and dances. Doodles by strangers become toys too. Then the printed pattern appears.](demo.gif)

## Try it

Open the [live page](https://ayazai.github.io/hook-line-and-critter/), or download `index.html` and open it. It is one file. It needs no server, no account and no internet, and your drawing never leaves your device.

- **Draw** a creature with closed outlines, or **use a photo** of a drawing on paper.
- **Colour it in.** Each round takes the yarn colour you painted most at that height, so patches become stripes.
- **Follow along.** Press Next round as you crochet. The toy on screen grows with yours, and the page remembers your place.
- **Change it.** Pick the height, the yarn and US or UK terms. Leave pieces out, or make them flat.
- **Print it**, with a tick box for every step, or copy it as text.

> **Nobody has crocheted one of these yet.** The patterns have only been checked by computer, as described below. If you make one, please open an issue with a photo, even if it goes wrong.

## How it works

There is no AI in it. It is geometry, in plain JavaScript.

1. **Find the pieces.** The drawing becomes one solid shape. Its skeleton shows where arms, legs, ears and necks leave the body, and it is cut there.
2. **Measure them.** Each piece gets a line through its middle and a width all the way along. It will be crocheted as a round tube, or as a flat one for ears.
3. **Count stitches.** A tight single crochet is about as wide as it is tall. So a width gives a number of stitches, and a distance gives a number of rounds. All the counts are chosen together, close to the drawing but favouring rounds that are easy to remember, like `(sc 5, inc) × 6`.
4. **Spread the increases.** They are spaced evenly and staggered every other time, so they don't stack up into corners.
5. **Place the face.** Dots become safety eyes, with the rounds they sit between and the stitches between them. Lines become stitched mouths.
6. **Match pairs.** Two arms that nearly match become “make 2”. You can keep them wonky instead.

## How well does it work?

| Check | Result |
|---|---|
| 100 doodles by strangers, from Quick, Draw! Every round read back from its written text, to see that it uses exactly the stitches of the round before and leaves the number it says | 8,421 rounds, 0 wrong |
| How far each round's width is from the drawing, on an 18 cm toy | Usually within 1.6 mm, and within 4.3 mm for 9 in 10 |
| The body of each toy, crocheted and stuffed in a spring simulation that sees only the written pattern | Width usually within 3% of the drawing, length within 4%. Length was 15% off at worst |

Some of those doodles have a gap in the outline. They still give a pattern with correct counts, but for a thin string instead of a stuffed body, and in the simulation those are far too wide for their line. The page tells you when that happens.

The simulation assumes square stitches. Yours may be a little shorter or taller, which makes the toy squatter or longer.

`npm test` runs these checks. `npm run test:page` clicks through the real page, and needs Playwright and `pdfinfo`.

## What it can't do

- It doesn't know what it is looking at. The names of the pieces are guesses from where they sit, and an arm drawn touching the body is part of the body.
- Curved arms and tails are crocheted straight. They bend a little when you sew them on.
- Rounds have one colour each. Spots become stripes.
- Every piece is round, so a lopsided head comes out even.
- It has only been tested in Chrome.
- Plastic eyes can come off. For a child under three, sew the eyes on with yarn.

## Others who got here before

- [AmiGo](https://arxiv.org/abs/2211.01178) (Edelstein, Peleg, Itzhaky and Ben-Chen, 2022) is the research behind this kind of tool. It turns a 3D model into a crochet pattern and joins the pieces as you go, so there is no sewing. It handles shapes this page can't. Treating a stitch as a square comes from there. This page starts from a flat drawing instead, and is simpler.
- [Crochet Pattern Generator](https://seanre.id/blog/crochet-pattern-generator.html) by Sean Reid makes rounds from one side of a shape you draw.
- [Crochet CAD](https://github.com/judy2k/crochet-cad) writes patterns for balls, cones and donuts.
- [CrochetPARADE](https://github.com/stassev/CrochetPARADE) shows and checks patterns you write yourself.

## Build

`npm install`, then `npm run build` puts everything in `src/` into `index.html`.

## Credits

Five sample drawings and the 100 test doodles are from Google's [Quick, Draw! dataset](https://github.com/googlecreativelab/quickdraw-dataset), under CC BY 4.0. 3D is drawn with [three.js](https://threejs.org) (MIT). The code that turns ink into a solid shape comes from [Shady Character](https://github.com/AyazAI/shady-character). Fonts are Grandstander and Hanken Grotesk, under the SIL Open Font License.

Code is MIT.
