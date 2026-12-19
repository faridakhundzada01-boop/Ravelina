# Local assets

## Fitting mesh

`src/salon/form.bin` is a derived mesh from the [MakeHuman project](https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data) under its [CC0 asset license](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md#c-the-license-for-the-bundled-assets). Asset authors include Manuel Bastioni, Data Collection AB, Joel Palmius and Jonas Hauquier. No application code was copied.

Inputs are `3dobjs/base.obj`, the female and male young adult macrodetail targets, `rigs/default.mhskel` and `rigs/default_weights.mhw`. The body group is posed at rest, smoothed beneath the fitted clothing, normalized to 180 cm and quantized. The little-endian file has two uint16 counts (vertices, triangles), two int16 XYZ arrays in 1/128 cm, four uint8 limb weights per vertex and uint16 triangle indices. Clothing, movement, eyes and hair are rendered locally.

## Style quiz photography

These WebP photos are stored under `public/atelier` for use within the quiz under the [Pexels license](https://www.pexels.com/license/). The fashion imagery illustrates styling choices. See [Atelier credits](ATELIER.md) for existing editorial photography.

| File | Source |
| --- | --- |
| street.webp | [Pexels 29191559](https://www.pexels.com/photo/stylish-man-in-casual-attire-with-denim-jeans-29191559/) |
| loafers.webp | [Pexels 19556446](https://www.pexels.com/photo/black-leather-loafers-19556446/) |
| sneakers.webp | [Pexels 33629780](https://www.pexels.com/photo/white-sneakers-on-bed-with-soft-light-33629780/) |
| shades.webp | [Pexels 5472304](https://www.pexels.com/photo/trendy-sunglasses-placed-on-wooden-table-5472304/) |
| bag.webp | [Pexels 27204287](https://www.pexels.com/photo/a-brown-leather-cross-body-bag-with-a-strap-27204287/) |
| denim.webp | [Pexels 17961804](https://www.pexels.com/photo/woman-in-oversized-cargo-jeans-17961804/) |
| skirt.webp | [Pexels 4663319](https://www.pexels.com/photo/a-person-wearing-a-pleated-skirt-4663319/) |
| biker.webp | [Pexels 3598250](https://www.pexels.com/photo/woman-in-black-leather-jacket-3598250/) |
| shirt.webp | [Pexels 3754164](https://www.pexels.com/photo/photo-of-woman-wearing-white-dress-shirt-3754164/) |
| earrings.webp | [Pexels 9726881](https://www.pexels.com/photo/gold-earrings-9726881/) |
| clutch.webp | [Pexels 35697360](https://www.pexels.com/photo/elegant-red-door-with-hanging-clutch-purse-35697360/) |
| knit.webp | [Pexels 6899174](https://www.pexels.com/photo/woman-in-black-knit-sweater-6899174/) |
| collar.webp | [Pexels 7648168](https://www.pexels.com/photo/a-woman-wearing-button-up-white-shirt-7648168/) |
