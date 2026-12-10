import {
  PRODUCT_ASSET__CIRCLE_SVG,
  PRODUCT_ASSET__HARD_DRIVE_SVG,
  PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_SVG,
  PRODUCT_ASSET__PLUS_AGENT_FLYOUT_SVG,
} from "@/config/definitions/product-assets";
import { type Color, type Context, type Element } from "gpui-kit";
import { appHome } from "herdr";
import {
  AGENT_LAUNCH_OPTIONS__ADD_MORE_PROVIDER_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__PROVIDER_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__PROVIDER_LIST_ID,
} from "@/config/definitions/ui-ids/agent-launch-options-ids";
import { renderMenuItem } from "@/ui/components/dropdown-menu";
import { selectionScrollArea } from "@/ui/components/select-menu";
import { selectionMark } from "@/ui/components/selection-ui";

type ProviderTheme = Record<string, Color> & {
  accent: Color;
  surface: Color;
  hover: Color;
};

type ProviderIconRecord = { iconPath?: string } | null | undefined;
type ProviderListRecord = { name?: string; iconPath?: string };

type LogoSizes = { emptyIconSizePx?: number; logoSizePx?: number; fallbackIconSizePx?: number };

function providerLogoIcon(
  record: ProviderIconRecord,
  { emptyIconSizePx = 13, logoSizePx = 20, fallbackIconSizePx = 14 }: LogoSizes = {},
): Element {
  if (!record)
    return (
      <svg path={PRODUCT_ASSET__CIRCLE_SVG} size={emptyIconSizePx} text_color={$theme.muted} />
    );
  const appDir = `${appHome()}/`;
  const path = String(record.iconPath ?? "");
  if (path.startsWith(appDir))
    return <img path={path.slice(appDir.length)} w={logoSizePx} h={logoSizePx} rounded={4} />;
  return (
    <svg path={PRODUCT_ASSET__HARD_DRIVE_SVG} size={fallbackIconSizePx} text_color={$theme.muted} />
  );
}

type IconSizes = {
  boxSizePx?: number;
  badgeSizePx?: number;
  badgeIconSizePx?: number;
  badgeOffsetPx?: number;
};

export function providerIcon(
  record: ProviderIconRecord,
  litellmEnabled: boolean,
  { boxSizePx = 24, badgeSizePx = 13, badgeIconSizePx = 9, badgeOffsetPx = -3 }: IconSizes = {},
): Element {
  return (
    <div
      relative
      size={boxSizePx}
      flex_none
      flex
      items_center
      justify_center
      rounded={6}
      bg={$theme.raised}
    >
      {providerLogoIcon(record)}
      {Boolean(record) && litellmEnabled && (
        <div
          absolute
          right={badgeOffsetPx}
          bottom={badgeOffsetPx}
          size={badgeSizePx}
          rounded_full
          bg={$theme.surface}
          border_2
          border_color={$theme.surface}
          flex
          items_center
          justify_center
          tooltip="LiteLLM enabled"
        >
          <img
            path={PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_SVG}
            w={badgeIconSizePx}
            h={badgeIconSizePx}
            rounded_full
          />
        </div>
      )}
    </div>
  );
}

type ListCallbacks = {
  setProvider: (id: string, cx: Context) => void;
  openProviders: () => void;
  boxPx?: number;
  iconPx?: number;
};

export function providerList(
  providers: Record<string, ProviderListRecord> | null | undefined,
  providerId: string,
  litellmEnabled: boolean,
  { setProvider, openProviders, boxPx = 24, iconPx = 13 }: ListCallbacks,
): Element {
  const options = [
    { id: "none", label: "None" },
    ...Object.entries(providers ?? {}).map(([id, record]) => ({
      id,
      label: record?.name ?? id,
    })),
  ];
  return selectionScrollArea(
    AGENT_LAUNCH_OPTIONS__PROVIDER_LIST_ID,
    options
      .map((option) =>
        providerOptionRow(option, {
          providers,
          providerId,
          litellmEnabled,
          setProvider,
        }),
      )
      .concat(addMoreProviderRow(openProviders, { boxPx, iconPx })) as Element[],
    true,
  );
}

function providerOptionRow(
  option: { id: string; label: string },
  {
    providers,
    providerId,
    litellmEnabled,
    setProvider,
  }: {
    providers: Record<string, ProviderListRecord> | null | undefined;
    providerId: string;
    litellmEnabled: boolean;
    setProvider: (id: string, cx: Context) => void;
  },
): Element {
  return renderMenuItem(
    {
      id: `${AGENT_LAUNCH_OPTIONS__PROVIDER_ITEM_ID_PREFIX}${option.id}`,
      label: option.label,
      onSelect: (_e, cx) => setProvider(option.id, cx),
      children: (
        <>
          {providerIcon(option.id === "none" ? null : (providers ?? {})[option.id], litellmEnabled)}
          <div flex_1 min_w={0} truncate>
            {option.label}
          </div>
          {selectionMark(providerId === option.id)}
        </>
      ),
    },
    0,
    {},
  ) as Element;
}

function addMoreProviderRow(
  openProviders: () => void,
  { boxPx = 24, iconPx = 13 }: { boxPx?: number; iconPx?: number } = {},
): Element {
  return renderMenuItem(
    {
      id: AGENT_LAUNCH_OPTIONS__ADD_MORE_PROVIDER_BUTTON_ID,
      label: "Add More",
      onSelect: () => openProviders(),
      children: (
        <>
          <div
            size={boxPx}
            flex_none
            flex
            items_center
            justify_center
            rounded={6}
            bg={$theme.raised}
          >
            <svg
              path={PRODUCT_ASSET__PLUS_AGENT_FLYOUT_SVG}
              size={iconPx}
              text_color={$theme.muted}
            />
          </div>
          <div flex_1 min_w={0} truncate>
            Add More
          </div>
        </>
      ),
    },
    0,
    {},
  ) as Element;
}
