# Harvest data

These CSVs contain synthetic records as of `2020-04-02`. Dates use `YYYY-MM-DD`.

| File            | Records                                                                               |
| --------------- | ------------------------------------------------------------------------------------- |
| `plants.csv`    | Plant names and expected days from planting to harvest for each `plant_id`.           |
| `plantings.csv` | One record per `planting_id`, with the `plant_id`, planting date, and greenhouse bed. |
| `harvests.csv`  | Completed harvests, each with its `planting_id` and actual harvest date.              |

From the project root, run `node data/generate.mjs` to reproduce the CSVs.
