const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const total = document.querySelector("#quote-total");
const selections = [];

function displayLine(grams, cents) {
  const weight = grams < 1000 ? `${grams} g` : `${grams / 1000} kg`;
  return `${weight} · ${usd.format(cents / 100)}`;
}

for (const row of document.querySelectorAll(".quote-line")) {
  const stock = Number(row.dataset.stock);
  const price = Number(row.dataset.price);
  const unit = Number(row.dataset.unit);
  const add = row.querySelector("[data-add]");
  const remove = row.querySelector("[data-remove]");
  const output = row.querySelector("output");
  const line = { grams: 0, cents: 0 };
  selections.push(line);

  function changeQuantity(step) {
    const grams = line.grams + step;
    if (grams < 0 || grams > stock) return;
    const discount = Math.min(5, Math.max(0, grams / 100 - 1));
    line.grams = grams;
    line.cents = Math.round((price * grams * (100 - discount)) / (unit * 100));
    output.value =
      displayLine(grams, line.cents) + (discount ? ` · ${discount}% off` : "");
    remove.disabled = grams === 0;
    add.disabled = grams + 100 > stock;

    let totalGrams = 0;
    let totalCents = 0;
    for (const selection of selections) {
      totalGrams += selection.grams;
      totalCents += selection.cents;
    }
    total.value = displayLine(totalGrams, totalCents);
  }

  add.addEventListener("click", () => changeQuantity(100));
  remove.addEventListener("click", () => changeQuantity(-100));
}
