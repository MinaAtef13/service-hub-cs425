// EP/BVA design cases of S2. The cases are written as a table in design/S2.js.
const { runDesign } = require("../../design/run-design");

for (const [module, cases] of Object.entries(require("../../design/S2"))) {
  runDesign(`S2 - ${module} - EP and BVA`, cases);
}
