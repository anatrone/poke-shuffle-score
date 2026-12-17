# Card recognition

How the scanner turns the camera preview into the cards of one Gym. Everything runs on the phone, offline. The Python pipeline in `backend/` prepares the data and trains the models. This document records the design and the facts it rests on. It grows as each step lands.

## What the camera sees

A Gym (tree card) lies face up. The other cards are tucked under it, so only one half of each shows:

| Slot | Visible part of the card |
| --- | --- |
| tree | the whole Gym card, or the card back when a face-down card is played as a Gym (Pokédex) |
| top | the top half of a vertical card |
| bottom | the bottom half of a vertical card |
| left | the left half of a horizontal card |
| right | the right half of a horizontal card |

The user lines the Gym up with a guide frame on the preview. The four slot regions are then known from the frame's geometry, and each region is read on its own.

## Two models

Measured on the card scans (`backend/tests/test_crop_halves.py` checks these facts):

- **Copies of a card are pixel-identical** in a given region when they share the species and the Pokéball. So a region's class is its position, species and ball. The app then picks a free copy among the card ids printed with them, as the manual picker does.
- **Two prints of the same species that differ in their Pokéball are identical except for the ball icon.** The icon is about 90 px wide on a 560 px card, in the top-right corner of every region. Some cards print the ball a second time, smaller, by the name or in the scoring text.

At the 224 px input of a usual mobile classifier, that icon would be about 16 px wide, too small to read reliably through camera blur. So each region is read twice:

1. **Species model.** Input: the whole region. Output: one of 180 `<position>:<species>` classes, plus `tree:pokedex` and `empty`. The app only keeps the outputs of the slot it is reading.
2. **Pokéball model.** Input: the square in the region's top-right corner, 18% of the card width (`BALL_PATCH`). Output: one of 13 Pokéballs, or `none` for Ginásio Secreto, Mew and Mewtwo.

## Pipeline

| Step | Script | Output |
| --- | --- | --- |
| Reference crops | `pipeline.crop_halves` | `backend/assets/halves/`: the regions of every card (`species/`), their ball corners (`balls/`) and `labels.json`. Regenerated, not committed. |
| Synthetic training images | `pipeline.synth_dataset` *(next)* | regions as a phone camera would see them: perspective, lighting, blur, noise, framing errors and neighbouring cards |
| Training | `pipeline.train` *(next)* | both models, fine-tuned from MobileNetV3 |
| Evaluation | `pipeline.evaluate` *(next)* | accuracy on held-out synthetic images and on real photos of assembled Gyms (`backend/assets/photos_test/`) |
| Export | `pipeline.export` *(next)* | int8 TFLite models and `labels.json` bundled in the app |

`labels.json` lists both models' classes in output order. Under `cards` it maps every `<position>:<species>@<ball>` to the card ids printed with it.
