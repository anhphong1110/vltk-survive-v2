import process from "node:process";
import { findViolations } from "./metrics.ts";
import { parseOptions } from "./options.ts";
import { formatReport } from "./report.ts";
import { runBalance } from "./runner.ts";

const result = runBalance(parseOptions(process.argv.slice(2)));
const violations = findViolations(result);
console.log(formatReport(result, violations));
process.exitCode = violations.length > 0 ? 1 : 0;
