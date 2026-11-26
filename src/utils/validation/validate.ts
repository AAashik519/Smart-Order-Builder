import type {
  MenuConfig,
  ValidationGroup,
  ValidationRule,
  ValidationViolation,
} from "./validation.types";

interface EffectiveMax {
  max: number;
  ruleId: string;
  sourceOptionId?: string;
}

const optionName = (
  groups: ValidationGroup[],
  optionId: string,
): string => {
  for (const group of groups) {
    const option = group.options.find((item) => item.id === optionId);

    if (option) return option.name;
  }

  return optionId;
};

const joinNames = (names: string[]): string => {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} or ${names[1]}`;

  return `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
};

const isOptionSelected = (
  config: MenuConfig,
  optionId: string,
): boolean =>
  Object.values(config).some(
    (selections) => (selections[optionId] ?? 0) > 0,
  );

/**
 * An active override replaces the group's base max.
 * If several overrides apply, the lowest override is used.
 * The base max is not mixed back in.
 */
const getEffectiveMax = (
  group: ValidationGroup,
  config: MenuConfig,
  rules: ValidationRule[],
): EffectiveMax | undefined => {
  const activeOverrides = rules.filter(
    (rule) =>
      rule.type === "overrideLimit" &&
      rule.targetGroupId === group.id &&
      rule.max !== undefined &&
      isOptionSelected(config, rule.sourceOptionId),
  );

  if (activeOverrides.length > 0) {
    const winning = activeOverrides.reduce((lowest, current) =>
      (current.max ?? 0) < (lowest.max ?? 0) ? current : lowest,
    );

    return {
      max: winning.max ?? 0,
      ruleId: winning.id,
      sourceOptionId: winning.sourceOptionId,
    };
  }

  if (group.max === undefined) return undefined;

  return {
    max: group.max,
    ruleId: `MAX_${group.id}`,
  };
};

export const validate = (
  config: MenuConfig,
  groups: ValidationGroup[],
  rules: ValidationRule[],
): ValidationViolation[] => {
  const violations: ValidationViolation[] = [];

  groups.forEach((group) => {
    const selections = config[group.id] ?? {};

    const selectedOptions = group.options
      .map((option) => ({
        ...option,
        quantity: selections[option.id] ?? 0,
      }))
      .filter((option) => option.quantity > 0);

    const totalQuantity = selectedOptions.reduce(
      (total, option) => total + option.quantity,
      0,
    );

    const distinctCount = selectedOptions.length;
    const effectiveMax = getEffectiveMax(group, config, rules);

    if (group.min !== undefined && totalQuantity < group.min) {
      violations.push({
        groupId: group.id,
        ruleId: `MIN_${group.id}`,
        message: `${group.name} requires at least ${group.min} selections.`,
      });
    }

    if (
      effectiveMax !== undefined &&
      totalQuantity > effectiveMax.max
    ) {
      const because = effectiveMax.sourceOptionId
        ? ` because ${optionName(groups, effectiveMax.sourceOptionId)} is selected`
        : "";

      violations.push({
        groupId: group.id,
        ruleId: effectiveMax.ruleId,
        message: `${group.name} maximum is ${effectiveMax.max}${because}.`,
      });
    }

    if (
      group.step !== undefined &&
      group.step > 0 &&
      totalQuantity % group.step !== 0
    ) {
      const range =
        group.min !== undefined && group.max !== undefined
          ? `${group.name.toLowerCase()} total must be ${group.min}-${group.max} in steps of ${group.step}.`
          : `${group.name} must be selected in multiples of ${group.step}.`;

      violations.push({
        groupId: group.id,
        ruleId: `STEP_${group.id}`,
        message: range,
      });
    }

    if (
      group.maxDistinct !== undefined &&
      distinctCount > group.maxDistinct
    ) {
      violations.push({
        groupId: group.id,
        ruleId: `MAX_DISTINCT_${group.id}`,
        message: `${group.name} allows a maximum of ${group.maxDistinct} different options.`,
      });
    }

    if (group.maxPerOption !== undefined) {
      selectedOptions.forEach((option) => {
        if (option.quantity > group.maxPerOption!) {
          violations.push({
            groupId: group.id,
            ruleId: `MAX_PER_OPTION_${group.id}`,
            message: `${option.name} can be selected at most ${group.maxPerOption} time(s).`,
          });
        }
      });
    }
  });

  rules.forEach((rule) => {
    if (!isOptionSelected(config, rule.sourceOptionId)) return;

    const selectedTargets = (rule.targetOptionIds ?? []).filter((optionId) =>
      isOptionSelected(config, optionId),
    );

    const sourceName = optionName(groups, rule.sourceOptionId);

    if (rule.type === "requires" && selectedTargets.length === 0) {
      const required = joinNames(
        (rule.targetOptionIds ?? []).map((optionId) =>
          optionName(groups, optionId),
        ),
      );

      violations.push({
        groupId: rule.targetGroupId ?? "",
        ruleId: rule.id,
        message: `${sourceName} requires ${required}.`,
      });
    }

    if (rule.type === "excludes" && selectedTargets.length > 0) {
      const blocked = joinNames(
        selectedTargets.map((optionId) => optionName(groups, optionId)),
      );

      violations.push({
        groupId: rule.targetGroupId ?? "",
        ruleId: rule.id,
        message: `${sourceName} cannot be combined with ${blocked}.`,
      });
    }
  });

  return violations;
};
