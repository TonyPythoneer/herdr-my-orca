import { readTheme } from "@/ui/runtime/theme-color";
import {
  PRODUCT_ASSET__EYE_OFF_SVG,
  PRODUCT_ASSET__EYE_AGENT_FLYOUT_SVG,
  PRODUCT_ASSET__HARD_DRIVE_SVG,
} from "@/config/definitions/product-assets";
import {
  AGENT_SETTINGS__API_KEY_FIELD_ID_PREFIX,
  AGENT_SETTINGS__CANCEL_NEW_PROVIDER_BUTTON_ID,
  AGENT_SETTINGS__CHECK_PROVIDER_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__DELETE_PROVIDER_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__EDIT_PROVIDER_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__MODEL_PROVIDERS_ID,
  AGENT_SETTINGS__PROVIDER_PAGE_ROOT_ID,
  AGENT_SETTINGS__PROVIDER_HEADER_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_HOST_FIELD_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_ITEM_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_LINK_FIELD_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_NAME_FIELD_ID_PREFIX,
  AGENT_SETTINGS__PROVIDER_OFFER_ID_PREFIX,
  AGENT_SETTINGS__REPLACE_API_KEY_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__SAVE_PROVIDER_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__TOGGLE_API_KEY_VISIBILITY_BUTTON_ID_PREFIX,
} from "@/config/definitions/ui-ids/agent-settings-ids";
import { type Color, type Context, type NativeElement } from "gpui-kit";
import type { Model } from "@/ui/runtime/model";
import { OInput } from "@/ui/components/input";
import { appHome } from "herdr";
import { keyHint, linkInfo, presetFor } from "@/apis/agents/codex-provider";
import { backButton, type PartsTheme } from "@/ui/pages/agent-settings/parts";
import { logoIcon } from "@/ui/components/logo-icon";
import {
  providerModelItemId,
  providerModelNames,
} from "@/ui/pages/agent-settings/provider-model-ids";
import {
  AGENT_SETTINGS__PROVIDER_EDITOR_MIN_INPUT_WIDTH_PX,
  AGENT_SETTINGS__PROVIDERS_EMPTY_STATE_MAX_WIDTH_PX,
  AGENT_SETTINGS__PROVIDERS_EMPTY_STATE_MIN_HEIGHT_PX,
  AGENT_SETTINGS__PROVIDERS_PAGE_CONTENT_BOTTOM_PADDING_PX,
  AGENT_SETTINGS__PROVIDERS_PAGE_CONTENT_MAX_WIDTH_PX,
  AGENT_SETTINGS__PROVIDERS_PAGE_HEADER_BOTTOM_PADDING_PX,
  AGENT_SETTINGS__PROVIDERS_PAGE_HEADER_TOP_PADDING_PX,
  AGENT_SETTINGS__PROVIDERS_PAGE_HORIZONTAL_PADDING_PX,
} from "@/config/ui-settings/agent-settings/agent-settings-page-layout";
import {
  AgentSettingsViewOwner,
  ProviderCard,
  ProviderHealth,
  ProviderRecord,
} from "@/ui/pages/agent-settings/agent-settings-types";

const HARD_DRIVE = PRODUCT_ASSET__HARD_DRIVE_SVG;

type ContextLike = Context;

type ProviderOwner = AgentSettingsViewOwner;
type ProviderEditorState = ProviderCard;
type ProviderHealthState = ProviderHealth;

const iconSrc = (path: string): string => {
  const home = appHome();
  const p = String(path);
  return p.startsWith(`${home}/`) ? p.slice(home.length + 1) : p;
};

const providerIcon = (path: string | null | undefined): { icon: string; tint?: boolean } =>
  path ? { icon: iconSrc(path) } : { icon: HARD_DRIVE, tint: true };

type ProvidersPageSizes = { contentMaxWidthPx?: number };

