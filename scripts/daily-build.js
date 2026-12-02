import { readFileSync, writeFileSync } from "atomically";
import { PlaywrightCrawler } from "crawlee";
import { identity, last, mapValues, noop, round, sum, union } from "es-toolkit";
import { size } from "es-toolkit/compat";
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
  uniq,
} from "es-toolkit/fp";
import { reduce } from "es-toolkit/fp/iterator";
import fg from "fast-glob";
import json2md from "json2md";
import { Duration } from "luxon";
import path from "node:path";
import * as valibot from "valibot";
import build from "./_build.js";
import {
  formatDate,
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
  NON_EMPTY_STRING_SCHEMA,
} from "./schema.js";

const prizeLabels = valibot.parse(
  valibot.record(
    valibot.picklist(union(PRIZE_ORDER, PRIZE_ORDER_NORTH)),
    NON_EMPTY_STRING_SCHEMA,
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

{
  const playwrightCrawler = new PlaywrightCrawler(
    withDefaultPlaywrightCrawlerOptions({
      requestHandler: build,
    }),
  );

  await playwrightCrawler.run(build.requests);
}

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
  const formatFrequency = (a, b, unit = "lượt") => {
    const label = `${prettyNum(a)} ${unit}`;
    const c = a / b;

    if (a && b) return `${label} (${round(c * 100, c < 0.1 ? 2 : 1)}%)`;

    return label;
  };

  let dates = [];

  forEachRegion(({ data }) => {
    dates = pipe(data, Object.keys, (a) => union(a, dates));
  });

  dates = dates.sort((a, b) => parseDate(a) - parseDate(b));

  const numbersByRegion = {};

  forEachRegion(({ region, data }) => {
    numbersByRegion[region] = pipe(
      data,
      Object.values,
      flatMapDeep((a) => a.map(({ prizes }) => Object.values(prizes))),
      (a) => [...(numbersByRegion[region] ?? []), ...a],
    );
  });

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

    const totalFrequency = pipe(data, Object.values, sum);

    content1 = json2md([
      {
        table: {
          headers: ["Độ dài", "Các số xuất hiện nhiều nhất", ""],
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
            map(([a, b]) => [
              a,
              pipe(b, Object.keys, inlineCode),
              formatFrequency(Object.values(b)[0], totalFrequency),
            ]),
          ),
        },
      },
    ]);
  }

  const frequencyByRegion = mapValues(numbersByRegion, (a) =>
    pipe(a, countBy(identity)),
  );

  const data3_1 = mapValues(numbersByRegion, (a) =>
    pipe(
      a,
      groupBy((a) => (a % 2 ? "odd" : "even")),
      (a) => mapValues(a, size),
    ),
  );

  const data3_2 = pipe(
    data3_1,
    Object.values,
    reduce(
      (a, b) => ({
        even: a.even + b.even,
        odd: a.odd + b.odd,
      }),
      {
        even: 0,
        odd: 0,
      },
    ),
  );

  const data3_3 = sum(Object.values(data3_2));

  const totalFrequencyByRegion = mapValues(frequencyByRegion, (a) =>
    pipe(a, Object.values, sum),
  );

  const totalFrequency = pipe(totalFrequencyByRegion, Object.values, sum);

  const rowCount = pipe(
    frequencyByRegion,
    Object.values,
    flatMapDeep(Object.keys),
    uniq(),
    size,
  );

  const maxRows = Math.min(1000, rowCount);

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
        blockquote: `Cập nhật lần cuối: ${formatDate()}`,
      },
      {
        h1: "Tần suất",
      },
      {
        blockquote: `Thống kê từ ngày ${formatDate(dates[0])}`,
      },
      {
        blockquote: `${prettyNum(dates.length)} ngày (${Duration.fromObject({
          days: dates.length,
        })
          .shiftTo("years", "months", "days")
          .reconfigure({
            locale: LOCALE,
          })
          .toHuman({
            showZeros: false,
          })})`,
      },
      {
        table: {
          headers: ["", "Chẵn", "Lẻ", "Tổng"],
          rows: [
            ...pipe(
              data3_1,
              Object.entries,
              map(([a, b]) => {
                const total = pipe(b, Object.values, sum);

                return [
                  REGIONS[a].label,
                  formatFrequency(b.even, total),
                  formatFrequency(b.odd, total),
                  formatFrequency(total, data3_3),
                ];
              }),
            ),
            [
              "Tổng",
              formatFrequency(data3_2.even, data3_3),
              formatFrequency(data3_2.odd, data3_3),
              formatFrequency(data3_3),
            ],
          ],
        },
      },
      content1,
      {
        table: {
          headers: [
            `${prettyNum(maxRows)}/${prettyNum(rowCount)} số`,
            ...pipe(
              frequencyByRegion,
              Object.keys,
              map((a) => REGIONS[a].label),
            ),
            "Tổng",
          ],
          rows: pipe(
            frequencyByRegion,
            Object.values,
            map(Object.keys),
            (a) => union(...a),
            map((a) => [
              a,
              ...pipe(
                frequencyByRegion,
                Object.keys,
                map((b) =>
                  formatFrequency(
                    frequencyByRegion[b][a] ?? 0,
                    totalFrequencyByRegion[b],
                  ),
                ),
              ),
              formatFrequency(
                pipe(
                  frequencyByRegion,
                  Object.keys,
                  map((b) => frequencyByRegion[b][a] ?? 0),
                  sum,
                ),
                totalFrequency,
              ),
            ]),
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
          ),
        },
      },
    ]),
  );
}
