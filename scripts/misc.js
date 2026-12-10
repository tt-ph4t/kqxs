import { delay, isString, mapValues, sortKeys, toMerged } from "es-toolkit";
import { castArray } from "es-toolkit/compat";
import { flow, join, map, pipe } from "es-toolkit/fp";
import { Duration } from "luxon";
import { chromium } from "patchright";
import _prettyNum from "pretty-num";

const northKey = "mien-bac";

export const BASE_URL = "https://www.minhngoc.net.vn";

export const REGIONS = mapValues(
  {
    "mien-nam": {
      label: "Miền Nam",
      url: `${BASE_URL}/ket-qua-xo-so/mien-nam`,
    },
    "mien-trung": {
      label: "Miền Trung",
      url: `${BASE_URL}/ket-qua-xo-so/mien-trung`,
    },
    [northKey]: {
      label: "Miền Bắc",
      url: `${BASE_URL}/kqxs/mien-bac`,
    },
  },
  ({ url, ...rest }) => ({
    url: `${url}.html`,
    ...rest,
  }),
);

export const isNorth = (value) => value === northKey;

export const LOCALE = "vi-VN";

export const SPECIAL_PRIZE_KEY = "db";

export const PRIZE_ORDER = [8, 7, 6, 5, 4, 3, 2, 1, SPECIAL_PRIZE_KEY].map(
  String,
);

export const PRIZE_ORDER_NORTH = [SPECIAL_PRIZE_KEY, 1, 2, 3, 4, 5, 6, 7].map(
  String,
);

export const prettyNum = (value, ...options) =>
  _prettyNum(value, {
    thousandsSeparator: " ",
    ...options,
  });

export const formatDate = (date = new Date(), weekday = true) => {
  if (isString(date)) date = parseDate(date);

  const _date = `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;

  if (weekday)
    return `${_date} (${date.toLocaleDateString(LOCALE, {
      weekday: "long",
    })})`;

  return _date;
};

export const parseDate = (value, separator = "/") =>
  pipe(
    value,
    (a) => a.split(separator),
    map(Number),
    ([date, month, year]) => new Date(year, month - 1, date),
  );

export const withDefaultPlaywrightCrawlerOptions = (options) =>
  toMerged(options, {
    launchContext: {
      launcher: chromium,
      launchOptions: {
        args: ["--ignore-certificate-errors"],
      },
    },
    preNavigationHooks: [
      async () => {
        await delay(1000);
      },
    ],
  });

export const stringify = Object.assign(flow(sortKeys, JSON.stringify), {
  date: (a) =>
    pipe(
      a,
      (a) => sortKeys(a, (a, b) => parseDate(b) - parseDate(a)),
      JSON.stringify,
    ),
});

export const inlineCode = (value) =>
  pipe(
    value,
    castArray,
    map((a) => `\`${a}\``),
    join(" "),
  );

export const formatDays = (days) => {
  const duration = Duration.fromObject({
    days,
  })
    .shiftTo("years", "months", "days")
    .reconfigure({
      locale: LOCALE,
    });

  return `${prettyNum(days)} ngày${
    duration.months
      ? ` (${duration.toHuman({
          showZeros: false,
        })})`
      : ""
  }`;
};
