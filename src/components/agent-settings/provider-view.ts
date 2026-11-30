import {
  AGENT_SETTINGS__API_KEY_FIELD_ID_PREFIX,
  AGENT_SETTINGS__CANCEL_NEW_PROVIDER_BUTTON_ID,
  AGENT_SETTINGS__CHECK_PROVIDER_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__DELETE_PROVIDER_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__EDIT_PROVIDER_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__MODEL_PROVIDERS_ID,
  AGENT_SETTINGS__PAGE_ROOT_ID,
  AGENT_SETTINGS__PROVIDER_HEADER_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_HOST_FIELD_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_ITEM_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_LINK_FIELD_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_MODEL_ITEM_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_NAME_FIELD_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_OFFER_ID_PREFIX,
  AGENT_SETTINGS__REPLACE_API_KEY_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__SAVE_PROVIDER_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__TOGGLE_API_KEY_VISIBILITY_BUTTON_ID_PREFIX,
} from "../../config/definitions/ui-ids/agent-settings-ids.js";
import { div, svg, type Color, type NativeElement } from "gpui-kit";
import { Button, type InputState, v_flex, h_flex, Input } from "gpui-base";
import { appHome, theme } from "herdr";
import { keyHint, linkInfo, presetFor } from "../../services/model-providers/codex-provider.js";
import { backButton, icon, type PartsTheme } from "./parts.js";
import {
  AGENT_SETTINGS__PROVIDER_EDITOR_MIN_INPUT_WIDTH_PX,
  AGENT_SETTINGS__PROVIDERS_EMPTY_STATE_MAX_WIDTH_PX,
  AGENT_SETTINGS__PROVIDERS_EMPTY_STATE_MIN_HEIGHT_PX,
  AGENT_SETTINGS__PROVIDERS_PAGE_CONTENT_BOTTOM_PADDING_PX,
  AGENT_SETTINGS__PROVIDERS_PAGE_CONTENT_MAX_WIDTH_PX,
  AGENT_SETTINGS__PROVIDERS_PAGE_HEADER_BOTTOM_PADDING_PX,
  AGENT_SETTINGS__PROVIDERS_PAGE_HEADER_TOP_PADDING_PX,
  AGENT_SETTINGS__PROVIDERS_PAGE_HORIZONTAL_PADDING_PX,
} from "../../config/ui-settings/agent-settings/agent-settings-page-layout.js";

const HARD_DRIVE = "mods/orca-assets/hard-drive.svg";

type ContextLike = { notify(): void };

type Handler = (e: unknown, cx: ContextLike) => void;
type ButtonOpts = {
  height?: number;
  px?: number;
  color?: Color;
  disabled?: boolean;
};

type ProviderOwner = {
  adding: unknown;
  providers: Record<string, ProviderRecord>;
  selectedProviderId: string | null;
  showTerminals?: () => void;
  modelProvidersCard: (t: PartsTheme) => NativeElement;
  providerCard: (adding: unknown, t: PartsTheme) => NativeElement;
  providerHealthState: (id: string) => ProviderHealthState;
  refreshProviderHealth: (id: string, cx: ContextLike) => void;
  button: (
    id: string,
    label: string,
    t: PartsTheme,
    handler: Handler,
    opts?: ButtonOpts,
  ) => NativeElement;
  cards: Map<string, ProviderEditorState>;
  linkChanged: (card: ProviderEditorState, cx: ContextLike) => void;
  saveCard: (card: ProviderEditorState, cx: ContextLike) => void;
  cancelNewCard: (card: ProviderEditorState, cx: ContextLike) => void;
  deleteProvider: (card: ProviderEditorState, cx: ContextLike) => void;
  providersError?: string;
};

type ProviderRecord = {
  name?: string;
  host?: string;
  iconPath?: string;
  models?: unknown[];
  verifiedAt?: number | string | Date;
  apiKey?: string;
};

