
import type { MenuOption } from "../../types/menu.types";

interface OptionCardProps {
  option: MenuOption;
  quantity: number;
  canAdd?: boolean;
  remaining?: number | null;
  stockMessage?: string;
  onQuantityChange: (quantity: number) => void;
}

const OptionCard = ({
  option,
  quantity,
  canAdd = true,
  remaining = null,
  stockMessage,
  onQuantityChange,
}: OptionCardProps) => {
  const isSelected = quantity > 0;
  const isAddDisabled = !canAdd;

  return (
    <article
      className={`group overflow-hidden rounded-2xl border bg-white transition duration-200 ${
        isSelected
          ? "border-brand ring-2 ring-orange-100"
          : "border-gray-200 hover:-translate-y-1 hover:border-orange-200 hover:shadow-lg"
      } ${isAddDisabled && !isSelected ? "opacity-70" : ""}`}
    >
      <div className="relative h-40 overflow-hidden bg-orange-50">
        <img
          src={option.imageUrl}
          alt={option.name}
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />

        {isSelected && (
          <span className="absolute right-3 top-3 rounded-full bg-brand px-3 py-1 text-xs font-bold text-white shadow">
            Selected
          </span>
        )}

        {isAddDisabled && !isSelected && (
          <span className="absolute right-3 top-3 rounded-full bg-gray-800 px-3 py-1 text-xs font-bold text-white shadow">
            Out of stock
          </span>
        )}
      </div>

      <div className="p-4">
        <div className="flex min-h-12 items-start justify-between gap-2">
          <h3 className="font-semibold text-gray-900">
            {option.name}
          </h3>

          <span className="shrink-0 text-sm font-bold text-gray-900">
            ৳{(option.price / 100).toFixed(2)}
          </span>
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-xs text-gray-500">
            {remaining === null
              ? "Unlimited"
              : `${remaining} more`}
          </span>

          {isSelected ? (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onQuantityChange(quantity - 1)}
                aria-label={`Remove one ${option.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-lg font-semibold text-gray-700 transition hover:bg-gray-100"
              >
                −
              </button>

              <span className="w-4 text-center text-sm font-bold">
                {quantity}
              </span>

              <button
                type="button"
                onClick={() => onQuantityChange(quantity + 1)}
                disabled={isAddDisabled}
                aria-label={`Add one ${option.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-lg font-semibold text-white transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                +
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onQuantityChange(1)}
              disabled={isAddDisabled}
              className="rounded-lg bg-brand-light px-4 py-2 text-sm font-semibold text-brand transition hover:bg-brand hover:text-white disabled:cursor-not-allowed disabled:bg-gray-100 disabled:text-gray-400"
            >
              + Add
            </button>
          )}
        </div>

        {isAddDisabled && stockMessage && (
          <p className="mt-3 text-xs font-medium text-red-600">
            {stockMessage}
          </p>
        )}
      </div>
    </article>
  );
};

export default OptionCard;
