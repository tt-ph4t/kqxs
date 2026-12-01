import * as valibot from "valibot";
import { PRIZE_ORDER, PRIZE_ORDER_NORTH } from "./misc.js";

export const nonEmptyArraySchema = (schema) =>
  valibot.pipe(schema, valibot.minLength(1));

export const NON_EMPTY_STRING_SCHEMA = valibot.pipe(
  valibot.string(),
  valibot.minLength(1),
);

export const LOTTERY_RESULTS_SCHEMA = nonEmptyArraySchema(
  valibot.array(
    valibot.strictObject({
      province: NON_EMPTY_STRING_SCHEMA,
      provinceCode: NON_EMPTY_STRING_SCHEMA,
      prizes: valibot.record(
        valibot.picklist(PRIZE_ORDER),
        valibot.array(NON_EMPTY_STRING_SCHEMA),
      ),
    }),
  ),
);

export const LOTTERY_RESULTS_NORTH_SCHEMA = nonEmptyArraySchema(
  valibot.array(
    valibot.strictObject({
      province: NON_EMPTY_STRING_SCHEMA,
      specialPrizeSerialCode: NON_EMPTY_STRING_SCHEMA,
      prizes: valibot.record(
        valibot.picklist(PRIZE_ORDER_NORTH),
        valibot.array(NON_EMPTY_STRING_SCHEMA),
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
