import { readFileSync, writeFileSync } from "atomically";
import { mapKeys, mapValues } from "es-toolkit";
import { castArray } from "es-toolkit/compat";
import { compact, find, map, pipe } from "es-toolkit/fp";
import fs from "node:fs";
import path from "node:path";
import * as valibot from "valibot";
import { formatDate, isNorth, parseDate, REGIONS, stringify } from "./misc.js";
import {
  DATA_NORTH_SCHEMA,
  DATA_SCHEMA,
  LOTTERY_RESULTS_NORTH_SCHEMA,
  LOTTERY_RESULTS_SCHEMA,
} from "./schema.js";

export default Object.assign(
  async ({ request, page }) => {
    const _isNorth = isNorth(request.userData.region);

    for (const boxKqxsLocator of await page.locator(".box_kqxs").all()) {
      const loaiveContentLocator = boxKqxsLocator.locator(".loaive_content");

      const title = (
        await boxKqxsLocator.locator(".top .title").textContent()
      ).trim();

      console.log(title);

      const date = parseDate(title.split(" - ")[1]);

      await boxKqxsLocator.locator(".giaiSo").first().waitFor();

      const dir = path.join(
        request.userData.region,
        String(date.getFullYear()),
      );

      fs.mkdirSync(dir, {
        recursive: true,
      });

      const dataPath = path.join(dir, "data.json");

      let data = {};

      if (fs.existsSync(dataPath)) {
        const _data = readFileSync(dataPath);

        if (_data.length)
          data = pipe(_data, JSON.parse, (a) =>
            valibot.parse(_isNorth ? DATA_NORTH_SCHEMA : DATA_SCHEMA, a),
          );
      }

      const _data = pipe(
        _isNorth
          ? {
              ...(await boxKqxsLocator
                .locator("table.box_kqxs_content")
                .evaluate((a) => ({
                  prizes: Array.from(a.querySelectorAll("tr")).reduce(
                    (a, b) => {
                      b = b.querySelector("td:nth-of-type(2)");

                      a[b.className] = Array.from(
                        b.querySelectorAll(".giaiSo"),
                        (a) => a.getAttribute("data"),
                      );

                      return a;
                    },
                    {},
                  ),
                }))),
              specialPrizeSerialCode: (await loaiveContentLocator.count())
                ? (await loaiveContentLocator.textContent()).trim()
                : undefined,
              province: title // ?
                .split("KẾT QUẢ XỔ SỐ ")[1]
                .split(" - ")[0]
                .trim(),
            }
          : await boxKqxsLocator.locator("table.rightcl").evaluateAll((a) =>
              a.map((a) => ({
                province: a.querySelector("td.tinh").textContent.trim(),
                provinceCode: a.querySelector("td.matinh").textContent.trim(),
                prizes: Array.from(
                  a.querySelectorAll("td[class^=giai]"),
                ).reduce((a, b) => {
                  a[b.className] = Array.from(
                    b.querySelectorAll(".giaiSo"),
                    (a) => a.getAttribute("data"),
                  );

                  return a;
                }, {}),
              })),
            ),
        (a) =>
          pipe(
            a,
            castArray,
            map((a) =>
              mapValues(a, (a, b) => {
                if (b === "prizes")
                  return pipe(
                    a,
                    (a) =>
                      mapKeys(a, (...[, a]) =>
                        pipe(
                          a,
                          (a) => a.split(" "),
                          find((a) => a.includes("giai")),
                          (a) => a.split("giai")[1],
                        ),
                      ),
                    (a) =>
                      mapValues(a, (a) =>
                        pipe(
                          a,
                          map((a) => a.trim()),
                          compact(),
                        ),
                      ),
                  );

                return a;
              }),
            ),
          ),
        (a) =>
          valibot.safeParse(
            _isNorth ? LOTTERY_RESULTS_NORTH_SCHEMA : LOTTERY_RESULTS_SCHEMA,
            a,
          ),
      );

      if (!_data.success) continue;

      data[formatDate(date, false)] = _data.output;

      writeFileSync(dataPath, stringify.date(data));

      writeFileSync(
        path.join(dir, "meta.json"),
        stringify({
          title: `Kết quả xổ số ${REGIONS[request.userData.region].label} (${date.getFullYear()})`,
        }),
      );
    }
  },
  {
    paginationLinksSelector: "ul.pagenav li a",
    requests: pipe(
      REGIONS,
      Object.entries,
      map(([a, b]) => ({
        url: b.url,
        userData: {
          region: a,
        },
      })),
    ),
  },
);