type ProviderEditorState = {
  id?: string;
  open?: boolean;
  replacing?: boolean;
  reveal?: boolean;
  key?: { value(): string; set_masked(v: boolean): void };
  name?: { value(): string; set_value(v: string): void };
  host?: { value(): string; set_value(v: string): void };
  link?: { value(): string; set_value(v: string): void };
  fetched?: { path: string };
  status?: { tone?: string; text?: string };
  testing?: boolean;
};

type ProviderHealthState = {
  state: string;
  models?: unknown[];
  error?: string;
};

const iconSrc = (path: string): string => {
  const home = appHome();
  const p = String(path);
  return p.startsWith(`${home}/`) ? p.slice(home.length + 1) : p;
};

const providerIcon = (path: string | null | undefined): { icon: string; tint?: boolean } =>
  path ? { icon: iconSrc(path) } : { icon: HARD_DRIVE, tint: true };

export function providersPageView(owner: ProviderOwner): NativeElement {
  const t: PartsTheme = theme() as PartsTheme;
  return v_flex()
    .id(AGENT_SETTINGS__PAGE_ROOT_ID)
    .size_full()
    .min_h(0)
    .overflow_hidden()
    .bg(t.background)
    .text_size(12)
    .child(
      h_flex()
        .w_full()
        .max_w(AGENT_SETTINGS__PROVIDERS_PAGE_CONTENT_MAX_WIDTH_PX)
        .mx_auto()
        .px(AGENT_SETTINGS__PROVIDERS_PAGE_HORIZONTAL_PADDING_PX)
        .pt(AGENT_SETTINGS__PROVIDERS_PAGE_HEADER_TOP_PADDING_PX)
        .pb(AGENT_SETTINGS__PROVIDERS_PAGE_HEADER_BOTTOM_PADDING_PX)
        .items_center()
        .gap(8)
        .child(backButton(t, () => owner.showTerminals?.()))
        .child(
          div().text_size(20).font_semibold().text_color(t.foreground).child("Model providers"),
        ),
    )
    .child(
      v_flex()
        .id(AGENT_SETTINGS__MODEL_PROVIDERS_ID)
        .w_full()
        .min_h(0)
        .flex_1()
        .overflow_y_scrollbar()
        .child(
          v_flex()
            .w_full()
            .max_w(AGENT_SETTINGS__PROVIDERS_PAGE_CONTENT_MAX_WIDTH_PX)
            .mx_auto()
            .px(AGENT_SETTINGS__PROVIDERS_PAGE_HORIZONTAL_PADDING_PX)
            .pb(AGENT_SETTINGS__PROVIDERS_PAGE_CONTENT_BOTTOM_PADDING_PX)
            .gap(8)
            .child(
              div()
                .text_size(11)
                .line_height("16px")
                .text_color(t.muted)
                .child(
                  "Setup checks whether /models returns a model list; it does not confirm the key was accepted or verify that each agent can chat.",
                ),
            )
            .child(owner.modelProvidersCard(t)),
        ),
    );
}

export function modelProvidersView(owner: ProviderOwner, t: PartsTheme): NativeElement {
  if (owner.adding) return addModelProviderForm(owner, t);
  if (owner.selectedProviderId && owner.providers[owner.selectedProviderId]) {
    return modelProviderDetail(owner, owner.selectedProviderId, t);
  }
  return v_flex()
    .w_full()
    .max_w(AGENT_SETTINGS__PROVIDERS_EMPTY_STATE_MAX_WIDTH_PX)
    .items_center()
    .justify_center()
    .min_h(AGENT_SETTINGS__PROVIDERS_EMPTY_STATE_MIN_HEIGHT_PX)
    .rounded(12)
    .border_1()
    .border_color(t.border)
    .bg(t.surface)
    .child(
      div()
        .text_size(13)
        .text_color(t.muted)
        .child(owner.providersError ?? "Choose a provider from the left rail, or add one with +."),
    );
}

