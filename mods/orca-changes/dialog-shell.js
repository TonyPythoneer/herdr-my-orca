import { themeColor } from "./theme-color.js";
import { div } from "gpui-kit";
import { v_flex } from "gpui-base";
import { window } from "herdr";

                                                
const windowValue = () => window;
const windowHandle = () => windowValue();
const dialogShell = (t, width, title) => v_flex().w(width).p(16).gap(12).rounded(8).bg(themeColor(t.popover)).border_1().border_color(themeColor(t.border)).child(div().text_size(13).font_weight(500).text_color(themeColor(t.foreground)).child(title));

export { dialogShell, windowHandle, windowValue };
