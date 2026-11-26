
import type { MenuGroup } from "../../types/menu.types";
import OptionCard from "./OptionCard";

interface MenuSectionProps {
  group: MenuGroup;
  index: number;
  quantities: Record<string, number>;
  optionAvailability: Record<
    string,
    {
      canAdd: boolean;
      remaining: number | null;
      message?: string;
    }
  >;
  onQuantityChange: (optionId: string, quantity: number) => void;
}

const MenuSection = ({
  group,
  index,
  quantities,
  optionAvailability,
  onQuantityChange,
}: MenuSectionProps) => {
  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-100 text-sm font-bold text-brand">
            {String(index + 1).padStart(2, "0")}
          </span>

          <div>
            <h3 className="font-bold text-gray-900">
              {group.name}
            </h3>

            <p className="text-xs text-gray-500">
              Choose your favourites
            </p>
          </div>
        </div>

        <span className="text-xs font-medium text-gray-400">
          {group.min !== undefined ? `Min ${group.min}` : "Optional"}
          {group.max !== undefined ? ` · Max ${group.max}` : ""}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {group.options.map((option) => {
          const availability = optionAvailability[option.id];

          return (
            <OptionCard
              key={option.id}
              option={option}
              quantity={quantities[option.id] ?? 0}
              canAdd={availability?.canAdd ?? true}
              remaining={availability?.remaining ?? null}
              stockMessage={availability?.message}
              onQuantityChange={(quantity) =>
                onQuantityChange(option.id, quantity)
              }
            />
          );
        })}
      </div>
    </section>
  );
};

export default MenuSection;
