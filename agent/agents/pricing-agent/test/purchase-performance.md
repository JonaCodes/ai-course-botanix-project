# Purchase test results

Run on 15 Dec 2026 from `agent/` with `node --experimental-strip-types --test`.

Catalog unit tests, calculator tests, and the in-process purchase path: 33 passed. The live two-site purchase test passed.

Form and origin are sent in the catalog URL. The product does not filter the crawler output. The "filter after crawl" column exists only in `purchase-path.test.ts`, so the two paths can be timed against the same purchase.

## In-process path

Each time is the median of 40 crawls of the original Field & Petal HTML, in milliseconds. Both paths return the same purchase. The filtered URL is usually faster because the page contains fewer offers. The 200 g chamomile order has no form or origin, so both paths read the full page.

| Request | Purchase | Filtered URL | Filter after crawl |
| --- | --- | --- | --- |
| 2 kg dry gotu kola from France | Juniper & Row 1500 g $14.25; Stone Mill Botanicals 500 g $9.60. Total $23.85 | 0.27 ms | 0.29 ms |
| 500 g dry gotu kola from France | Juniper & Row 500 g $4.80. Total $4.80 | 0.18 ms | 0.27 ms |
| 1 kg dry chamomile from France | No purchase. 500 g available | 0.08 ms | 0.28 ms |
| 200 g of chamomile | Merewood Herb Supply 200 g $1.98. Total $1.98 | 0.25 ms | 0.24 ms |
| 1 kg dry sage from France | Juniper & Row 1000 g $28.50. Total $28.50 | 0.10 ms | 0.26 ms |
| 500 g of sage from Greece | Merewood Herb Supply 500 g $9.60. Total $9.60 | 0.13 ms | 0.25 ms |
| 1.5 kg of peppermint from the United States | Juniper & Row 1500 g $14.25. Total $14.25 | 0.17 ms | 0.26 ms |
| 800 g of dry lemon balm | Vale Herb Growers 800 g $15.20. Total $15.20 | 0.19 ms | 0.26 ms |
| 400 g of calendula from Egypt | Vale Herb Growers 400 g $3.88. Total $3.88 | 0.17 ms | 0.26 ms |
| 1 kg of holy basil from India | Kaveri Herb Co. 1000 g $9.50. Total $9.50 | 0.17 ms | 0.26 ms |

## Live sites

Field & Petal is `http://127.0.0.1:4173`. Herb desk is the same catalog on port 4174 with different HTML. Each time is one purchase: search, filtered offer URL, and the calculator. The purchase is the same on both sites.

Field & Petal already matches the saved map, so those purchases stay under 50 ms. Herb desk does not. The first two Herb desk orders pay for a model call that returns new locations. A map is stored only after it reads the page. From the third order of run 1, and for every order in run 2, the crawler uses the saved Herb desk map and does not call the model. Run 2 is 1–3 ms, the same range as Field & Petal after its first request.

| Run | Site | Request | Time | Purchase |
| --- | --- | --- | --- | --- |
| 1 | Field & Petal | 2 kg dry gotu kola from France | 44 ms | $23.85 |
| 1 | Field & Petal | 500 g dry gotu kola from France | 3 ms | $4.80 |
| 1 | Field & Petal | 1 kg dry chamomile from France | 3 ms | 500 g available |
| 1 | Field & Petal | 200 g of chamomile | 3 ms | $1.98 |
| 1 | Field & Petal | 1 kg dry sage from France | 3 ms | $28.50 |
| 1 | Field & Petal | 500 g of sage from Greece | 3 ms | $9.60 |
| 1 | Field & Petal | 1.5 kg of peppermint from the United States | 2 ms | $14.25 |
| 1 | Field & Petal | 800 g of dry lemon balm | 1 ms | $15.20 |
| 1 | Field & Petal | 400 g of calendula from Egypt | 4 ms | $3.88 |
| 1 | Field & Petal | 1 kg of holy basil from India | 1 ms | $9.50 |
| 1 | Herb desk | 2 kg dry gotu kola from France | 15710 ms | $23.85 |
| 1 | Herb desk | 500 g dry gotu kola from France | 10870 ms | $4.80 |
| 1 | Herb desk | 1 kg dry chamomile from France | 11 ms | 500 g available |
| 1 | Herb desk | 200 g of chamomile | 4 ms | $1.98 |
| 1 | Herb desk | 1 kg dry sage from France | 3 ms | $28.50 |
| 1 | Herb desk | 500 g of sage from Greece | 3 ms | $9.60 |
| 1 | Herb desk | 1.5 kg of peppermint from the United States | 3 ms | $14.25 |
| 1 | Herb desk | 800 g of dry lemon balm | 2 ms | $15.20 |
| 1 | Herb desk | 400 g of calendula from Egypt | 2 ms | $3.88 |
| 1 | Herb desk | 1 kg of holy basil from India | 1 ms | $9.50 |
| 2 | Herb desk | 2 kg dry gotu kola from France | 2 ms | $23.85 |
| 2 | Herb desk | 500 g dry gotu kola from France | 1 ms | $4.80 |
| 2 | Herb desk | 1 kg dry chamomile from France | 1 ms | 500 g available |
| 2 | Herb desk | 200 g of chamomile | 3 ms | $1.98 |
| 2 | Herb desk | 1 kg dry sage from France | 1 ms | $28.50 |
| 2 | Herb desk | 500 g of sage from Greece | 1 ms | $9.60 |
| 2 | Herb desk | 1.5 kg of peppermint from the United States | 2 ms | $14.25 |
| 2 | Herb desk | 800 g of dry lemon balm | 2 ms | $15.20 |
| 2 | Herb desk | 400 g of calendula from Egypt | 2 ms | $3.88 |
| 2 | Herb desk | 1 kg of holy basil from India | 1 ms | $9.50 |
