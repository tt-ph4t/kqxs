import * as valibot from "valibot";
import { PRIZE_ORDER, PRIZE_ORDER_NORTH } from "./misc.js";

export const nonEmptySchema = (schema) =>
  valibot.pipe(schema, valibot.nonEmpty(), valibot.minEntries(1));

export const NON_EMPTY_STRING_SCHEMA = nonEmptySchema(valibot.string());

export const PRIZE_NUMBERS_SCHEMA = valibot.pipe(
  nonEmptySchema(valibot.array(NON_EMPTY_STRING_SCHEMA)),
  valibot.everyItem((a) => Number.isSafeInteger(+a) && a !== "0"),
);

export const LOTTERY_RESULTS_SCHEMA = nonEmptySchema(
  valibot.array(
    valibot.strictObject({
      province: NON_EMPTY_STRING_SCHEMA,
      provinceCode: NON_EMPTY_STRING_SCHEMA,
      prizes: nonEmptySchema(
        valibot.record(valibot.picklist(PRIZE_ORDER), PRIZE_NUMBERS_SCHEMA),
      ),
    }),
  ),
);

export const LOTTERY_RESULTS_NORTH_SCHEMA = nonEmptySchema(
  valibot.array(
    valibot.strictObject({
      province: NON_EMPTY_STRING_SCHEMA,
      specialPrizeSerialCode: valibot.optional(NON_EMPTY_STRING_SCHEMA),
      prizes: nonEmptySchema(
        valibot.record(
          valibot.picklist(PRIZE_ORDER_NORTH),
          PRIZE_NUMBERS_SCHEMA,
        ),
      ),
    }),
  ),
);

export const DATA_SCHEMA = valibot.record(
  NON_EMPTY_STRING_SCHEMA,
  LOTTERY_RESULTS_SCHEMA,
);

export const DATA_NORTH_SCHEMA = valibot.record(
  NON_EMPTY_STRING_SCHEMA,
  LOTTERY_RESULTS_NORTH_SCHEMA,
);