function addModelProviderForm(owner: ProviderOwner, t: PartsTheme): NativeElement {
  return v_flex()
    .w_full()
    .gap(10)
    .child(div().text_size(17).font_semibold().text_color(t.foreground).child("Add model provider"))
    .child(
      div()
        .text_size(11)
        .text_color(t.dim)
        .child("A provider is added after its /models endpoint returns a model list."),
    )
    .child(owner.providerCard(owner.adding, t));
}

function getProviderHealthPresentation(
  health: ProviderHealthState,
  t: PartsTheme,
): { color: Color; label: string } {
  const map: Record<string, { color: Color; label: string }> = {
    healthy: { color: t.done, label: "Healthy" },
    checking: { color: t.accent, label: "Checking…" },
    unhealthy: { color: t.blocked, label: "Unhealthy" },
    unknown: { color: t.dim, label: "Not checked" },
  };
  return map[health.state] ?? { color: t.dim, label: "Not checked" };
}

function modelProviderDetail(owner: ProviderOwner, id: string, t: PartsTheme): NativeElement {
  const providers = owner.providers;
  const record = providers[id];
  const cards = owner.cards;
  const card = cards.get(id);
  const health = owner.providerHealthState(id);
  const { color: healthColor, label: healthLabel } = getProviderHealthPresentation(health, t);
  const models = health.models?.length ? health.models : (record?.models ?? []);
  return v_flex()
    .w_full()
    .gap(12)
    .child(
      h_flex()
        .w_full()
        .gap(12)
        .items_center()
        .p(12)
        .rounded(10)
        .border_1()
        .border_color(t.border)
        .bg(t.raised)
        .child(icon(providerIcon(record?.iconPath ?? null), 40, t))
        .child(
          v_flex()
            .flex_1()
            .min_w(0)
            .gap(3)
            .child(
              div()
                .min_w(0)
                .truncate()
                .text_size(16)
                .font_semibold()
                .text_color(t.foreground)
                .child(record?.name || "Provider"),
            )
            .child(
              div()
                .min_w(0)
                .truncate()
                .text_size(11)
                .text_color(t.muted)
                .child(record?.host ?? ""),
            ),
        )
        .child(div().size(9).flex_none().rounded_full().bg(healthColor).tooltip(healthLabel))
        .child(div().flex_none().text_size(11).text_color(healthColor).child(healthLabel)),
    )
    .child(providerActionRow(owner, id, card, t, health.state))
    .when(health.error, (el) =>
      el.child(
        div()
          .text_size(11)
          .text_color(t.blocked)
          .child(health.error as string),
      ),
    )
    .when(card !== undefined, (el) => el.child(owner.providerCard(card, t)))
    .child(providerModelList(id, models, t));
}

function providerActionRow(
  owner: ProviderOwner,
  id: string,
  card: ProviderEditorState | undefined,
  t: PartsTheme,
  healthState: string,
): NativeElement {
  return h_flex()
    .w_full()
    .gap(8)
    .items_center()
    .child(
      owner.button(
        `${AGENT_SETTINGS__CHECK_PROVIDER_BUTTON_ID_PREFIX}${id}`,
        "Check health",
        t,
        (_e, cx) => owner.refreshProviderHealth(id, cx),
        { height: 26, px: 10, color: t.muted, disabled: healthState === "checking" },
      ),
    )
    .child(
      owner.button(
        `${AGENT_SETTINGS__EDIT_PROVIDER_BUTTON_ID_PREFIX}${id}`,
        card?.open ? "Done editing" : "Edit provider",
        t,
        (_e, cx) => {
          if (card) card.open = !card.open;
          cx.notify();
        },
        { height: 26, px: 10, color: t.accent },
      ),
    );
}

function providerModelList(id: string, models: unknown[], t: PartsTheme): NativeElement {
  return v_flex()
    .w_full()
    .gap(6)
    .child(
      h_flex()
        .w_full()
        .items_center()
        .gap(8)
        .child(div().text_size(13).font_semibold().text_color(t.foreground).child("Models"))
        .child(div().text_size(11).text_color(t.muted).child(`${models.length}`)),
    )
    .when(models.length === 0, (el) =>
      el.child(div().text_size(11).text_color(t.dim).child("No model list available.")),
    )
    .children(
      models.map((model) =>
        div()
          .id(`${AGENT_SETTINGS__PROVIDER_MODEL_ITEM_ID_PREFIX}${id}-${String(model)}`)
          .w_full()
          .px(10)
          .py(7)
          .rounded(6)
          .bg(t.raised)
          .text_size(12)
          .text_color(t.foreground)
          .child(String(model)),
      ),
    );
}

