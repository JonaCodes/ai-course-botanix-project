import assert from "node:assert/strict";
import test from "node:test";
import { loadCatalog } from "../catalog.mjs";
import { createSupplierServer } from "../server.mjs";

test("the supplier catalog has stable, independently priced offers", async () => {
  const catalog = await loadCatalog();
  const { plants, offers } = catalog;
  assert.deepEqual(await loadCatalog(), catalog);
  assert.equal(plants.length, 7);
  assert.equal(offers.length, 35);
  assert.equal(new Set(offers.map((offer) => offer.id)).size, offers.length);

  const priceRatios = new Set();
  for (const plant of plants) {
    const listings = offers.filter((offer) => offer.plant.id === plant.id);
    assert.ok(
      new Set(listings.map((offer) => offer.supplier.quoteGrams)).size > 1,
    );
    assert.ok(new Set(listings.map((offer) => offer.origin)).size > 1);
    const rates = listings.map(
      (offer) => (offer.cents * 10) / offer.supplier.quoteGrams,
    );
    assert.equal(new Set(rates).size, listings.length);
    assert.ok(rates.every((dollarsPerKg) => dollarsPerKg % 10 === 0));
    for (const offer of listings) {
      assert.ok(Number.isInteger(offer.stockGrams) && offer.stockGrams > 0);
      assert.equal(offer.stockGrams % 500, 0);
      assert.equal(offer.cents % 100, 0);
      assert.ok(offer.cents > 0 && ["Dry", "Raw"].includes(offer.form));
    }
    const [first, second] = listings;
    priceRatios.add((first.cents / second.cents).toFixed(2));
  }
  assert.ok(priceRatios.size > 1);
});

test("catalog and supplier pages link to detailed offers and local images", async () => {
  const server = await createSupplierServer();
  const { plants, offers } = await loadCatalog();
  const home = await request(server, "/");
  assert.equal(home.status, 200);
  assert.match(
    home.body,
    /name="application-name" content="Botanical Supplier Hub"/,
  );
  assert.match(home.body, /\/images\/sage-field\.webp/);

  const filter = await request(server, "/?q=matricaria");
  assert.match(filter.body, /1 result for/);
  const centella = await request(server, "/?q=centella");
  assert.match(centella.body, /href="\/botanicals\/centella"/);
  assert.match(filter.body, /German chamomile/);
  assert.doesNotMatch(filter.body, /Melissa officinalis/);

  for (const plant of plants) {
    const page = await request(server, `/botanicals/${plant.id}`);
    assert.equal(page.status, 200);
    assert.ok(page.body.includes(plant.botanical));
    const expectedOffers = offers.filter(
      (offer) => offer.plant.id === plant.id,
    );
    assert.equal(
      (page.body.match(/href="\/offers\//g) ?? []).length,
      expectedOffers.length,
    );

    const photo = await request(server, `/images/${plant.id}.webp`);
    assert.equal(photo.headers["Content-Type"], "image/webp");
    assert.equal(photo.body.toString("ascii", 8, 12), "WEBP");
  }

  for (const offer of offers) {
    const page = await request(server, `/offers/${offer.id}`);
    assert.equal(page.status, 200);
    assert.ok(page.body.includes(`$${offer.cents / 100} /`));
    const stock =
      offer.stockGrams < 1000
        ? `${offer.stockGrams} g`
        : `${offer.stockGrams / 1000} kg`;
    assert.ok(page.body.includes(`<dt>Stock</dt><dd>${stock}</dd>`));
    assert.ok(page.body.includes(offer.origin));
    assert.ok(page.body.includes(offer.form));
  }

  assert.match(
    (await request(server, "/suppliers")).body,
    /Alder Creek Botanicals/,
  );
  assert.match(
    (await request(server, "/suppliers/alder-creek")).body,
    /German chamomile/,
  );
  assert.match((await request(server, "/photo-credits")).body, /CC BY 4\.0/);

  const head = await request(server, "/", "HEAD");
  assert.equal(head.status, 200);
  assert.equal(head.body, undefined);
  for (const path of [
    "/api/offers",
    "/data/plants.csv",
    "/catalog.mjs",
    "/images/missing.webp",
  ]) {
    assert.equal((await request(server, path)).status, 404);
  }
});

test("origin and form filters preserve stock-limited sourcing options", async () => {
  const server = await createSupplierServer();
  const { offers } = await loadCatalog();
  const centella = offers.filter((offer) => offer.plant.id === "centella");
  const french = centella.filter((offer) => offer.origin === "France");
  assert.ok(
    french.length >= 2 && french.every((offer) => offer.stockGrams < 2000),
  );
  const byRate = french.toSorted(
    (left, right) =>
      left.cents / left.supplier.quoteGrams -
      right.cents / right.supplier.quoteGrams,
  );
  assert.ok(byRate[0].stockGrams + byRate[1].stockGrams >= 2000);
  assert.equal(byRate[0].form, byRate[1].form);
  for (const form of ["Dry", "Raw"]) {
    const page = await request(
      server,
      `/botanicals/centella?origin=France&form=${form}`,
    );
    for (const offer of centella) {
      assert.equal(
        page.body.includes(`href="/offers/${offer.id}"`),
        offer.form === form && offer.origin === "France",
      );
    }
    if (!french.some((offer) => offer.form === form))
      assert.match(page.body, /No matching offers/);
  }
});

function request(server, url, method = "GET") {
  return new Promise((resolve) => {
    let status;
    let headers;
    server.emit(
      "request",
      { url, method },
      {
        writeHead(code, fields) {
          status = code;
          headers = fields;
          return this;
        },
        end(body) {
          resolve({ status, headers, body });
        },
      },
    );
  });
}