export function providersPageView(
  owner: ProviderOwner,
  {
    contentMaxWidthPx = AGENT_SETTINGS__PROVIDERS_PAGE_CONTENT_MAX_WIDTH_PX,
  }: ProvidersPageSizes = {},
): NativeElement {
  const t: PartsTheme = readTheme() as unknown as PartsTheme;
  return (
    <v_flex
      id={AGENT_SETTINGS__PROVIDER_PAGE_ROOT_ID}
      size_full
      min_h={0}
      overflow_hidden
      bg={t.background}
      text_size={12}
    >
      <h_flex
        w_full
        max_w={contentMaxWidthPx}
        mx_auto
        px={AGENT_SETTINGS__PROVIDERS_PAGE_HORIZONTAL_PADDING_PX}
        pt={AGENT_SETTINGS__PROVIDERS_PAGE_HEADER_TOP_PADDING_PX}
        pb={AGENT_SETTINGS__PROVIDERS_PAGE_HEADER_BOTTOM_PADDING_PX}
        items_center
        gap={8}
      >
        {backButton(t, () => owner.showTerminals?.())}
        <div text_size={20} font_semibold text_color={t.foreground}>
          Model providers
        </div>
      </h_flex>
      <v_flex id={AGENT_SETTINGS__MODEL_PROVIDERS_ID} w_full min_h={0} flex_1 overflow_y_scrollbar>
        <v_flex
          w_full
          max_w={contentMaxWidthPx}
          mx_auto
          px={AGENT_SETTINGS__PROVIDERS_PAGE_HORIZONTAL_PADDING_PX}
          pb={AGENT_SETTINGS__PROVIDERS_PAGE_CONTENT_BOTTOM_PADDING_PX}
          gap={8}
        >
          <div text_size={11} line_height="16px" text_color={t.muted}>
            {
              "Setup checks whether /models returns a model list; it does not confirm the key was accepted or verify that each agent can chat."
            }
          </div>
          {owner.modelProvidersCard(t)}
        </v_flex>
      </v_flex>
    </v_flex>
  );
}

type EmptyStateSizes = { emptyMaxWidthPx?: number; emptyMinHeightPx?: number };

export function modelProvidersView(
  owner: ProviderOwner,
  t: PartsTheme,
  {
    emptyMaxWidthPx = AGENT_SETTINGS__PROVIDERS_EMPTY_STATE_MAX_WIDTH_PX,
    emptyMinHeightPx = AGENT_SETTINGS__PROVIDERS_EMPTY_STATE_MIN_HEIGHT_PX,
  }: EmptyStateSizes = {},
): NativeElement {
  if (owner.adding) return addModelProviderForm(owner, t);
  if (owner.selectedProviderId && owner.providers[owner.selectedProviderId]) {
    return modelProviderDetail(owner, owner.selectedProviderId, t);
  }
  return (
    <v_flex
      w_full
      max_w={emptyMaxWidthPx}
      items_center
      justify_center
      min_h={emptyMinHeightPx}
      rounded={12}
      border_1
      border_color={t.border}
      bg={t.surface}
      text_size={13}
      text_color={t.muted}
    >
      {owner.providersError ?? "Choose a provider from the left sidebar, or add one with +."}
    </v_flex>
  );
}