export function providerCardView(
  owner: ProviderOwner,
  card: ProviderEditorState,
  t: PartsTheme,
): NativeElement {
  const providers = owner.providers;
  const record = card.id ? providers[card.id] : null;
  const idPart = card.id ?? "new";
  return v_flex()
    .id(`${AGENT_SETTINGS__PROVIDER_ITEM_ID_PREFIX}${idPart}`)
    .w_full()
    .rounded(10)
    .border_1()
    .border_color(card.id ? t.border : t.accent)
    .bg(t.raised)
    .child(providerIdentityHeader(card, record, t))
    .when(card.open || !card.id, (el) =>
      el.child(modelProviderConfigurationForm(owner, card, record, t)),
    );
}

function providerIdentityHeader(
  card: ProviderEditorState,
  record: ProviderRecord | null,
  t: PartsTheme,
): NativeElement {
  const title = record?.name ?? "New provider";
  const saved = record ? String(record.host ?? "").replace(/^https?:\/\//, "") : "";
  return h_flex()
    .id(`${AGENT_SETTINGS__PROVIDER_HEADER_ID_PREFIX}${card.id ?? "new"}`)
    .w_full()
    .p(10)
    .gap(10)
    .items_center()
    .when(card.id, (el) =>
      el.cursor_pointer().on_click((_e: unknown, cx: ContextLike) => {
        card.open = !card.open;
        cx.notify();
      }),
    )
    .child(icon(providerIcon(record?.iconPath ?? null), 32, t))
    .child(
      v_flex()
        .flex_1()
        .min_w(0)
        .gap(1)
        .child(div().text_size(13).font_medium().text_color(t.foreground).child(title))
        .child(
          div()
            .min_w(0)
            .truncate()
            .text_size(11)
            .text_color(t.muted)
            .child(saved || "Not saved yet"),
        ),
    )
    .when(record !== null, (el) => appendCardMetadata(el, card, record as ProviderRecord, t));
}

function appendCardMetadata(
  el: NativeElement,
  card: ProviderEditorState,
  record: ProviderRecord,
  t: PartsTheme,
): NativeElement {
  const verifiedAt = record.verifiedAt
    ? `● ${new Date(record.verifiedAt).toTimeString().slice(0, 5)}`
    : "";
  return el
    .child(
      div()
        .flex_none()
        .text_size(11)
        .text_color(t.muted)
        .child(`${record.models?.length ?? 0} models`),
    )
    .child(div().flex_none().text_size(11).text_color(t.done).child(verifiedAt))
    .child(
      div()
        .flex_none()
        .text_size(11)
        .text_color(t.dim)
        .child(card.open ? "▾" : "▸"),
    );
}

const inputFrame = (t: PartsTheme): NativeElement =>
  h_flex()
    .w_full()
    .h(32)
    .px(8)
    .gap(6)
    .items_center()
    .rounded(6)
    .border_1()
    .border_color(t.input)
    .bg(t.background);

const fieldColumn = (id: string, label: string, t: PartsTheme): NativeElement =>
  v_flex()
    .id(id)
    .flex_1()
    .min_w(AGENT_SETTINGS__PROVIDER_EDITOR_MIN_INPUT_WIDTH_PX)
    .gap(4)
    .child(div().text_size(10).font_semibold().text_color(t.dim).child(label));

function inputField(
  id: string,
  label: string,
  state: unknown,
  extra: { before?: unknown; after?: unknown } | undefined,
  t: PartsTheme,
): NativeElement {
  const before = extra?.before;
  const after = extra?.after;
  return fieldColumn(id, label, t).child(
    inputFrame(t)
      .when(before !== undefined, (el) => el.child(before as NativeElement))
      .child(
        Input.new(state as InputState)
          .flex_1()
          .min_w(0)
          .text_size(12)
          .text_color(t.foreground)
          .bg("#00000000" as Color),
      )
      .when(after !== undefined, (el) => el.child(after as NativeElement)),
  );
}

function providerApiKeyField(
  owner: ProviderOwner,
  card: ProviderEditorState,
  record: ProviderRecord | null,
  t: PartsTheme,
): NativeElement {
  if (record && !card.replacing) {
    return fieldColumn(`${AGENT_SETTINGS__API_KEY_FIELD_ID_PREFIX}${card.id}`, "API KEY", t).child(
      inputFrame(t)
        .child(
          div()
            .flex_1()
            .min_w(0)
            .truncate()
            .text_size(12)
            .text_color(t.muted)
            .child(keyHint(record.apiKey as string)),
        )
        .child(
          owner.button(
            `${AGENT_SETTINGS__REPLACE_API_KEY_BUTTON_ID_PREFIX}${card.id}`,
            "Replace",
            t,
            (_e, cx) => {
              card.replacing = true;
              cx.notify();
            },
            { height: 22, px: 8, color: t.muted },
          ),
        ),
    );
  }
  return inputField(
    `${AGENT_SETTINGS__API_KEY_FIELD_ID_PREFIX}${card.id ?? "new"}`,
    "API KEY",
    card.key,
    { after: toggleApiKeyVisibilityButton(card, t) },
    t,
  );
}

function toggleApiKeyVisibilityButton(card: ProviderEditorState, t: PartsTheme): NativeElement {
  const label = card.reveal ? "Hide key" : "Show key";
  return Button.new(
    `${AGENT_SETTINGS__TOGGLE_API_KEY_VISIBILITY_BUTTON_ID_PREFIX}${card.id ?? "new"}`,
  )
    .disabled(false)
    .size(22)
    .flex_none()
    .flex()
    .items_center()
    .justify_center()
    .rounded(5)
    .cursor_pointer()
    .hover((s) => s.bg(t.hover))
    .role("button")
    .accessibility_label(label)
    .tooltip(label)
    .on_click((_e: unknown, cx: ContextLike) => {
      card.reveal = !card.reveal;
      card.key?.set_masked(!card.reveal);
      cx.notify();
    })
    .child(
      svg(
        card.reveal
          ? "mods/orca-assets/eye-off.svg"
          : "mods/orca-assets/eye--orca-agent-flyout.svg",
      )
        .size(14)
        .text_color(t.muted),
    );
}

function presetOffer(
  owner: ProviderOwner,
  card: ProviderEditorState,
  t: PartsTheme,
): NativeElement | null {
  const host = card.host?.value() ?? "";
  const preset = presetFor(host);
  if (!preset || (card.name?.value().trim() !== "" && card.link?.value().trim() !== ""))
    return null;
  return h_flex()
    .gap(8)
    .items_center()
    .child(div().text_size(11).text_color(t.dim).child("Looks like"))
    .child(
      div()
        .id(`${AGENT_SETTINGS__PROVIDER_OFFER_ID_PREFIX}${card.id ?? "new"}`)
        .px(8)
        .py(2)
        .rounded(99)
        .border_1()
        .border_color(t.accent)
        .text_size(11)
        .text_color(t.accent)
        .cursor_pointer()
        .hover((s) => s.bg(t.hover))
        .on_click((_e: unknown, cx: ContextLike) => {
          if (card.name?.value().trim() === "") card.name?.set_value(preset.name);
          if (card.link?.value().trim() === "") card.link?.set_value(preset.link);
          owner.linkChanged(card, cx);
        })
        .child(`${preset.name} · ${preset.link.replace("https://", "")}`),
    );
}

const LINK_HINT =
  "A GitHub link gives the repo name and the owner's avatar; any other https link gives its site name and favicon. The icon is downloaded once.";

function modelProviderConfigurationForm(
  owner: ProviderOwner,
  card: ProviderEditorState,
  record: ProviderRecord | null,
  t: PartsTheme,
): NativeElement {
  const idPart = card.id ?? "new";
  const info = linkInfo(card.link?.value() ?? "");
  const preview = providerIcon(card.fetched?.path);
  const offer = presetOffer(owner, card, t);
  const field = (
    prefix: string,
    label: string,
    input: Parameters<typeof inputField>[2],
    options?: Parameters<typeof inputField>[3],
  ) => inputField(`${prefix}${idPart}`, label, input, options, t);
  return v_flex()
    .w_full()
    .p(12)
    .gap(10)
    .border_t(1)
    .border_color(t.border)
    .child(
      h_flex()
        .w_full()
        .gap(8)
        .flex_wrap()
        .child(field(AGENT_SETTINGS__PROVIDER_NAME_FIELD_ID_PREFIX, "NAME", card.name))
        .child(field(AGENT_SETTINGS__PROVIDER_HOST_FIELD_ID_PREFIX, "HOST", card.host)),
    )
    .when(offer !== null, (inner) => inner.child(offer as NativeElement))
    .child(
      h_flex()
        .w_full()
        .gap(8)
        .flex_wrap()
        .child(providerApiKeyField(owner, card, record, t))
        .child(
          field(
            AGENT_SETTINGS__PROVIDER_LINK_FIELD_ID_PREFIX,
            "PROJECT LINK · OPTIONAL (NAME AND ICON)",
            card.link,
            { before: icon({ icon: preview?.icon ?? HARD_DRIVE, tint: preview?.tint }, 20, t) },
          ),
        ),
    )
    .child(
      div()
        .text_size(10)
        .text_color(t.dim)
        .child((info as { error?: string }).error ? "" : LINK_HINT),
    )
    .child(providerFormActions(owner, card, t));
}

function cancelNewProviderButton(
  owner: ProviderOwner,
  card: ProviderEditorState,
  t: PartsTheme,
): NativeElement {
  return owner.button(
    AGENT_SETTINGS__CANCEL_NEW_PROVIDER_BUTTON_ID,
    "Cancel",
    t,
    (_e, cx) => owner.cancelNewCard(card, cx),
    { height: 26, px: 10, color: t.muted, disabled: card.testing },
  );
}

function providerFormActions(
  owner: ProviderOwner,
  card: ProviderEditorState,
  t: PartsTheme,
): NativeElement {
  let statusColor = t.muted;
  if (card.status?.tone === "blocked") statusColor = t.blocked;
  else if (card.status?.tone === "done") statusColor = t.done;
  return h_flex()
    .w_full()
    .gap(10)
    .items_center()
    .flex_wrap()
    .child(
      owner.button(
        `${AGENT_SETTINGS__SAVE_PROVIDER_BUTTON_ID_PREFIX}${card.id ?? "new"}`,
        card.testing ? "Testing…" : "Test and save",
        t,
        (_e, cx) => owner.saveCard(card, cx),
        {
          height: 26,
          px: 12,
          color: t.accent,
          disabled: card.testing,
        },
      ),
    )
    .when(!card.id, (inner) => inner.child(cancelNewProviderButton(owner, card, t)))
    .when(card.status !== undefined, (inner) =>
      inner.child(
        div()
          .flex_1()
          .min_w(120)
          .text_size(11)
          .text_color(statusColor)
          .child(card.status!.text ?? ""),
      ),
    )
    .when(card.status === undefined, (inner) => inner.child(div().flex_1()))
    .when(card.id !== undefined, (inner) =>
      inner.child(
        owner.button(
          `${AGENT_SETTINGS__DELETE_PROVIDER_BUTTON_ID_PREFIX}${card.id}`,
          "Delete",
          t,
          (_e, cx) => owner.deleteProvider(card, cx),
          { height: 26, px: 10, color: t.blocked, disabled: card.testing },
        ),
      ),
    );
}
