import { image, svg, type NativeElement } from "gpui-kit";
import { h_flex } from "gpui-base";
import { avatarFile } from "../../services/projects/project.js";

const REPO_BADGE_COLOR = "#737373";

export function repoMark(size: number, avatarUrl: string | null): NativeElement {
  const file = avatarFile(avatarUrl);
  return h_flex()
    .size(size)
    .flex_none()
    .items_center()
    .justify_center()
    .rounded(4)
    .overflow_hidden()
    .child(
      file
        ? image(file).size(size)
        : svg("mods/orca-assets/folder--orca-sidebar-projects.svg")
            .size(14)
            .text_color(REPO_BADGE_COLOR),
    );
}
