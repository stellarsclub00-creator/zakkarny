# Digit model for the national ID

`ocr/digits.json` is a small neural net (MLP 404→256→10, int8 weights) that reads the Arabic-Indic digits ٠-٩ of the 14-digit national ID.

- `gen.html` + `gen.mjs`: render random 14-digit lines in 116 Arabic fonts (Fontsource, OFL) with camera-like noise, blur, JPEG and guilloche lines, then cut them with the same `segDigits` the app uses.
- `train.py`: numpy training. Held-out fonts (Amiri, Tajawal, Mada): 99.7% per digit.
- The app then picks the most likely ID that is a valid date of birth and governorate code.
