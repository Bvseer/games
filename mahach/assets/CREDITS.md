# Модели и движения

Тела, волосы и движения бойцов — наборы Quaternius, лицензия CC0 1.0 (общественное достояние):

- Universal Base Characters (Standard) — https://quaternius.itch.io/universal-base-characters
- Universal Animation Library (Standard) — https://quaternius.itch.io/universal-animation-library
- Universal Animation Library 2 (Standard) — https://quaternius.itch.io/universal-animation-library-2

Файлы взяты из публичного репозитория https://github.com/clintcan/3d-fighter (там же перечислены источники) и
подготовлены скриптом `tools/mahach_assets.mjs`: уменьшены картинки, из движений оставлены только нужные.
Загрузчик моделей в `mahach/lib` — из three.js (лицензия MIT).

## Kicks recorded from life

The kick to the body and the kick to the head (clips `mc_frontkick`, `mc_roundhouse` in `moves.bin`) are cut from recordings 135_04 and 135_07 of the CMU Graphics Lab Motion Capture Database, in the BVH conversion by B. Hahne, and carried over to this skeleton by `tools/mahach_mocap.mjs`. The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

The rear hand straight, the hook to the head and the blow from below (clips `mc_cross`, `mc_hook`, `mc_upper`) are cut the same way from recordings 14_01 and 14_02 (boxing) of the same database.
