// EP/BVA design cases of S1. The cases are written as a table in design/S1.js.
const { runDesign } = require("../../design/run-design");

for (const [module, cases] of Object.entries(require("../../design/S1"))) {
  runDesign(`S1 - ${module} - EP and BVA`, cases);
}
