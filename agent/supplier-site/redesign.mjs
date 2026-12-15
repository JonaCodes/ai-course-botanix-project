/**
 * Same catalog data as pages.mjs, drawn with a different layout.
 * Plant cards are articles, and each offer is an article.vendor inside
 * section.vendor-board. The stock, price, and pack size sit on div.buy-box
 * as data-grams, data-cents, and data-pack. The original quote-line markup is absent.
 */
export function renderRedesignPage(path, params, { plants, offers }) {
  const page = (title, content, status = 200) => ({
    status,
    html: layout(title, content),
  });
  if (path === "/") return page("Herb desk", home(plants, offers, params));
  const [section, id, ...rest] = path.slice(1).split("/");
  if (rest.length === 0 && section === "botanicals") {
    const plant = plants.find((item) => item.id === id);
    if (plant) return page(plant.name, plantPage(plant, offers, params));
  }
  if (rest.length === 0 && section === "offers") {
    const offer = offers.find((item) => item.id === id);
    if (offer) return page(offer.supplier.name, offerPage(offer));
  }
  return page("Missing page", `<p class="missing">This page is not on the herb desk.</p>`, 404);
}

function layout(title, content) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(title)} | Herb desk</title>
  <link rel="stylesheet" href="/redesign.css">
</head>
<body>
  <header class="bar">
    <a href="/">Herb desk</a>
    <span>Same catalog, new layout</span>
  </header>
  <main>${content}</main>
</body>
</html>`;
}

function home(plants, offers, params) {
  const query = (params.get("q") ?? "").trim().slice(0, 100);
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  const visible = plants.filter((plant) =>
    terms.every((term) => `${plant.name} ${plant.botanical}`.toLowerCase().includes(term)),
  );
  const countLabel = `${visible.length} result${visible.length === 1 ? "" : "s"}`;
  return `
    <form class="finder" action="/">
      <input type="search" name="q" value="${escapeHtml(query)}" placeholder="Find a herb">
      <button type="submit">Find</button>
    </form>
    ${query ? `<p class="tally">${countLabel} for “${escapeHtml(query)}”</p>` : ""}
    <div class="herb-list">
      ${visible.map((plant) => herbCard(plant, offers.filter((offer) => offer.plant.id === plant.id).length)).join("")}
    </div>`;
}

function herbCard(plant, offerCount) {
  return `<article class="herb">
    <a href="/botanicals/${plant.id}">
      <img src="/images/${plant.id}.webp" alt="">
      <h2>${escapeHtml(plant.name)}</h2>
      <p class="latin">${escapeHtml(plant.botanical)}</p>
      <p>${offerCount} lots</p>
    </a>
  </article>`;
}

function plantPage(plant, offers, params) {
  const listings = offers.filter((offer) => offer.plant.id === plant.id);
  const form = params.get("form") || "";
  const origin = params.get("origin") || "";
  const matches = listings.filter(
    (offer) => (!form || offer.form === form) && (!origin || offer.origin === origin),
  );
  return `
    <h1>${escapeHtml(plant.name)}</h1>
    <p class="latin">${escapeHtml(plant.botanical)}</p>
    <form class="narrow" method="get" action="/botanicals/${plant.id}">
      ${choice("form", "Form", listings.map((offer) => offer.form), form)}
      ${choice("origin", "Origin", listings.map((offer) => offer.origin), origin)}
      <button type="submit">Show lots</button>
    </form>
    ${matches.length ? vendorBoard(matches) : "<p>No matching offers.</p>"}`;
}

function vendorBoard(offers) {
  return `<section class="vendor-board">${offers.map((offer) => `<article class="vendor">
      <h2>${escapeHtml(offer.supplier.name)}</h2>
      <p class="spec">${escapeHtml(offer.form)} · ${escapeHtml(offer.origin)}</p>
      <a href="/offers/${offer.id}">Open lot</a>
      ${figures(offer)}
    </article>`).join("")}</section>`;
}

function offerPage(offer) {
  return `
    <p><a href="/botanicals/${offer.plant.id}">${escapeHtml(offer.plant.name)}</a></p>
    <h1>${escapeHtml(offer.supplier.name)}</h1>
    <p class="spec">${escapeHtml(offer.form)} · ${escapeHtml(offer.origin)}</p>
    ${figures(offer)}`;
}

function figures(offer) {
  return `<div class="buy-box" data-grams="${offer.stockGrams}" data-cents="${offer.cents}" data-pack="${offer.supplier.quoteGrams}">
      <p class="asking">${packPrice(offer)}</p>
      <p class="on-hand">${weight(offer.stockGrams)} available</p>
    </div>`;
}

function packPrice(offer) {
  const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(offer.cents / 100);
  return `${dollars} for ${weight(offer.supplier.quoteGrams)}`;
}

function weight(grams) {
  return grams < 1000 ? `${grams} g` : `${grams / 1000} kg`;
}

function choice(name, label, values, selected) {
  const options = [...new Set(values)].sort().map(
    (value) => `<option${selected === value ? " selected" : ""}>${escapeHtml(value)}</option>`,
  );
  return `<label>${label} <select name="${name}"><option value="">Any</option>${options.join("")}</select></label>`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}
