import { readFileSync, writeFileSync } from "atomically";
import { PlaywrightCrawler } from "crawlee";
import { identity, last, mapValues, noop, round, sum } from "es-toolkit";
import { castArray, size } from "es-toolkit/compat";
import {
  countBy,
  filter,
  flatMapDeep,
  flattenDeep,
  forEach,
  groupBy,
  map,
  pipe,
  take,
  union,
  uniq,
} from "es-toolkit/fp";
import { reduce } from "es-toolkit/fp/iterator";
import fg from "fast-glob";
import json2md from "json2md";
import path from "node:path";
import * as valibot from "valibot";
import build from "./_build.js";
import {
  formatDate,
  formatDays,
  inlineCode,
  isNorth,
  LOCALE,
  parseDate,
  prettyNum,
  PRIZE_ORDER,
  PRIZE_ORDER_NORTH,
  REGIONS,
  SPECIAL_PRIZE_KEY,
  withDefaultPlaywrightCrawlerOptions,
} from "./misc.js";
import {
  DATA_NORTH_SCHEMA,
  DATA_SCHEMA,
  NON_EMPTY_TRIMMED_STRING_SCHEMA,
} from "./schema.js";

const now = new Date();

const prizeLabels = valibot.parse(
  valibot.record(
    pipe(PRIZE_ORDER, union(PRIZE_ORDER_NORTH), valibot.picklist),
    NON_EMPTY_TRIMMED_STRING_SCHEMA,
  ),
  {
    8: "Giải tám",
    7: "Giải bảy",
    6: "Giải sáu",
    5: "Giải năm",
    4: "Giải tư",
    3: "Giải ba",
    2: "Giải nhì",
    1: "Giải nhất",
    [SPECIAL_PRIZE_KEY]: "Giải Đặc Biệt",
  },
);

const forEachRegion = (fn = noop) => {
  pipe(
    "**/data.json",
    fg.sync,
    filter((a) =>
      Object.keys(REGIONS).some((region) => a.startsWith(`${region}/`)),
    ),
    forEach((a) => {
      const parsedPath = path.posix.parse(a);
      const region = pipe(parsedPath.dir, path.dirname);
      const _isNorth = isNorth(region);

      fn({
        data: pipe(a, readFileSync, JSON.parse, (a) =>
          valibot.parse(_isNorth ? DATA_NORTH_SCHEMA : DATA_SCHEMA, a),
        ),
        meta: pipe(
          path.join(parsedPath.dir, "meta.json"),
          readFileSync,
          JSON.parse,
        ),
        dir: parsedPath.dir,
        region,
        isNorth: _isNorth,
      });
    }),
  );
};

await new PlaywrightCrawler(
  withDefaultPlaywrightCrawlerOptions({
    async requestHandler({ request, page, enqueueLinks }) {
      await build({
        request,
        page,
      });

      if (request.userData.isFirstCrawl) {
        const href = await page
          .locator(build.paginationLinksSelector)
          .nth(3)
          .getAttribute("href");

        if (href)
          await enqueueLinks({
            urls: [href],
            userData: {
              ...request.userData,
              isFirstCrawl: false,
            },
          });
      }
    },
  }),
).run(
  build.requests.map(({ userData, ...rest }) => ({
    userData: {
      ...userData,
      isFirstCrawl: true,
    },
    ...rest,
  })),
);

forEachRegion(({ data, meta, dir, isNorth }) => {
  writeFileSync(
    path.join(dir, "readme.md"),
    json2md([
      {
        h1: meta.title,
      },
      pipe(
        data,
        Object.entries,
        groupBy(([a]) => parseDate(a).getMonth() + 1),
        (a) =>
          mapValues(a, (a) =>
            a.sort(([a], [b]) => parseDate(b) - parseDate(a)),
          ),
        Object.entries,
        (a) => a.sort(([a], [b]) => Number(b) - Number(a)),
        map(([a, b]) => [
          {
            h2: `Tháng ${a}`,
          },
          b.map(([a, b]) => [
            {
              table: {
                headers: [
                  formatDate(a),
                  ...b.map(
                    isNorth
                      ? ({ province, specialPrizeSerialCode }) =>
                          `${province} ${specialPrizeSerialCode ? `(${specialPrizeSerialCode})` : ""}`
                      : ({ province, provinceCode }) =>
                          `${province} (${provinceCode})`,
                  ),
                ],
                rows: (isNorth ? PRIZE_ORDER_NORTH : PRIZE_ORDER).map(
                  (prize) => [
                    prizeLabels[prize],
                    ...b.map(({ prizes }) => inlineCode(prizes[prize])),
                  ],
                ),
              },
            },
          ]),
        ]),
      ),
    ]),
  );
});

