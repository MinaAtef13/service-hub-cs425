// EP/BVA design cases of S4. The cases are written as a table in design/S4.js.
const { runDesign } = require("../../design/run-design");

for (const [module, cases] of Object.entries(require("../../design/S4"))) {
  runDesign(`S4 - ${module} - EP and BVA`, cases);
}
