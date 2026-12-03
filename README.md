# Rift Guess

Gra w zgadywanie championów League of Legends po ich cechach (płeć, pozycje, gatunek, zasób, zasięg, regiony, rok wydania). Bez limitu gier dziennie.

Zielony = trafione, żółty = częściowo (część wspólna), czerwony = pudło, strzałka przy roku = champion wyszedł później/wcześniej.

## Dane

`data/champions.json` jest generowany przez `tools/build_data.py` z Data Dragon (lista championów), Module:ChampionData z LoL Wiki (data wydania, zasób, zasięg), op.gg (pozycje: każda, na której champion ma co najmniej 25% gier w bieżącym patchu), Universe (region) oraz ręcznie uzupełnianego `tools/traits.tsv` (płeć, gatunek, nadpisania regionów).

Projekt fanowski, niezwiązany z Riot Games.