{
  const frequencyLabel = (a, b, unit = "lượt") => {
    const label = `${prettyNum(a)} ${unit}`;
    const c = a / b;

    if (0 && a && b) return `${label} (${round(c * 100, c < 0.01 ? 4 : 1)}%)`;

    return label;
  };

  let dates = [];

  {
    forEachRegion(({ data }) => {
      dates = pipe(data, Object.keys, union(dates));
    });

    dates = dates.sort((a, b) => parseDate(a) - parseDate(b));
  }

  const numbersByRegion = {};

  forEachRegion(({ region, data }) => {
    numbersByRegion[region] = pipe(
      data,
      Object.values,
      flatMapDeep((a) => a.map(({ prizes }) => Object.values(prizes))),
      (a) => [...(numbersByRegion[region] ?? []), ...a],
    );
  });

  const frequencyByRegion = mapValues(numbersByRegion, (a) =>
    pipe(a, countBy(identity)),
  );

  const totalFrequency = pipe(
    mapValues(frequencyByRegion, (a) => pipe(a, Object.values, sum)),
    Object.values,
    sum,
  );

  const frequencyTable = ({ name = "", data, rows = [identity] }) => {
    const totalFrequencyByRegion = mapValues(data, (a) =>
      pipe(a, Object.values, sum),
    );

    const _totalFrequency = pipe(totalFrequencyByRegion, Object.values, sum);

    return json2md([
      {
        table: {
          headers: [
            name,
            ...pipe(
              data,
              Object.keys,
              map((a) => REGIONS[a].label),
            ),
            "Tổng",
          ],
          rows: [
            ...pipe(
              data,
              Object.values,
              flatMapDeep(Object.keys),
              uniq(),
              map((a) => {
                const _data = pipe(
                  data,
                  Object.values,
                  map(({ [a]: b }) => b ?? 0),
                );

                return [
                  a,
                  ..._data.map((a) => frequencyLabel(a, totalFrequency)),
                  frequencyLabel(sum(_data), _totalFrequency),
                ];
              }),
              ...castArray(rows),
            ),
            [
              "Tổng",
              ...pipe(
                data,
                Object.keys,
                map((a) => totalFrequencyByRegion[a]),
                map((a) => frequencyLabel(a, _totalFrequency)),
              ),
              frequencyLabel(_totalFrequency),
            ],
          ],
        },
      },
    ]);
  };

  let content1;

  {
    const aaaaaaaaaaaaaaaa = (data, length) => {
      let max = -Infinity;
      let keys = [];

      for (const [a, b] of Object.entries(data)) {
        if (a.length !== length) continue;

        if (b > max) {
          max = b;
          keys = [a];
        } else if (b === max) keys.push(a);
      }

      return keys;
    };

    const data = pipe(
      numbersByRegion,
      Object.values,
      flattenDeep(),
      groupBy(identity),
      (a) => mapValues(a, size),
    );

    content1 = json2md([
      {
        table: {
          headers: ["Độ dài", "Các số xuất hiện nhiều nhất"],
          rows: pipe(
            data,
            Object.keys,
            map(size),
            uniq(),
            reduce((a, b) => {
              a[b] = pipe(
                data,
                (a) => aaaaaaaaaaaaaaaa(a, b),
                reduce((a, b) => {
                  a[b] = data[b];

                  return a;
                }, {}),
              );

              return a;
            }, {}),
            Object.entries,
            map(([a, b]) => [a, pipe(b, Object.keys, inlineCode)]),
          ),
        },
      },
    ]);
  }

  let content2;

  {
    const rowCount = pipe(
      frequencyByRegion,
      Object.values,
      flatMapDeep(Object.keys),
      uniq(),
      size,
    );

    const maxRows = Math.min(1000, rowCount);

    content2 = frequencyTable({
      name: `${prettyNum(maxRows)}/${prettyNum(rowCount)} số`,
      data: frequencyByRegion,
      rows: [
        (a) =>
          a.sort(
            (a, b) =>
              last(b).localeCompare(last(a), LOCALE, {
                numeric: true,
                sensitivity: "base",
              }) ||
              a[0].localeCompare(b[0], LOCALE, {
                numeric: true,
                sensitivity: "base",
              }),
          ),
        take(maxRows),
      ],
    });
  }

  let content3;

  {
    const data = pipe(
      [now.getDate(), now.getMonth() + 1, now.getFullYear()],
      map((a) => (a < 10 ? `0${a}` : a)),
      map(String),
    );

    content3 = pipe(
      numbersByRegion,
      (a) =>
        mapValues(a, (a) => {
          const key = Symbol();

          return pipe(
            a,
            groupBy((a) => {
              if (data.includes(a)) return a;

              return key;
            }),
            (a) => {
              delete a[key];

              return a;
            },
            (a) => mapValues(a, size),
          );
        }),
      (a) =>
        frequencyTable({
          name: formatDate(now),
          data: a,
          rows: (a) => a.sort(([a], [b]) => data.indexOf(a) - data.indexOf(b)),
        }),
    );
  }

  writeFileSync(
    "readme.md",
    json2md([
      {
        img: {
          source:
            "https://github.com/tt-ph4t/kqxs/actions/workflows/daily-build.yml/badge.svg",
        },
      },
      {
        blockquote: `Cập nhật lần cuối: ${formatDate(now)}`,
      },
      {
        h1: "Tần suất",
      },
      {
        blockquote: `Thống kê từ ngày ${formatDate(dates[0])}`,
      },
      {
        blockquote: formatDays(dates.length),
      },
      content1,
      pipe(
        numbersByRegion,
        (a) =>
          mapValues(a, (a) =>
            pipe(
              a,
              groupBy((a) => (a % 2 ? "Lẻ" : "Chẵn")),
              (a) => mapValues(a, size),
            ),
          ),
        (data) =>
          frequencyTable({
            data,
          }),
      ),
      content3,
      pipe(
        numbersByRegion,
        (a) =>
          mapValues(a, (a) =>
            a.reduce((a, b) => {
              [...b].forEach((c) => {
                a[c] = (a[c] ?? 0) + 1;
              });

              return a;
            }, {}),
          ),
        (data) =>
          frequencyTable({
            name: "Số",
            data,
          }),
      ),
      pipe(
        numbersByRegion,
        (a) =>
          mapValues(a, (a) =>
            pipe(
              a,
              groupBy(([a]) => a),
              (a) => mapValues(a, size),
            ),
          ),
        (data) =>
          frequencyTable({
            name: "Đầu",
            data,
          }),
      ),
      pipe(
        numbersByRegion,
        (a) =>
          mapValues(a, (a) =>
            pipe(
              a,
              groupBy((a) => last(a)),
              (a) => mapValues(a, size),
            ),
          ),
        (data) =>
          frequencyTable({
            name: "Đuôi",
            data,
          }),
      ),
      pipe(
        numbersByRegion,
        (a) => {
          const key = Symbol();

          return mapValues(a, (a) =>
            pipe(
              a,
              groupBy((a) => ([...a].every((b) => b === a[0]) ? a : key)),
              (a) => {
                delete a[key];

                return a;
              },
              (a) => mapValues(a, size),
            ),
          );
        },
        (data) =>
          frequencyTable({
            name: "Lặp",
            data,
          }),
      ),
      content2,
    ]),
  );
}
