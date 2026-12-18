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

## Real photos

`backend/assets/photos_test/` holds 40 phone photos of 7 Gyms built up slot by slot, in sleeves, on a dark table, some turned a quarter or half way. The photos are not committed (167 MB); their answer key `labels.json` is.

The answer key comes from `pipeline.label_photos`, not from the models: every visible card is matched against the card scans with SIFT. The tree card found is the Gym, and its corners are kept. Another card belongs to a slot when its centre lies where that slot's card would, half under the Gym. Cards shown at the same place by several printings (other Pokéballs) are told apart by template matching of the ball icon on the Lab channels, since sleeve glare washes colour out but keeps hue. One blurred photo has no Gym found and is left out. The review images (`photos_test/review/`, not committed) were checked by eye.

`pipeline.evaluate` simulates the scanner. It warps each photo so that the Gym's corners land on the guide frame's Gym region, optionally off by a random hand shake (`--jitter N`: about 3% of a card width per corner per unit of N). It then cuts the five regions and the ball patches as for the synthetic images and runs both TFLite models.

| Alignment | Species (195 regions) | Pokéball (158 patches) |
| --- | --- | --- |
| exact | 100% | 96.2% |
| `--jitter 1` (two seeds) | 99.0–100% | 93.0–95.6% |
| `--jitter 2` (two seeds) | 96.4–96.9% | 87.3–88.6% |

When the model's confidence is at least 0.9, species are right in 194/194 regions (exact) and 176/177 (jitter 2), and Pokéballs in 149/151 and 128/132. The scanner can therefore lock a slot only after a few confident frames agree.

With exact alignment, the six Pokéball mistakes are Safari Ball instead of Park or Heavy Ball, and Sports Ball instead of Level Ball, on the same cards across consecutive photos. On the photos, sleeve glare makes the icons paler than on the scans, and the synthetic images do not simulate sleeves yet. That is the next thing to add to the training data.

## In the app

The scanner screen shows the camera in a box with the guide frame's aspect ratio, and draws the five regions over it. For every frame it can take (frames arriving while one is analysed are dropped):

1. The camera delivers a **YUV 4:2:0** frame (`react-native-vision-camera`), turned upright, about 1280 x 720. YUV planes are plain byte buffers on every device. RGB frames come in hardware buffers that the emulator cannot lock for reading, and so did the GPU resizer that was tried first.
2. `src/recognition/inputs.ts` finds the guide frame in the middle of the camera frame, as the preview crops it, and cuts each model's input there with OpenCV's `INTER_AREA`, converting YUV to RGB (BT.601, full range) pixel by pixel. Its tests compare the cuts with the Python ones in `parity.json` (within 2 levels).
3. Both models (`react-native-fast-tflite`) read the five regions: ten inferences per frame.
4. `src/recognition/votes.ts` and `decide.ts` keep the last 8 readings of each region. A region locks on a card when 4 of them agree with confidence ≥ 0.85, among the classes its position and the game's expansions allow. When the five lock, the phone vibrates and the Gym is saved; *Confirmar* saves it earlier, and the editor opens on it to fix anything missing.

The app needs Android 8.0 (API 26) to read camera frames.

## Pipeline

| Step | Script | Output |
| --- | --- | --- |
| Reference crops | `pipeline.crop_halves` | `backend/assets/halves/`: the regions of every card (`species/`), their ball corners (`balls/`) and `labels.json`. Regenerated, not committed. |
| Synthetic training images | `pipeline.synth_dataset` | `backend/assets/synth/`: inputs of both models (224 px regions, 112 px ball patches) in class folders, and `manifest.json`. Regenerated, not committed (`--scenes`, `--seed`; `--preview FILE` for a contact sheet). |
| Training | `pipeline.train` (needs `uv sync --extra train`) | `backend/models/`: both models as Keras and TFLite (float16 weights, uint8 RGB input), with a report of their classes and validation accuracy. Not committed. |
| Photo answer key | `pipeline.label_photos [PHOTO ...]` | `backend/assets/photos_test/labels.json` (committed) and `review/` images with the answers drawn |
| Evaluation | `pipeline.evaluate [--jitter N] [--seed S] [--samples DIR]` (needs `--extra train`) | accuracy per model and position on the real photos, and every mistake |
| Export | `pipeline.export_models` | `frontend/assets/ml/`: both TFLite models; `frontend/src/recognition/model-info.json`: the guide frame, regions, classes and input sizes; `parity.json`: sampled Python inputs the app's tests compare against |

`labels.json` lists both models' classes in output order. Under `cards` it maps every `<position>:<species>@<ball>` to the card ids printed with it.
