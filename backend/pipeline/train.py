"""Train the species and Pokéball models on the synthetic images and export them to TFLite.

Both models fine-tune MobileNetV3-Small, minimalistic variant (ImageNet weights): first the new
classifier alone, then the whole network at a lower learning rate. The minimalistic variant has no
squeeze-and-excite blocks nor hard-swish: the full one fails on XNNPACK (the default CPU
accelerator of TFLite) once quantized, and is twice the size. Each is exported as a TFLite model with float16
weights and uint8 input, the format the app runs, and the exported model is measured on the
validation images.

Reads backend/assets/synth/ (pipeline.synth_dataset). Writes, under backend/models/ (not
committed; the export step copies the models into the app):
  <model>.keras       the trained Keras model
  <model>.tflite      float16 weights, uint8 input of SIZE x SIZE x 3 RGB, float32 scores
  <model>.json        classes, input size, and accuracy of the Keras and TFLite models

Usage: uv run --extra train python -m pipeline.train [--model species|balls] [--epochs H F]
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SYNTH = ROOT / "assets" / "synth"
MODELS = ROOT / "models"
MODEL_NAMES = ("species", "balls")
BATCH = 64
SEED = 7


def split_files(synth: Path, model: str, split: str) -> tuple[list[str], list[int]]:
    """Image paths and class indices of one split. The class is the folder name (its index in
    manifest.json), so classes missing from a split don't shift the others."""
    paths, labels = [], []
    root = synth / model / split
    for folder in sorted(root.iterdir()) if root.exists() else []:
        if folder.is_dir():
            for image in sorted(folder.glob("*.jpg")):
                paths.append(str(image))
                labels.append(int(folder.name))
    return paths, labels


def load_manifest(synth: Path) -> dict:
    return json.loads((synth / "manifest.json").read_text())


def dataset(paths: list[str], labels: list[int], size: int, shuffle: bool):
    import tensorflow as tf

    def read(path, label):
        image = tf.io.decode_jpeg(tf.io.read_file(path), channels=3)  # RGB, as the app's frames
        image = tf.image.resize(image, (size, size))
        return image, label

    ds = tf.data.Dataset.from_tensor_slices((paths, labels))
    if shuffle:
        ds = ds.shuffle(len(paths), seed=SEED, reshuffle_each_iteration=True)
    return ds.map(read, num_parallel_calls=tf.data.AUTOTUNE).batch(BATCH).prefetch(tf.data.AUTOTUNE)


def build(classes: int, size: int, weights: str | None = "imagenet"):
    """MobileNetV3-Small (minimalistic) with a new classifier. Takes 0–255 RGB (it rescales inside)."""
    import tensorflow as tf

    backbone = tf.keras.applications.MobileNetV3Small(
        input_shape=(size, size, 3), include_top=False, weights=weights, include_preprocessing=True, minimalistic=True
    )
    backbone.trainable = False
    inputs = tf.keras.Input((size, size, 3))
    x = backbone(inputs, training=False)
    x = tf.keras.layers.GlobalAveragePooling2D()(x)
    x = tf.keras.layers.Dropout(0.2)(x)
    outputs = tf.keras.layers.Dense(classes, activation="softmax")(x)
    return tf.keras.Model(inputs, outputs), backbone


def fit(model, backbone, train_ds, val_ds, epochs: tuple[int, int]) -> None:
    import tensorflow as tf

    head, fine = epochs
    model.compile(
        optimizer=tf.keras.optimizers.Adam(1e-3), loss="sparse_categorical_crossentropy", metrics=["accuracy"]
    )
    model.fit(train_ds, validation_data=val_ds, epochs=head, verbose=2)
    if fine:
        backbone.trainable = True
        model.compile(
            optimizer=tf.keras.optimizers.Adam(1e-4), loss="sparse_categorical_crossentropy", metrics=["accuracy"]
        )
        stop = tf.keras.callbacks.EarlyStopping(patience=2, restore_best_weights=True)
        model.fit(train_ds, validation_data=val_ds, epochs=fine, verbose=2, callbacks=[stop])


def to_tflite(model) -> bytes:
    """float16 weights, float32 maths, and a uint8 RGB input cast inside the model, so the app
    passes camera pixels as they are. Measured on the validation images, full int8 quantization
    lost 2 to 5 points of accuracy; float16 weights lose none, at about 1 MB per model."""
    import tensorflow as tf

    size = model.input_shape[1]
    pixels = tf.keras.Input((size, size, 3), dtype="uint8")
    wrapped = tf.keras.Model(pixels, model(tf.keras.layers.Lambda(lambda x: tf.cast(x, tf.float32))(pixels)))
    converter = tf.lite.TFLiteConverter.from_keras_model(wrapped)
    converter.optimizations = [tf.lite.Optimize.DEFAULT]
    converter.target_spec.supported_types = [tf.float16]
    return converter.convert()


def tflite_accuracy(model_bytes: bytes, ds) -> float:
    import tensorflow as tf

    interpreter = tf.lite.Interpreter(model_content=model_bytes)
    interpreter.allocate_tensors()
    input_index = interpreter.get_input_details()[0]["index"]
    output_index = interpreter.get_output_details()[0]["index"]
    right = total = 0
    for images, labels in ds:
        for image, label in zip(images.numpy(), labels.numpy(), strict=True):
            interpreter.set_tensor(input_index, np.clip(np.round(image), 0, 255).astype(np.uint8)[None])
            interpreter.invoke()
            right += int(np.argmax(interpreter.get_tensor(output_index)[0]) == label)
            total += 1
    return right / max(total, 1)


def train(name: str, synth: Path, out: Path, epochs: tuple[int, int], weights: str | None = "imagenet") -> dict:
    import tensorflow as tf

    tf.keras.utils.set_random_seed(SEED)
    manifest = load_manifest(synth)
    size = manifest["species_input" if name == "species" else "ball_input"]
    classes = manifest["classes"][name]
    train_ds = dataset(*split_files(synth, name, "train"), size, shuffle=True)
    val_ds = dataset(*split_files(synth, name, "val"), size, shuffle=False)

    model, backbone = build(len(classes), size, weights)
    fit(model, backbone, train_ds, val_ds, epochs)
    keras_accuracy = float(model.evaluate(val_ds, verbose=0)[1])
    tflite = to_tflite(model)
    lite_accuracy = tflite_accuracy(tflite, val_ds)

    out.mkdir(parents=True, exist_ok=True)
    model.save(out / f"{name}.keras")
    (out / f"{name}.tflite").write_bytes(tflite)
    report = {
        "model": name,
        "input": size,
        "classes": classes,
        "val_accuracy": {"keras": round(keras_accuracy, 4), "tflite": round(lite_accuracy, 4)},
        "tflite_bytes": len(tflite),
        "dataset": {"seed": manifest["seed"], "scenes": manifest["scenes"], "counts": manifest["counts"][name]},
    }
    (out / f"{name}.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n")
    return report


def main(argv: list[str] | None = None, synth: Path = SYNTH, out: Path = MODELS) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--model", choices=MODEL_NAMES, action="append", help="default: both")
    parser.add_argument("--epochs", nargs=2, type=int, default=(3, 12), metavar=("HEAD", "FINETUNE"))
    args = parser.parse_args(argv)
    if not (synth / "manifest.json").exists():
        print(f"no dataset in {synth}: run uv run python -m pipeline.synth_dataset first")
        return 1
    for name in args.model or MODEL_NAMES:
        report = train(name, synth, out, tuple(args.epochs))
        print(f"{name}: validation accuracy {report['val_accuracy']}, {report['tflite_bytes'] // 1024} KiB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
