import type { Rule } from "../types";
import { missingPkRule } from "./missing-pk";
import { orphanTableRule } from "./orphan-table";
import { unindexedFkRule } from "./unindexed-fk";
import { impliedFkRule } from "./implied-fk";
import { fkTypeMismatchRule } from "./fk-type-mismatch";
import { wideTableRule } from "./wide-table";
import { inconsistentNamingRule } from "./inconsistent-naming";
import { missingTimestampsRule } from "./missing-timestamps";
import { nullableFkRule } from "./nullable-fk";
import { duplicateColumnsRule } from "./duplicate-columns";

export const rules: Rule[] = [
  missingPkRule,
  orphanTableRule,
  unindexedFkRule,
  impliedFkRule,
  fkTypeMismatchRule,
  wideTableRule,
  inconsistentNamingRule,
  missingTimestampsRule,
  nullableFkRule,
  duplicateColumnsRule,
];
