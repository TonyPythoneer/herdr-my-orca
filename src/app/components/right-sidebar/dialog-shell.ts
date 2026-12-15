import type { Window as GpuiWindow } from "gpui-kit";
import { window as herdrWindow } from "herdr";

export const windowValue = (): unknown => herdrWindow;
export const windowHandle = (): GpuiWindow => windowValue() as GpuiWindow;
