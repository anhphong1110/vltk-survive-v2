import {
  registerZone12Content,
  registerZone34Content,
} from "../enemies/register.ts";
import { createSimContent, type SimContent } from "../registries.ts";
import { registerHuyenLoiSkills } from "../skills/register.ts";

export function createHuyenLoiContent(): SimContent {
  const content = createSimContent();
  registerHuyenLoiSkills(content.skills);
  registerZone12Content(content);
  registerZone34Content(content);
  return content;
}
