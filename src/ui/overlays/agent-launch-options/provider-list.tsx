import {
  PRODUCT_ASSET__CIRCLE_SVG,
  PRODUCT_ASSET__HARD_DRIVE_SVG,
  PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_PNG,
  PRODUCT_ASSET__PLUS_AGENT_FLYOUT_SVG,
} from "@/config/definitions/product-assets";
import { type Color, type Context, type Element } from "gpui-kit";
import { appHome } from "herdr";
import {
  AGENT_LAUNCH_OPTIONS__ADD_MORE_PROVIDER_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__PROVIDER_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__PROVIDER_LIST_ID,
} from "@/config/definitions/ui-ids/agent-launch-options-ids";
import { SelectionListItem, SelectionScrollArea } from "@/ui/components/select";
import { selectionMark } from "@/ui/components/selection-ui";

type ProviderTheme = Record<string, Color> & {
  accent: Color;
  surface: Color;
  hover: Color;
};

type ProviderIconRecord = { iconPath?: string } | null | undefined;
type ProviderListRecord = { name?: string; iconPath?: string };

function providerLogoIcon(record: ProviderIconRecord, t: ProviderTheme): Element {
  if (!record) return <svg path={PRODUCT_ASSET__CIRCLE_SVG} size={13} text_color={t.muted} />;
  const appDir = `${appHome()}/`;
  const path = String(record.iconPath ?? "");
  if (path.startsWith(appDir))
    return <img path={path.slice(appDir.length)} w={20} h={20} rounded={4} />;
  return <svg path={PRODUCT_ASSET__HARD_DRIVE_SVG} size={14} text_color={t.muted} />;
}

export function providerIcon(
  record: ProviderIconRecord,
  t: ProviderTheme,
  litellmEnabled: boolean,
): Element {
  return (
    <div relative size={24} flex_none flex items_center justify_center rounded={6} bg={t.raised}>
      {providerLogoIcon(record, t)}
      {Boolean(record) && litellmEnabled && (
        <div
          absolute
          right={-3}
          bottom={-3}
          size={13}
          rounded_full
          bg={t.surface}
          border_2
          border_color={t.surface}
          flex
          items_center
          justify_center
          tooltip="LiteLLM enabled"
        >
          <img path={PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_PNG} w={9} h={9} rounded_full />
        </div>
      )}
    </div>
  );
}

export function providerList(
  providers: Record<string, ProviderListRecord> | null | undefined,
  providerId: string,
  t: ProviderTheme,
  litellmEnabled: boolean,
  callbacks: { setProvider: (id: string, cx: Context) => void; openProviders: () => void },
): Element {
  const options = [
    { id: "none", label: "None" },
    ...Object.entries(providers ?? {}).map(([id, record]) => ({
      id,
      label: record?.name ?? id,
    })),
  ];
  return SelectionScrollArea({
    id: AGENT_LAUNCH_OPTIONS__PROVIDER_LIST_ID,
    rows: options
      .map((option) =>
        SelectionListItem({ id: `${AGENT_LAUNCH_OPTIONS__PROVIDER_ITEM_ID_PREFIX}${option.id}`, t })
          .on_click((_e, cx) => callbacks.setProvider(option.id, cx))
          .child(
            providerIcon(
              option.id === "none" ? null : (providers ?? {})[option.id],
              t,
              litellmEnabled,
            ),
          )
          .child(
            <div flex_1 min_w={0} truncate>
              {option.label}
            </div>,
          )
          .child(selectionMark(providerId === option.id, t)),
      )
      .concat(
        SelectionListItem({ id: AGENT_LAUNCH_OPTIONS__ADD_MORE_PROVIDER_BUTTON_ID, t })
          .on_click(() => callbacks.openProviders())
          .child(
            <div size={24} flex_none flex items_center justify_center rounded={6} bg={t.raised}>
              <svg path={PRODUCT_ASSET__PLUS_AGENT_FLYOUT_SVG} size={13} text_color={t.muted} />
            </div>,
          )
          .child(
            <div flex_1 min_w={0} truncate>
              Add More
            </div>,
          ),
      ),
    fixedHeight: true,
  });
}
