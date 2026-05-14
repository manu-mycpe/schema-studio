import type { FileBundle, Framework, Migration } from "../types";
import { generateRawSql } from "./raw-sql";
import { generateAlembic } from "./alembic";
import { generateFlyway } from "./flyway";
import { generatePrisma } from "./prisma";
import { generateDrizzle } from "./drizzle";

export function generate(
  framework: Framework,
  migration: Migration,
): FileBundle {
  switch (framework) {
    case "raw-sql":
      return generateRawSql(migration);
    case "alembic":
      return generateAlembic(migration);
    case "flyway":
      return generateFlyway(migration);
    case "prisma":
      return generatePrisma(migration);
    case "drizzle":
      return generateDrizzle(migration);
  }
}

export { generateRawSql, generateAlembic, generateFlyway, generatePrisma, generateDrizzle };
