# Agent: evaluate and improve

This project covers two tasks: comparing supplier prices per kilogram for plants that meet a buyer’s requirements, and checking the farm’s upcoming or overdue harvests.

For sourcing, recommend the lowest-cost combination that fills the requested weight, using each supplier’s available stock. Plants are sold by weight. Report the origin, form, quantity and cost from each supplier, plus the total. If the matching stock falls short, report the shortfall.

From this directory, use Node.js 24 or newer. Run `npm run init-setup` once to configure ChatGPT or Azure, then run `npm run dev` to open the [supplier hub](http://127.0.0.1:4173) and start Eve.

Run `npm run doctor` to check setup and browser availability. The harvest data and regeneration command are documented in [`data/README.md`](data/README.md).

The [harvest CSVs](data/README.md) use December 6, 2026 as their reference date. The supplier catalog uses the same plant names.