function addModelProviderForm(owner: ProviderOwner, t: PartsTheme): NativeElement {
  return (
    <v_flex w_full gap={10}>
      <div text_size={17} font_semibold text_color={t.foreground}>
        Add model provider
      </div>
      <div text_size={11} text_color={t.dim}>
        A provider is added after its /models endpoint returns a model list.
      </div>
      {owner.providerCard(owner.adding as ProviderCard, t)}
    </v_flex>
  );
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

function providerModels(
  health: ProviderHealthState,
  record: ProviderRecord | undefined,
): unknown[] {
  return health.models?.length ? health.models : (record?.models ?? []);
}

function providerSummaryRow(
  record: ProviderRecord | undefined,
  healthColor: Color,
  healthLabel: string,
  t: PartsTheme,
  { healthDotSizePx = 9 }: { healthDotSizePx?: number } = {},
): NativeElement {
  return (
    <h_flex
      w_full
      gap={12}
      items_center
      p={12}
      rounded={10}
      border_1
      border_color={t.border}
      bg={t.raised}
    >
      {logoIcon(providerIcon(record?.iconPath ?? null), 40, t)}
      <v_flex flex_1 min_w={0} gap={3}>
        <div min_w={0} truncate text_size={16} font_semibold text_color={t.foreground}>
          {record?.name || "Provider"}
        </div>
        <div min_w={0} truncate text_size={11} text_color={t.muted}>
          {record?.host ?? ""}
        </div>
      </v_flex>
      <div size={healthDotSizePx} flex_none rounded_full bg={healthColor} tooltip={healthLabel} />
      <div flex_none text_size={11} text_color={healthColor}>
        {healthLabel}
      </div>
    </h_flex>
  );
}

function modelProviderDetail(owner: ProviderOwner, id: string, t: PartsTheme): NativeElement {
  const providers = owner.providers;
  const record = providers[id];
  const cards = owner.cards;
  const card = cards.get(id);
  const health = owner.providerHealthState(id);
  const { color: healthColor, label: healthLabel } = getProviderHealthPresentation(health, t);
  return (
    <v_flex w_full gap={12}>
      {providerSummaryRow(record, healthColor, healthLabel, t)}
      {providerActionRow(owner, id, card, t, health.state)}
      {health.error ? (
        <div text_size={11} text_color={t.blocked}>
          {health.error as string}
        </div>
      ) : null}
      {card !== undefined ? owner.providerCard(card as ProviderCard, t) : null}
      {providerModelList(id, providerModels(health, record), t)}
    </v_flex>
  );
}

function providerActionRow(
  owner: ProviderOwner,
  id: string,
  card: ProviderEditorState | undefined,
  t: PartsTheme,
  healthState: string,
): NativeElement {
  return (
    <h_flex w_full gap={8} items_center>
      {owner.button(
        `${AGENT_SETTINGS__CHECK_PROVIDER_BUTTON_ID_PREFIX}${id}`,
        "Check health",
        t,
        (_e, cx) => owner.refreshProviderHealth(id, cx),
        { height: 26, px: 10, color: t.muted, disabled: healthState === "checking" },
      )}
      {owner.button(
        `${AGENT_SETTINGS__EDIT_PROVIDER_BUTTON_ID_PREFIX}${id}`,
        card?.open ? "Done editing" : "Edit provider",
        t,
        (_e, cx) => {
          if (card) card.open = !card.open;
          cx.notify();
        },
        { height: 26, px: 10, color: t.accent },
      )}
    </h_flex>
  );
}

function providerModelList(id: string, models: unknown[], t: PartsTheme): NativeElement {
  const names = providerModelNames(models);
  return (
    <v_flex w_full gap={6}>
      <h_flex w_full items_center gap={8}>
        <div text_size={13} font_semibold text_color={t.foreground}>
          Models
        </div>
        <div text_size={11} text_color={t.muted}>
          {`${names.length}`}
        </div>
      </h_flex>
      {names.length === 0 ? (
        <div text_size={11} text_color={t.dim}>
          No model list available.
        </div>
      ) : null}
      {names.map((model) => (
        <div
          id={providerModelItemId(id, model)}
          w_full
          px={10}
          py={7}
          rounded={6}
          bg={t.raised}
          text_size={12}
          text_color={t.foreground}
        >
          {model}
        </div>
      ))}
    </v_flex>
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
  return (
    <v_flex
      id={`${AGENT_SETTINGS__PROVIDER_ITEM_ID_PREFIX}${idPart}`}
      w_full
      rounded={10}
      border_1
      border_color={card.id ? t.border : t.accent}
      bg={t.raised}
    >
      {providerIdentityHeader(card, record, t)}
      {card.open || !card.id ? modelProviderConfigurationForm(owner, card, record, t) : null}
    </v_flex>
  );
}

function providerIdentityHeader(
  card: ProviderEditorState,
  record: ProviderRecord | null,
  t: PartsTheme,
): NativeElement {
  const title = record?.name ?? "New provider";
  const saved = record ? String(record.host ?? "").replace(/^https?:\/\//, "") : "";
  const toggleOpen = (_e: unknown, cx: ContextLike) => {
    card.open = !card.open;
    cx.notify();
  };
  return (
    <h_flex
      id={`${AGENT_SETTINGS__PROVIDER_HEADER_ID_PREFIX}${card.id ?? "new"}`}
      w_full
      p={10}
      gap={10}
      items_center
      cursor_pointer={Boolean(card.id)}
      on_click={card.id ? toggleOpen : undefined}
    >
      {logoIcon(providerIcon(record?.iconPath ?? null), 32, t)}
      <v_flex flex_1 min_w={0} gap={1}>
        <div text_size={13} font_medium text_color={t.foreground}>
          {title}
        </div>
        <div min_w={0} truncate text_size={11} text_color={t.muted}>
          {saved || "Not saved yet"}
        </div>
      </v_flex>
      {record !== null ? cardMetadata(card, record, t) : null}
    </h_flex>
  );
}

function cardMetadata(
  card: ProviderEditorState,
  record: ProviderRecord,
  t: PartsTheme,
): NativeElement[] {
  const verifiedAt = record.verifiedAt
    ? `● ${new Date(record.verifiedAt).toTimeString().slice(0, 5)}`
    : "";
  return [
    <div flex_none text_size={11} text_color={t.muted}>
      {`${record.models?.length ?? 0} models`}
    </div>,
    <div flex_none text_size={11} text_color={t.done}>
      {verifiedAt}
    </div>,
    <div flex_none text_size={11} text_color={t.dim}>
      {card.open ? "▾" : "▸"}
    </div>,
  ];
}

const fieldColumn = (
  id: string,
  label: string,
  t: PartsTheme,
  input: NativeElement,
  {
    inputMinWidthPx = AGENT_SETTINGS__PROVIDER_EDITOR_MIN_INPUT_WIDTH_PX,
  }: {
    inputMinWidthPx?: number;
  } = {},
): NativeElement => (
  <v_flex id={id} flex_1 min_w={inputMinWidthPx} gap={4}>
    <div text_size={10} font_semibold text_color={t.dim}>
      {label}
    </div>
    {input}
  </v_flex>
);

type InputFieldExtras = { before?: unknown; after?: unknown; inputHeightPx?: number };

function inputField(
  id: string,
  label: string,
  state: Model,
  { before, after, inputHeightPx = 32 }: InputFieldExtras = {},
  t: PartsTheme,
): NativeElement {
  return fieldColumn(
    id,
    label,
    t,
    <h_flex
      w_full
      h={inputHeightPx}
      px={8}
      gap={6}
      items_center
      rounded={6}
      border_1
      border_color={t.input}
      bg={t.background}
    >
      {before !== undefined ? (before as NativeElement) : null}
      <OInput
        model={state}
        boxFlex1
        boxMinWidthPx={0}
        boxTextSizePx={12}
        boxTextColor={t.foreground}
        boxBackground={"#00000000" as never}
      />
      {after !== undefined ? (after as NativeElement) : null}
    </h_flex>,
  );
}

function providerApiKeyField(
  owner: ProviderOwner,
  card: ProviderEditorState,
  record: ProviderRecord | null,
  t: PartsTheme,
  { keyRowHeightPx = 32 }: { keyRowHeightPx?: number } = {},
): NativeElement {
  if (record && !card.replacing) {
    return fieldColumn(
      `${AGENT_SETTINGS__API_KEY_FIELD_ID_PREFIX}${card.id}`,
      "API KEY",
      t,
      <h_flex
        w_full
        h={keyRowHeightPx}
        px={8}
        gap={6}
        items_center
        rounded={6}
        border_1
        border_color={t.input}
        bg={t.background}
      >
        <div flex_1 min_w={0} truncate text_size={12} text_color={t.muted}>
          {keyHint(record.apiKey as string)}
        </div>
        {owner.button(
          `${AGENT_SETTINGS__REPLACE_API_KEY_BUTTON_ID_PREFIX}${card.id}`,
          "Replace",
          t,
          (_e, cx) => {
            card.replacing = true;
            cx.notify();
          },
          { height: 22, px: 8, color: t.muted },
        )}
      </h_flex>,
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

type VisibilityButtonSizes = { buttonSizePx?: number; iconSizePx?: number };

function toggleApiKeyVisibilityButton(
  card: ProviderEditorState,
  t: PartsTheme,
  { buttonSizePx = 22, iconSizePx = 14 }: VisibilityButtonSizes = {},
): NativeElement {
  const label = card.reveal ? "Hide key" : "Show key";
  return (
    <Button
      id={`${AGENT_SETTINGS__TOGGLE_API_KEY_VISIBILITY_BUTTON_ID_PREFIX}${card.id ?? "new"}`}
      disabled={false}
      size={buttonSizePx}
      flex_none
      flex
      items_center
      justify_center
      rounded={5}
      cursor_pointer
      hover={(s) => s.bg(t.hover)}
      role="button"
      accessibility_label={label}
      tooltip={label}
      on_click={(_e: unknown, cx: ContextLike) => {
        card.reveal = !card.reveal;
        card.key?.state.set_masked(!card.reveal);
        cx.notify();
      }}
    >
      <svg
        path={card.reveal ? PRODUCT_ASSET__EYE_OFF_SVG : PRODUCT_ASSET__EYE_AGENT_FLYOUT_SVG}
        size={iconSizePx}
        text_color={t.muted}
      />
    </Button>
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
  return (
    <h_flex gap={8} items_center>
      <div text_size={11} text_color={t.dim}>
        Looks like
      </div>
      <div
        id={`${AGENT_SETTINGS__PROVIDER_OFFER_ID_PREFIX}${card.id ?? "new"}`}
        px={8}
        py={2}
        rounded={99}
        border_1
        border_color={t.accent}
        text_size={11}
        text_color={t.accent}
        cursor_pointer
        hover={(s) => s.bg(t.hover)}
        on_click={(_e: unknown, cx: ContextLike) => {
          if (card.name?.value().trim() === "") card.name?.set(preset.name);
          if (card.link?.value().trim() === "") card.link?.set(preset.link);
          owner.linkChanged(card, cx);
        }}
      >
        {`${preset.name} · ${preset.link.replace("https://", "")}`}
      </div>
    </h_flex>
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
  return (
    <v_flex w_full p={12} gap={10} border_t={1} border_color={t.border}>
      <h_flex w_full gap={8} flex_wrap>
        {field(AGENT_SETTINGS__PROVIDER_NAME_FIELD_ID_PREFIX, "NAME", card.name)}
        {field(AGENT_SETTINGS__PROVIDER_HOST_FIELD_ID_PREFIX, "HOST", card.host)}
      </h_flex>
      {offer}
      <h_flex w_full gap={8} flex_wrap>
        {providerApiKeyField(owner, card, record, t)}
        {field(
          AGENT_SETTINGS__PROVIDER_LINK_FIELD_ID_PREFIX,
          "PROJECT LINK · OPTIONAL (NAME AND ICON)",
          card.link,
          { before: logoIcon({ icon: preview?.icon ?? HARD_DRIVE, tint: preview?.tint }, 20, t) },
        )}
      </h_flex>
      <div text_size={10} text_color={t.dim}>
        {(info as { error?: string }).error ? "" : LINK_HINT}
      </div>
      {providerFormActions(owner, card, t)}
    </v_flex>
  );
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

function providerStatusText(
  card: ProviderEditorState,
  t: PartsTheme,
  { statusMinWidthPx = 120 }: { statusMinWidthPx?: number } = {},
): NativeElement | null {
  let statusColor = t.muted;
  if (card.status?.tone === "blocked") statusColor = t.blocked;
  else if (card.status?.tone === "done") statusColor = t.done;
  return card.status !== undefined ? (
    <div flex_1 min_w={statusMinWidthPx} text_size={11} text_color={statusColor}>
      {card.status!.text ?? ""}
    </div>
  ) : null;
}

function providerFormActions(
  owner: ProviderOwner,
  card: ProviderEditorState,
  t: PartsTheme,
): NativeElement {
  return (
    <h_flex w_full gap={10} items_center flex_wrap>
      {owner.button(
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
      )}
      {!card.id ? cancelNewProviderButton(owner, card, t) : null}
      {providerStatusText(card, t)}
      {card.status === undefined ? <div flex_1 /> : null}
      {card.id !== undefined
        ? owner.button(
            `${AGENT_SETTINGS__DELETE_PROVIDER_BUTTON_ID_PREFIX}${card.id}`,
            "Delete",
            t,
            (_e, cx) => owner.deleteProvider(card, cx),
            { height: 26, px: 10, color: t.blocked, disabled: card.testing },
          )
        : null}
    </h_flex>
  );
}
