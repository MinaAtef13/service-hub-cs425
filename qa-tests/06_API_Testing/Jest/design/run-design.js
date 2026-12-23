const { messageOf } = require("../helpers");

// Runs a table of EP/BVA design cases. One row is one test.
// Row: id, technique (EP or BVA), input, partition, value, expected, send() -> { response, data }, status, message?, check?(data)
function runDesign(title, rows) {
  describe(title, () => {
    test.each(rows.map((row) => [`${row.id} - ${row.technique}: ${row.input} - ${row.partition}`, row]))("%s", async (_name, row) => {
      const { response, data } = await row.send();

      expect(response.status).toBe(row.status);
      if (row.message) expect(messageOf(data)).toContain(row.message);
      if (row.check) row.check(data);
    });
  });
}

module.exports = { runDesign };
