import { APP_PREFIX } from "@/settings/definitions/app";
import layout from "@/app/layouts/main.herdr";
import type { LayoutConfigNode } from "@/settings/layouts/layout-schema";

export const MAIN_LAYOUT_FILE_NAME = APP_PREFIX;
export const MAIN_LAYOUT = layout as unknown as LayoutConfigNode;
