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
2. **Pokéball model.** Input: a square around the icon's expected place, half a card wide (`BALL_PATCH`, `BALL_CENTER`), cut from the whole frame. Output: one of 13 Pokéballs, or `none` for Ginásio Secreto, Mew and Mewtwo.

   The patch is three times the icon's size so that the icon stays inside when the cards are off the guide frame, and the model learns to find it in there. The nearest other card's icon stays outside: it is 140 px away at the working scale, and half the patch is 70 px.

## Synthetic training images

`pipeline.synth_dataset` lays out a Gym and up to four tucked cards on a random table (plain, wood or cloth), as in play. Sometimes a second card peeks out under a slot's card, sometimes a slot is empty, sometimes the Gym is a Pokédex. Then it "photographs" the scene:

- **Camera pose:** up to ±4° of rotation, ±5% of scale, ±5% of a card off-centre and some perspective. The guide shows the whole cross of five regions, so the user lines all of it up.
- **Light:** exposure, white balance, uneven light, a hand shadow, glare on the glossy cards.
- **Image quality:** focus blur, hand shake, a low-resolution sensor, noise and JPEG compression.

The regions and the ball patches are then cut at the guide's fixed positions, exactly as the app will cut them.

Half the scenes pick each slot's species uniformly. The other half pick its Pokéball uniformly first, so the balls printed on a single card (gold, moon, hisuian) are seen as often as the others. 10% of the scenes go to validation.

Without the camera and the noise (`render(..., realistic=False)`), each region is exactly the reference half. A test checks this, so the layout and the app's regions agree.

## Models

Both models fine-tune MobileNetV3-Small with ImageNet weights: first the new classifier alone, then the whole network. They use the **minimalistic** variant, which has no squeeze-and-excite blocks and no hard-swish. Once quantized, the full variant fails on XNNPACK, TFLite's default CPU accelerator.

They are exported to TFLite with **float16 weights**, float32 maths and a **uint8 RGB input** that the model casts itself, so the app passes camera pixels as they are. Full int8 quantization was tried first and cost 2 to 5 points of accuracy. Float16 costs none, at about 1 MB per model.

First run, on 12,000 synthetic scenes (54k species and 48k Pokéball images; validation is 10% of the scenes):

| Model | Input | Validation accuracy (TFLite) | Size |
| --- | --- | --- | --- |
| Species | 224 x 224 | 99.97% | 1.1 MB |
| Pokéball | 112 x 112 | 99.5% | 0.9 MB |

These are synthetic images. Real photos (`pipeline.evaluate`) will tell how well they transfer.

## Pipeline

| Step | Script | Output |
| --- | --- | --- |
| Reference crops | `pipeline.crop_halves` | `backend/assets/halves/`: the regions of every card (`species/`), their ball corners (`balls/`) and `labels.json`. Regenerated, not committed. |
| Synthetic training images | `pipeline.synth_dataset` | `backend/assets/synth/`: inputs of both models (224 px regions, 112 px ball patches) in class folders, and `manifest.json`. Regenerated, not committed (`--scenes`, `--seed`; `--preview FILE` for a contact sheet). |
| Training | `pipeline.train` (needs `uv sync --extra train`) | `backend/models/`: both models as Keras and TFLite (float16 weights, uint8 RGB input), with a report of their classes and validation accuracy. Not committed. |
| Evaluation | `pipeline.evaluate` *(next)* | accuracy on held-out synthetic images and on real photos of assembled Gyms (`backend/assets/photos_test/`) |
| Export | `pipeline.export` *(next)* | the TFLite models and `labels.json` bundled in the app |

`labels.json` lists both models' classes in output order. Under `cards` it maps every `<position>:<species>@<ball>` to the card ids printed with it.
