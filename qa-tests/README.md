# Tests of ServiceHub (CS442)

320 test cases for 8 modules. Every module has 10 cases for each tool. A case has the same ID everywhere, for example `S3-SEL-07`.

| Module | Folder | Cases |
|---|---|---|
| Login | S1 | 01 to 10 |
| Payment and refunds | S1 | 11 to 20 |
| Content Management (documents) | S2 | 01 to 10 |
| Chat | S2 | 11 to 20 |
| Product Search | S3 | 01 to 10 |
| Cart and Checkout | S3 | 11 to 20 |
| User Profile | S4 | 01 to 10 |
| Social Features | S4 | 11 to 20 |

## Start the application

Needs Node.js 18 or later (20.11 or later for the start script), Chrome, and MongoDB on 127.0.0.1:27017.

```
npm ci
node qa-tests/start-servicehub.mjs --build
```

Later starts do not need `--build`. A plain `npm run build` is not enough: the website keeps the address of the API from the moment it is built.

## Run the tests

| Tool | Command |
|---|---|
| Selenium | `cd qa-tests/05_Selenium`, `npm ci`, `npm test` |
| Selenium, one module | `npm run test:search`, `test:checkout`, `test:payment`, `test:login`, `test:documents`, `test:chat`, `test:profile`, `test:community` |
| Jest, with the EP and BVA cases (`Sn-EPB-nn`) | `cd qa-tests/06_API_Testing/Jest`, `npm ci`, `npm test` |
| Postman | `npm run postman` in the Jest folder, or import the two files of `Postman_Collections` |
| Security | `npm run test:security` in the Jest folder |
| Katalon | open `qa-tests/04_Katalon/ServiceHub` in Katalon Studio and run the suite "All students" |
| JMeter | `jmeter -n -t qa-tests/07_Bonus/JMeter/servicehub-load.jmx -l results.csv` |

## Marketplace tests

They need the sample data, which uses its own databases (`servicehub_demo_...`):

```
node qa-tests/start-servicehub.mjs --build --demo
```

| Tests | Command |
|---|---|
| 60 API cases (`PLT-API-nn`) | `npm run test:platform` in the Jest folder |
| 12 browser journeys (`PLT-SEL-nn`) | `node qa-tests/08_Platform/platform-browser.js`, after `npm ci` in `05_Selenium` |

Start the 320 module cases **without** `--demo`: they expect the first 8 products.

## Defects

The CS442 test run of 2026-12-23 on `qa/missing-features` found six defects. All of them are fixed on `main`, so these cases pass there now:
S2-SEL-10, S2-EPB-03, S4-EPB-03, S2-API-20, S4-EPB-07 and SEC-20. The lists in `features/` show the results of that first run.
