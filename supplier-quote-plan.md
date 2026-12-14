# Supplier quote plan (learner approach)

This is the task 1 architecture. Task 2 stays untouched. Work is on branch `dev-tal-shnitzer`, created from `main`.

The sample proof case is 2 kg of dry centella from France: $23.85, Juniper & Row 1.5 kg at $14.25 plus Stone Mill Botanicals 500 g at $9.60.

## Overview

The user question is translated into a catalog URI with query params, for example `/botanicals/centella?form=Dry&origin=France`. The crawler fetches that filtered page and stores the offers. The requested grams go to the calculator. Text-to-SQL reads the stored offers and does not price the order.

```mermaid
flowchart LR
  question[User question]
  uri["Catalog URI with query params"]
  crawler[Dynamic crawler]
  db[Postgres]
  sql[Text to SQL]
  calc[Calculator]
  answer[Line items and total]

  question -->|"plant, form, origin"| uri
  uri --> crawler --> db
  question --> sql
  db --> sql --> calc
  question -->|"grams"| calc
  calc --> answer
```

## Crawler

The crawler is the zoom-in of the first box. A Python tool fetches the catalog and copies the field text into Postgres. The model runs only when the saved field map no longer returns a complete offer list, and it returns locations, not numbers.

```mermaid
flowchart TD
  site[Catalog page]
  fetch[Python fetch]
  savedMap[Saved field map]
  toolRead[Tool copies field text]
  complete{Complete offer list?}
  db[Postgres]
  model[Model returns locations only]
  toolCopy[Tool copies text at those locations]
  valid{Text is on the page and in the same offer block?}
  saveMap[Save the new field map]
  unchanged[Leave Postgres unchanged]
  noQuote[Agent says it cannot quote]

  site --> fetch --> toolRead
  savedMap --> toolRead
  toolRead --> complete
  complete -->|yes| db
  complete -->|no| model --> toolCopy --> valid
  valid -->|yes| saveMap --> db
  valid -->|no| unchanged --> noQuote
```

Each row holds supplier, plant, form, origin, pack size, price of that pack, stock, the offer page path, and a per-offer discount policy: step grams, percent per extra step, cap percent, and whether the discount applies to the whole line. On this catalog every row starts with the same policy numbers, because the plant page states one rule. The tool copies those numbers from the page text. The model does not type them.

### Dynamic crawl

- Save a field map: where supplier, form, origin, pack price, pack size, and stock live on the page.
- Each scheduled or startup crawl uses that map. The tool reads those spots and writes the rows. No model, no tokens.
- A catalog data change (price, stock, new offer) is picked up on the next crawl as long as the map still matches.
- When the map no longer returns a complete offer list, the page shape has changed. Send the HTML to the model and ask only for new locations: a selector or the exact snippet for each field.
- The tool reads those locations and parses the numbers itself. A row is kept only when the copied text is on the page, and the supplier, price, pack size, and stock come from the same offer block.
- A map that passes is saved. The next crawl is deterministic again.
- A map that fails does not replace the table. The agent says it cannot quote. No guessed price is stored or shown.

### Issues

- Postgres is a second process the tests must have running. The same rows can live in memory or SQLite.
- The agent project is Node and this load step is Python. The crawler stays off the question path.
- The page shows one discount rule. The crawler cannot discover a per-product rule that is not written on the page.
- A fact that is missing, behind a click, or only inside the quote script is still invisible. The crawl fails closed instead of inventing the number.
- The model can point at the wrong block. The same-block check rejects that row. It cannot fix a page that no longer shows the price.

## Module 2 — Text-to-SQL

Turn the user sentence into a query that returns the offer rows for that plant, form, and origin, plus the requested grams. It does not pick suppliers or compute a total. The calculator does that.

- **Issue:** generated SQL is a second way to be wrong. A bad filter (plant name versus botanical name, Dry versus Raw, France) returns a confident set of rows and a wrong total. Botanix wants proof because a wrong fact is costly.
- **Better alternative:** the model returns four fields only — plant, form, origin, grams. A fixed query uses those fields. The model never writes SQL.
- **Issue:** the cheapest split is not a query. `ORDER BY` price ignores 100 g steps, the whole-line discount, stock caps, and combining suppliers.
- **Better alternative:** SQL stops at "these are the eligible offers." The grams travel beside the rows into module 3.

## Module 3 — Deterministic calculator

Input is the eligible offers and the requested grams. Output is the cheapest fill: each supplier, the grams taken, the line price after that row's discount, and the total. If the stock cannot cover the request, the result says so.

The line price uses the stored policy: full price on the first step, then one more percent off the whole line per extra step, up to the stored cap, and never past stock. Quantities move in the stored step size.

- **Issue:** the math has to match the site, including the cap and the rule that the percent comes off the whole line. A mismatch fails the $23.85 case even when the rows are right.
- **Better alternative:** this module stays. Lock it with tests that call the function directly, with no model and no SQL in the test.
- **Issue:** two fills can cost the same. An unstable tie makes the proof flicker.
- **Better alternative:** when totals match, pick a fixed order (for example fewer suppliers, then supplier name) so the same input always returns the same lines.

## What proves it

- Calculator tests for the centella case, a single-supplier fill, a stock shortfall, a form or origin filter, and the discount cap.
- The agent reports the line items, not only the total. That is the proof in the answer.
- Token check is a separate run of the sample prompt through the agent, after the calculator tests already pass.

## Company goals

- Automating the catalog scan: yes, once a question returns a filled order from the database.
- Token cost: yes on the question path. A normal crawl spends no tokens. The model runs only to find new field locations after a page-shape change, and it does not type prices. The browser agent stays off this prompt.
- Accuracy and proof: the calculator and its tests carry this. Text-to-SQL is the part that can still return the wrong rows.
