import { Button, HoverCard, h_flex, v_flex } from "gpui-base";
import { div, svg, type Context, type NativeElement } from "gpui-kit";
import { window } from "herdr";
import {
  PRODUCT_ASSET__CIRCLE_ALERT_SVG,
  PRODUCT_ASSET__CIRCLE_CHECK_SVG,
  PRODUCT_ASSET__CIRCLE_HELP_SVG,
  PRODUCT_ASSET__CIRCLE_SLASH_SVG,
  PRODUCT_ASSET__CLOCK_SVG,
  PRODUCT_ASSET__COPY_SVG,
  PRODUCT_ASSET__EXTERNAL_LINK_SVG,
  PRODUCT_ASSET__GIT_MERGE_SVG,
  PRODUCT_ASSET__GIT_PULL_REQUEST_SVG,
  PRODUCT_ASSET__GIT_PULL_REQUEST_CLOSED_SVG,
  PRODUCT_ASSET__GIT_PULL_REQUEST_DRAFT_SVG,
  PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG,
} from "../../../config/definitions/product-assets.js";
import {
  SIDEBAR_PROJECTS__WORKSPACE_DETAILS_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_DETAILS_PORT_COPY_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_DETAILS_PORT_OPEN_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_DETAILS_REVIEW_ID_PREFIX,
} from "../../../config/definitions/ui-ids/sidebar-projects-ids.js";
import * as UI from "../../../config/ui-settings/left-sidebar-workspace-card.js";
import {
  addressForPort,
  copyPortAddress,
  openPortInBrowser,
  type Port,
} from "../../../services/workspace/ports.js";
import type { Review, SidebarTheme } from "./sidebar-projects-types.js";

type Details = {
  id: string;
  title: string;
  branch: string | null;
  repository?: string | null;
  review: Review | null;
  openReview(review: Review): void;
  ports: Port[];
};

