import * as valibot from "valibot";
import { PRIZE_ORDER, PRIZE_ORDER_NORTH } from "./misc.js";

const lotteryResultsSchema = (schema, isNorth = false) =>
  nonEmptySchema(
    valibot.array(
      valibot.strictObject({
        province: NON_EMPTY_TRIMMED_STRING_SCHEMA,
        prizes: nonEmptySchema(
          valibot.record(
            valibot.picklist(isNorth ? PRIZE_ORDER_NORTH : PRIZE_ORDER),
            PRIZE_NUMBERS_SCHEMA,
          ),
        ),
        ...schema,
      }),
    ),
  );

export const nonEmptySchema = (schema) =>
  valibot.pipe(schema, valibot.nonEmpty(), valibot.minEntries(1));

export const NON_EMPTY_TRIMMED_STRING_SCHEMA = valibot.pipe(
  nonEmptySchema(valibot.string()),
  valibot.trimmed(),
);

export const PRIZE_NUMBERS_SCHEMA = valibot.pipe(
  nonEmptySchema(valibot.array(NON_EMPTY_TRIMMED_STRING_SCHEMA)),
  valibot.everyItem((a) => Number.isSafeInteger(+a) && a !== "0"),
);

export const LOTTERY_RESULTS_SCHEMA = lotteryResultsSchema({
  provinceCode: NON_EMPTY_TRIMMED_STRING_SCHEMA,
});

export const LOTTERY_RESULTS_NORTH_SCHEMA = lotteryResultsSchema(
  {
    specialPrizeSerialCode: valibot.optional(NON_EMPTY_TRIMMED_STRING_SCHEMA),
  },
  true,
);

export const DATA_SCHEMA = valibot.record(
  NON_EMPTY_TRIMMED_STRING_SCHEMA,
  LOTTERY_RESULTS_SCHEMA,
);

export const DATA_NORTH_SCHEMA = valibot.record(
  NON_EMPTY_TRIMMED_STRING_SCHEMA,
  LOTTERY_RESULTS_NORTH_SCHEMA,
);
