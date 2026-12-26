import { Icon } from "@/components/ui/Icon";

export type ToolStatusState = {
  status:
    | "requested"
    | "executing"
    | "succeeded"
    | "failed";
  tool: string;
  message: string;
};

const toolLabels: Record<string, string> = {
  search_restaurants: "Searching restaurants",
  get_menu: "Exploring the menu",
  add_to_cart: "Adding to your cart",
  view_cart: "Fetching your cart",
  preview_order: "Preparing order preview",
  place_order: "Placing your order",
  track_order: "Tracking your order",
  cancel_order: "Cancelling your order"
};

export function ToolStatus({
  status
}: {
  status: ToolStatusState;
}) {
  return (
    <div
      className={`tool-status tool-${status.status}`}
      aria-live="polite"
    >
      <span className="tool-icon">
        {status.status === "succeeded" ? (
          <Icon name="check" size={16} />
        ) : status.status === "failed" ? (
          <Icon name="alert" size={16} />
        ) : (
          <span className="tool-spinner" />
        )}
      </span>
      <div>
        <strong>
          {toolLabels[status.tool] ?? status.tool}
        </strong>
        <span>{status.message}</span>
      </div>
    </div>
  );
}
