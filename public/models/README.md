# Background Remover model

`isnet-general-q8.onnx` finds the subject in a photo. Visitors download it on first use and the browser keeps it.

- Model: IS-Net "general use" from [DIS](https://github.com/xuebinqin/DIS) (Qin et al., ECCV 2022). The project is Apache-2.0, see `LICENSE-isnet.txt`.
- Source file: `isnet-general-use.onnx` from the [rembg releases](https://github.com/danielgatis/rembg/releases/tag/v0.0.0).
- Changes made here: weights stored as 8-bit (178 MB down to 46 MB, masks practically the same), side outputs removed, and any input size that is a multiple of 64 works.

If you replace the file, update `BYTES` and raise `CACHE` in `src/workers/cutout.worker.js`.
