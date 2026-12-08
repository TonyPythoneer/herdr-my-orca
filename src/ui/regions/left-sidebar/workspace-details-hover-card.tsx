import { type Context, type NativeElement } from "gpui-kit";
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
} from "@/config/definitions/product-assets";
import {
  SIDEBAR_PROJECTS__WORKSPACE_DETAILS_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_DETAILS_PORT_COPY_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_DETAILS_PORT_OPEN_ID_PREFIX,
  SIDEBAR_PROJECTS__WORKSPACE_DETAILS_REVIEW_ID_PREFIX,
} from "@/config/definitions/ui-ids/sidebar-projects-ids";
import * as UI from "@/config/ui-settings/left-sidebar-workspace-card";
import {
  addressForPort,
  copyPortAddress,
  openPortInBrowser,
  type Port,
} from "@/services/workspace/ports";
import type { Review, SidebarTheme } from "@/ui/regions/left-sidebar/sidebar-projects-types";

type DetailsSizes = { widthPx?: number; maxHeightPx?: number };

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
  {
    widthPx = UI.WORKSPACE_CARD__DETAILS_WIDTH_PX,
    maxHeightPx = UI.WORKSPACE_CARD__DETAILS_MAX_HEIGHT_PX,
  }: DetailsSizes = {},
): NativeElement {
  const { id, title, branch, review, ports } = details;
  if (!review && !ports.length && (!branch || branch === title)) return trigger;
  const content = (
    <v_flex
      id={`${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_ID_PREFIX}${id}`}
      ml={UI.WORKSPACE_CARD__DETAILS_OFFSET_PX}
      w={widthPx}
      max_h={maxHeightPx}
      overflow_y_scroll
      p={UI.WORKSPACE_CARD__DETAILS_PADDING_PX}
      gap={14}
      text_size={12}
      text_color={t.foreground}
      rounded={8}
      border_1
      border_color={t.border}
      bg={t.surface}
      shadow_md
      on_mouse_down={["left", (_e, cx) => cx.stop_propagation()]}
      on_mouse_up={["left", (_e, cx) => cx.stop_propagation()]}
      on_click={(_e, cx) => cx.stop_propagation()}
    >
      {detailsHeading(title, branch, t)}
      {Boolean(review) && reviewSection(details, t)}
      {ports.length > 0 && portsSection(id, ports, t)}
    </v_flex>
  );
  return (
    <HoverCard
      id={`${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_ID_PREFIX}${id}`}
      anchor="left_center"
      open_delay={UI.WORKSPACE_CARD__DETAILS_OPEN_DELAY_MS}
      close_delay={UI.WORKSPACE_CARD__DETAILS_CLOSE_DELAY_MS}
      trigger={trigger}
      content={content}
    />
  );
}

