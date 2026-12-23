// EP/BVA design cases of S3. The cases are written as a table in design/S3.js.
const { runDesign } = require("../../design/run-design");

for (const [module, cases] of Object.entries(require("../../design/S3"))) {
  runDesign(`S3 - ${module} - EP and BVA`, cases);
}
