# Stop the rain

**Paint drought on India and watch dinner shrink.** What rain and fuel prices do to the cost of one home-cooked thali. Built by **Amogh Sai Krishnan**.

Play it: https://amogh-code.github.io/thali-economics/ (more: [All my cool projects](https://amogh-code.github.io/))

![The thali, the rain map and the price curve](shots/cover.jpg)

- **Kitchen**: drag on the map to dry or flood a state, slide the gas cylinder and the truck, tap a food.
- **Play 2026**: one click. The real failed monsoon, the real fuel bills, the real prices.
- **Fill the plate**: eight tiny guessing games.
- **Beat the engine**: draw a year of prices, then see who was closer.
- **Proof**: every check, drawn.

No AI, no server. The model is a page of arithmetic in `js/engine.js`.

## Does it hold up?

| Check | Result |
|---|---|
| Plate cost against Crisil's published veg thali, 32 months not used to set the recipe | 16 paise typical miss, correlation 0.997 |
| Food cost forecast on 15 hidden years | ₹1.35 typical miss a plate |
| Same, using only the time of year | ₹1.37 |
| Same, engine with rain hidden | ₹1.34 |
| Same, assuming nothing changes | ₹2.17 |

Rain helps forecast dal, and a little for tomato. For onion the measured effect is large but it did not improve forecasts of hidden years. **Knowing the rain does not improve a forecast of the whole plate.** The page says so too.

## Limits

Export bans, duties, stock limits and heat are not modelled. Only 16 monsoons have detailed prices, so effect sizes are uncertain. One national average veg plate, cooked at home. Curd stands in for salad and spices. The diesel share rests on an assumed 500 km trip. Irrigation shares are from 2007-08.

## Run it

```
npm install
npm test         # engine checks
npm run build    # js/ + three.js -> app.js
python3 -m http.server
```

`pipeline/` rebuilds the data, in this order: `fuel.py`, `prices.py`, `rain.py`, `plate.py`, `engine.py`, `export.py`. The first three need the raw files named in their headers.

## Data and credits

Retail prices: Department of Consumer Affairs, partly through the World Food Programme price file (CC BY 3.0 IGO) and the OpenDataChennai and ICTD IIT Delhi collections. Rain: India Meteorological Department gauges and NASA GPM IMERG. Crops: Department of Agriculture, National Horticulture Board. Fuel: Petroleum Planning and Analysis Cell. Benchmark: Crisil Roti Rice Rate. Borders: DataMeet (CC BY 4.0). Font: Anek (SIL OFL). 3D: three.js (MIT).

Code: MIT, © 2026 Amogh Sai Krishnan.

## The start page

`index.html` is the start page: what this is, how to use it, then Start. The project itself is `play.html` beside it. The start page is written by [`start/make.mjs`](https://github.com/amogh-code/amogh-code.github.io/tree/main/start) in the home page repo, so change it there. Links with a `?` or `#` skip straight to `play.html`.