function detailsHeading(title: string, branch: string | null, t: SidebarTheme): NativeElement {
  return (
    <v_flex gap={4}>
      <div font_semibold text_size={13} truncate>
        {title}
      </div>
      {Boolean(branch && branch !== title) && (
        <div font_family="JetBrains Mono" text_color={t.muted} truncate>
          {branch ?? ""}
        </div>
      )}
    </v_flex>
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

function sectionHeading(
  label: string,
  icon: string,
  t: SidebarTheme,
  { iconSizePx = 12 }: { iconSizePx?: number } = {},
): NativeElement {
  return (
    <h_flex items_center gap={6} text_size={11} font_semibold text_color={t.muted}>
      <svg path={icon} size={iconSizePx} flex_none />
      <div>{label}</div>
    </h_flex>
  );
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
  if (!review) return <div />;
  const state = reviewState(review, t);
  const checks = checksStatus(review.checksStatus, t);
  return (
    <v_flex gap={8}>
      {sectionHeading("REVIEWS · 1", PRODUCT_ASSET__GIT_PULL_REQUEST_SVG, t)}
      <div border_l_1 border_color={t.border} pl={10}>
        {reviewButton({ id, title, repository, review, openReview }, state, checks, t)}
      </div>
    </v_flex>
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
  { stateIconSizePx = 13 }: { stateIconSizePx?: number } = {},
): NativeElement {
  return (
    <Button
      id={`${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_REVIEW_ID_PREFIX}${id}`}
      flex
      items_start
      gap={8}
      rounded={5}
      px={4}
      py={4}
      role="link"
      accessibility_label={`Open PR #${review.number}: ${state.label}${checks ? `, ${checks.label}` : ""}`}
      hover={(style) => style.bg(t.hover)}
      on_click={(_e, cx) => {
        cx.stop_propagation();
        openReview(review);
      }}
    >
      <svg
        path={state.icon}
        mt={2}
        size={stateIconSizePx}
        flex_none
        text_color={state.tone}
        role="image"
        accessibility_label={`PR state: ${state.label}`}
      />
      <v_flex flex_1 min_w={0} gap={4}>
        <div truncate font_medium>
          {review.title || title}
        </div>
        {reviewMetadata(review, repository, state, checks, t)}
      </v_flex>
    </Button>
  );
}

function reviewMetadata(
  review: Review,
  repository: string | null | undefined,
  state: ReturnType<typeof reviewState>,
  checks: ReturnType<typeof checksStatus>,
  t: SidebarTheme,
): NativeElement {
  return (
    <h_flex min_w={0} items_center gap={4} text_size={11} text_color={t.muted}>
      <div flex_none>{`PR #${review.number}`}</div>
      {metadataSeparator(t)}
      <div flex_none>{state.label}</div>
      {checks && checksIndicator(checks, t)}
      {repository ? metadataSeparator(t) : null}
      {repository ? (
        <div min_w={0} flex_1 truncate>
          {repository}
        </div>
      ) : null}
    </h_flex>
  );
}

function metadataSeparator(t: SidebarTheme): NativeElement {
  return (
    <div flex_none text_color={t.dim}>
      ·
    </div>
  );
}

function checksIndicator(
  checks: NonNullable<ReturnType<typeof checksStatus>>,
  t: SidebarTheme,
  { iconSizePx = 11 }: { iconSizePx?: number } = {},
) {
  return (
    <h_flex flex_none items_center gap={3}>
      <svg
        path={checks.icon}
        size={iconSizePx}
        flex_none
        text_color={checks.tone}
        role="image"
        accessibility_label={checks.label}
      />
      <div>{checks.label}</div>
    </h_flex>
  );
}

function portsSection(workspaceId: string, ports: Port[], t: SidebarTheme): NativeElement {
  return (
    <v_flex gap={8}>
      {sectionHeading(
        `LIVE PORTS (${ports.length})`,
        PRODUCT_ASSET__PLUG_RIGHT_SIDEBAR_HEADER_SVG,
        t,
      )}
      {ports.map((port) => portRow(workspaceId, port, t))}
    </v_flex>
  );
}

function portRow(workspaceId: string, port: Port, t: SidebarTheme): NativeElement {
  const key = `${workspaceId}-${encodeURIComponent(port.id)}`;
  const address = addressForPort(port);
  return (
    <h_flex min_w={0} items_center gap={8} border_l_1 border_color={t.border} pl={10}>
      <div flex_none font_family="JetBrains Mono" font_semibold>
        {String(port.port)}
      </div>
      <div flex_1 min_w={0} truncate text_color={t.muted}>
        {port.processName ?? ""}
      </div>
      <div flex_1 min_w={0} truncate text_color={t.muted} tooltip={address}>
        {address}
      </div>
      {portAction({
        id: `${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_PORT_OPEN_ID_PREFIX}${key}`,
        label: `Open ${address} in browser`,
        icon: PRODUCT_ASSET__EXTERNAL_LINK_SVG,
        t,
        onActivate: (cx) => {
          void openPortInBrowser(port, window()?.platform, cx);
        },
      })}
      {portAction({
        id: `${SIDEBAR_PROJECTS__WORKSPACE_DETAILS_PORT_COPY_ID_PREFIX}${key}`,
        label: `Copy ${address}`,
        icon: PRODUCT_ASSET__COPY_SVG,
        t,
        onActivate: (cx) => copyPortAddress(port, cx),
      })}
    </h_flex>
  );
}

function portAction({
  id,
  label,
  icon,
  t,
  onActivate,
  buttonSizePx = 18,
  iconSizePx = 12,
}: {
  id: string;
  label: string;
  icon: string;
  t: SidebarTheme;
  onActivate: (cx: Context) => void;
  buttonSizePx?: number;
  iconSizePx?: number;
}): NativeElement {
  return (
    <Button
      id={id}
      size={buttonSizePx}
      flex_none
      flex
      items_center
      justify_center
      rounded={4}
      role="button"
      accessibility_label={label}
      tooltip={label}
      text_color={t.muted}
      hover={(style) => style.bg(t.hover).text_color(t.foreground)}
      on_click={(_e, cx) => {
        cx.stop_propagation();
        onActivate(cx);
      }}
    >
      <svg path={icon} size={iconSizePx} />
    </Button>
  );
}
