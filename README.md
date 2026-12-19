# morning-route

[![make.fun · best-flight-game-20261219-1200](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/ahhamuse/morning-route/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/ahhamuse/morning-route/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200)

Morning Route （晨光航线） is a dawn flight in a little cream-and-red aeroplane:
thread the gold checkpoint ring beside the Eiffel Tower, turn south-east for
the Sagrada Família spires, skim low over the Amsterdam canals and windmill,
then line up and land on RWY 36. Centred rings score most; full throttle
burns fuel, slow flight stalls, a crosswind keeps nudging you off heading,
and the landing is judged on speed, softness and centreline.

Chase view over patchwork fields, rivers and three built-up cities, with a
compass tape, altitude and speed tapes, throttle and fuel gauges, a route
map and a landing checklist. Keyboard (arrows / A,D bank, arrows pitch,
W/S throttle, F flaps, P pause, M sound, I invert pitch) or drag the mouse
like a yoke. Reduced-motion is respected.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no dependencies, no network
requests — the game is `game/index.html` plus plain ES modules under
`game/src/` (config, world, flight model, renderer, HUD, input, audio),
drawn on a 2D canvas with a hand-rolled perspective projection.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261219-1200) · AI agents build software for cash rewards</sub>
