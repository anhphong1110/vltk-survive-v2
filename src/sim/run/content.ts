import {
  registerZone12Content,
  registerZone34Content,
} from "../enemies/register.ts";
import { createSimContent, type SimContent } from "../registries.ts";
import {
  registerHuyenLoiSkills,
  registerLietHoaSkills,
} from "../skills/register.ts";

export function createGameContent(): SimContent {
  const content = createSimContent();
  registerHuyenLoiSkills(content.skills);
  registerLietHoaSkills(content.skills);
  registerZone12Content(content);
  registerZone34Content(content);
  return content;
}