export function workspaceDetailsHoverCard(
  trigger: NativeElement,
  details: Details,
  t: SidebarTheme,
): NativeElement {
  const { id, title, branch, review, ports } = details;
  if (!review && !ports.length && (!branch || branch === title)) return trigger;
  return HoverCard.new(`${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_ID_PREFIX}${id}`)
    .anchor("left_center")
    .open_delay(UI.WORKSPACE_CARD__DETAILS_OPEN_DELAY_MS)
    .close_delay(UI.WORKSPACE_CARD__DETAILS_CLOSE_DELAY_MS)
    .trigger(trigger)
    .content(
      v_flex()
        .id(`${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_ID_PREFIX}${id}`)
        .ml(UI.WORKSPACE_CARD__DETAILS_OFFSET_PX)
        .w(UI.WORKSPACE_CARD__DETAILS_WIDTH_PX)
        .max_h(UI.WORKSPACE_CARD__DETAILS_MAX_HEIGHT_PX)
        .overflow_y_scroll()
        .p(UI.WORKSPACE_CARD__DETAILS_PADDING_PX)
        .gap(14)
        .text_size(12)
        .text_color(t.foreground)
        .rounded(8)
        .border_1()
        .border_color(t.border)
        .bg(t.surface)
        .shadow_md()
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_mouse_up("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => cx.stop_propagation())
        .child(
          v_flex()
            .gap(4)
            .child(div().font_semibold().text_size(13).truncate().child(title))
            .when(Boolean(branch && branch !== title), (el) =>
              el.child(
                div()
                  .font_family("JetBrains Mono")
                  .text_color(t.muted)
                  .truncate()
                  .child(branch ?? ""),
              ),
            ),
        )
        .when(Boolean(review), (el) => el.child(reviewSection(details, t)))
        .when(ports.length > 0, (el) => el.child(portsSection(id, ports, t))),
    );
}

function reviewState(review: Review, t: SidebarTheme) {
  switch (review.state.toLowerCase()) {
    case "merged":
      return { label: "Merged", icon: PRODUCT_ASSET__GIT_MERGE_SVG, tone: t.accent };
    case "closed":
      return { label: "Closed", icon: PRODUCT_ASSET__GIT_PULL_REQUEST_CLOSED_SVG, tone: t.muted };
    case "draft":
      return { label: "Draft", icon: PRODUCT_ASSET__GIT_PULL_REQUEST_DRAFT_SVG, tone: t.muted };
    case "open":
      return { label: "Open", icon: PRODUCT_ASSET__GIT_PULL_REQUEST_SVG, tone: t.done };
    default:
      return { label: "Unknown", icon: PRODUCT_ASSET__GIT_PULL_REQUEST_SVG, tone: t.muted };
  }
}

function checksStatus(status: Review["checksStatus"], t: SidebarTheme) {
  switch (status) {
    case "success":
      return { label: "Checks passing", icon: PRODUCT_ASSET__CIRCLE_CHECK_SVG, tone: t.done };
    case "failure":
      return { label: "Checks failing", icon: PRODUCT_ASSET__CIRCLE_ALERT_SVG, tone: t.blocked };
    case "pending":
      return { label: "Checks pending", icon: PRODUCT_ASSET__CLOCK_SVG, tone: t.ansi3 };
    case "neutral":
      return { label: "Checks neutral", icon: PRODUCT_ASSET__CIRCLE_SLASH_SVG, tone: t.muted };
    case "none":
      return { label: "No checks", icon: PRODUCT_ASSET__CIRCLE_HELP_SVG, tone: t.muted };
    case "unavailable":
      return { label: "Checks unavailable", icon: PRODUCT_ASSET__CIRCLE_HELP_SVG, tone: t.dim };
    default:
      return null;
  }
}

function sectionHeading(label: string, icon: string, t: SidebarTheme): NativeElement {
  return h_flex()
    .items_center()
    .gap(6)
    .text_size(11)
    .font_semibold()
    .text_color(t.muted)
    .child(svg(icon).size(12).flex_none())
    .child(div().child(label));
}

function reviewSection(
  {
    id,
    title,
    repository,
    review,
    openReview,
  }: Pick<Details, "id" | "title" | "repository" | "review" | "openReview">,
  t: SidebarTheme,
): NativeElement {
  if (!review) return div();
  const state = reviewState(review, t);
  const checks = checksStatus(review.checksStatus, t);
  return v_flex()
    .gap(8)
    .child(sectionHeading("REVIEWS · 1", PRODUCT_ASSET__GIT_PULL_REQUEST_SVG, t))
    .child(
      div()
        .border_l_1()
        .border_color(t.border)
        .pl(10)
        .child(reviewButton({ id, title, repository, review, openReview }, state, checks, t)),
    );
}

function reviewButton(
  {
    id,
    title,
    repository,
    review,
    openReview,
  }: Pick<Details, "id" | "title" | "repository" | "review" | "openReview"> & { review: Review },
  state: ReturnType<typeof reviewState>,
  checks: ReturnType<typeof checksStatus>,
  t: SidebarTheme,
): NativeElement {
  return Button.new(`${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_REVIEW_ID_PREFIX}${id}`)
    .flex()
    .items_start()
    .gap(8)
    .rounded(5)
    .px(4)
    .py(4)
    .role("link")
    .accessibility_label(
      `Open PR #${review.number}: ${state.label}${checks ? `, ${checks.label}` : ""}`,
    )
    .hover((style) => style.bg(t.hover))
    .on_click((_e, cx) => {
      cx.stop_propagation();
      openReview(review);
    })
    .child(
      svg(state.icon)
        .mt(2)
        .size(13)
        .flex_none()
        .text_color(state.tone)
        .role("image")
        .accessibility_label(`PR state: ${state.label}`),
    )
    .child(
      v_flex()
        .flex_1()
        .min_w(0)
        .gap(4)
        .child(
          div()
            .truncate()
            .font_medium()
            .child(review.title || title),
        )
        .child(reviewMetadata(review, repository, state, checks, t)),
    );
}

function reviewMetadata(
  review: Review,
  repository: string | null | undefined,
  state: ReturnType<typeof reviewState>,
  checks: ReturnType<typeof checksStatus>,
  t: SidebarTheme,
): NativeElement {
  let row = h_flex()
    .min_w(0)
    .items_center()
    .gap(4)
    .text_size(11)
    .text_color(t.muted)
    .child(div().flex_none().child(`PR #${review.number}`))
    .child(metadataSeparator(t))
    .child(div().flex_none().child(state.label));
  if (checks) row = row.child(checksIndicator(checks, t));
  if (repository) {
    row = row
      .child(metadataSeparator(t))
      .child(div().min_w(0).flex_1().truncate().child(repository));
  }
  return row;
}

function metadataSeparator(t: SidebarTheme): NativeElement {
  return div().flex_none().text_color(t.dim).child("·");
}

function checksIndicator(checks: NonNullable<ReturnType<typeof checksStatus>>, t: SidebarTheme) {
  return h_flex()
    .flex_none()
    .items_center()
    .gap(3)
    .child(
      svg(checks.icon)
        .size(11)
        .flex_none()
        .text_color(checks.tone)
        .role("image")
        .accessibility_label(checks.label),
    )
    .child(div().child(checks.label));
}

function portsSection(workspaceId: string, ports: Port[], t: SidebarTheme): NativeElement {
  return v_flex()
    .gap(8)
    .child(
      sectionHeading(
        `LIVE PORTS (${ports.length})`,
        PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG,
        t,
      ),
    )
    .children(ports.map((port) => portRow(workspaceId, port, t)));
}

function portRow(workspaceId: string, port: Port, t: SidebarTheme): NativeElement {
  const key = `${workspaceId}-${encodeURIComponent(port.id)}`;
  const address = addressForPort(port);
  return h_flex()
    .min_w(0)
    .items_center()
    .gap(8)
    .border_l_1()
    .border_color(t.border)
    .pl(10)
    .child(div().flex_none().font_family("JetBrains Mono").font_semibold().child(String(port.port)))
    .child(
      div()
        .flex_1()
        .min_w(0)
        .truncate()
        .text_color(t.muted)
        .child(port.processName ?? ""),
    )
    .child(div().flex_1().min_w(0).truncate().text_color(t.muted).tooltip(address).child(address))
    .child(
      portAction(
        Button.new(`${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_PORT_OPEN_ID_PREFIX}${key}`),
        `Open ${address} in browser`,
        PRODUCT_ASSET__EXTERNAL_LINK_SVG,
        t,
        (cx) => {
          void openPortInBrowser(port, window()?.platform, cx);
        },
      ),
    )
    .child(
      portAction(
        Button.new(`${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_PORT_COPY_ID_PREFIX}${key}`),
        `Copy ${address}`,
        PRODUCT_ASSET__COPY_SVG,
        t,
        (cx) => copyPortAddress(port, cx),
      ),
    );
}

function portAction(
  button: NativeElement,
  label: string,
  icon: string,
  t: SidebarTheme,
  onActivate: (cx: Context) => void,
): NativeElement {
  return button
    .size(18)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .rounded(4)
    .role("button")
    .accessibility_label(label)
    .tooltip(label)
    .text_color(t.muted)
    .hover((style) => style.bg(t.hover).text_color(t.foreground))
    .on_click((_e, cx) => {
      cx.stop_propagation();
      onActivate(cx);
    })
    .child(svg(icon).size(12));
}
