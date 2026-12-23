// S3 - Ahmed Tamer - Module: Product Search
const { getJson, messageOf } = require("../../helpers");

const search = (query) => getJson(`/shop/public/products?${new URLSearchParams(query)}`);
const names = (data) => data.map((item) => item.name);

describe("S3 - Product Search API", () => {
  test("S3-API-01 - Search without filters returns the whole catalogue by name", async () => {
    const { response, data } = await search({});

    expect(response.status).toBe(200);
    expect(data).toHaveLength(8);
    expect(names(data)).toEqual([...names(data)].sort());
  });

  test("S3-API-02 - Keyword returns only matching products", async () => {
    const { response, data } = await search({ q: "webcam" });

    expect(response.status).toBe(200);
    expect(names(data)).toEqual(["Meeting Webcam"]);
  });

  test("S3-API-03 - Category filter returns only that category", async () => {
    const { response, data } = await search({ category: "books" });

    expect(response.status).toBe(200);
    expect(data).toHaveLength(2);
    expect(data.every((item) => item.category === "books")).toBe(true);
  });

  test("S3-API-04 - Price range includes both of its limits", async () => {
    const { response, data } = await search({ minPrice: 1500, maxPrice: 1850, sort: "price_asc" });

    expect(response.status).toBe(200);
    expect(data.map((item) => item.price)).toEqual([1500, 1850]);
  });

  test("S3-API-05 - Range one cent inside both prices returns nothing", async () => {
    const { response, data } = await search({ minPrice: 1851, maxPrice: 2498 });

    expect(response.status).toBe(200);
    expect(data).toEqual([]);
  });

  test("S3-API-06 - Keyword of 100 characters is accepted (at the maximum)", async () => {
    const { response, data } = await search({ q: "q".repeat(100) });

    expect(response.status).toBe(200);
    expect(data).toEqual([]);
  });

  test("S3-API-07 - Keyword of 101 characters is refused (just above the maximum)", async () => {
    const { response, data } = await search({ q: "q".repeat(101) });

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("q must be shorter than or equal to 100 characters");
  });

  test("S3-API-08 - Minimum price of -1 is refused (just below 0)", async () => {
    const { response, data } = await search({ minPrice: -1 });

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("minPrice must not be less than 0");
  });

  test("S3-API-09 - Minimum price of 0 is accepted (at the minimum)", async () => {
    const { response, data } = await search({ minPrice: 0, sort: "price_desc" });

    expect(response.status).toBe(200);
    expect(data).toHaveLength(8);
    expect(data[0].name).toBe("Mechanical Keyboard");
  });

  test("S3-API-10 - Unknown sort order is refused", async () => {
    const { response, data } = await search({ sort: "newest" });

    expect(response.status).toBe(400);
    expect(messageOf(data)).toContain("sort must be one of the following values");
  });
});
