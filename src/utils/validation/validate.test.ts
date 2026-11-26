
import { describe, it, expect } from "vitest";
import { validate } from "./validate";
import type {
  MenuConfig,
  ValidationGroup,
  ValidationRule,
} from "./validation.types";

const groups: ValidationGroup[] = [
  {
    id: "eggs",
    name: "Eggs",
    min: 2,
    max: 6,
    step: 2,
    options: [
      { id: "fried", name: "Fried Egg" },
      { id: "scrambled", name: "Scrambled Egg" },
      { id: "omelette", name: "Omelette" },
    ],
  },
  {
    id: "extras",
    name: "Extras",
    min: 0,
    max: 4,
    maxDistinct: 2,
    options: [
      { id: "cheese", name: "Cheese" },
      { id: "mushroom", name: "Mushroom" },
      { id: "hashbrown", name: "Hash Brown" },
    ],
  },
  {
    id: "sauce",
    name: "Sauce",
    min: 0,
    max: 3,
    maxPerOption: 1,
    options: [
      { id: "hollandaise", name: "Hollandaise" },
      { id: "chili", name: "Chili" },
    ],
  },
];

const rules: ValidationRule[] = [
  {
    id: "R1",
    type: "requires",
    sourceOptionId: "hollandaise",
    targetOptionIds: ["scrambled", "omelette"],
    targetGroupId: "eggs",
  },
  {
    id: "R2",
    type: "excludes",
    sourceOptionId: "tofu",
    targetOptionIds: ["sausage", "bacon"],
    targetGroupId: "protein",
  },
  {
    id: "R3",
    type: "overrideLimit",
    sourceOptionId: "croissant",
    targetGroupId: "extras",
    max: 2,
  },
  {
    id: "R4",
    type: "excludes",
    sourceOptionId: "chili",
    targetOptionIds: ["hollandaise"],
    targetGroupId: "sauce",
  },
];

describe("validate", () => {
  it("should return no violations for a valid configuration", () => {
    const config: MenuConfig = {
      eggs: { fried: 2 },
      extras: { cheese: 1 },
      sauce: {},
    };

    const result = validate(config, groups, rules);

    expect(result).toHaveLength(0);
  });

  it("should detect minimum selection violation", () => {
    const config: MenuConfig = {
      eggs: { fried: 1 },
    };

    const result = validate(config, groups, []);

    expect(result.some((item) => item.ruleId === "MIN_eggs")).toBe(true);
  });

  it("should detect maximum selection violation", () => {
    const config: MenuConfig = {
      eggs: { fried: 4, scrambled: 4 },
    };

    const result = validate(config, groups, []);

    expect(result.some((item) => item.ruleId === "MAX_eggs")).toBe(true);
  });

  it("should detect step violation", () => {
    const config: MenuConfig = {
      eggs: { fried: 1 },
    };

    const result = validate(config, groups, []);

    expect(result.some((item) => item.ruleId === "STEP_eggs")).toBe(true);
  });

  it("should detect maximum distinct violation", () => {
    const config: MenuConfig = {
      extras: {
        cheese: 1,
        mushroom: 1,
        hashbrown: 1,
      },
    };

    const result = validate(config, groups, []);

    expect(
      result.some((item) => item.ruleId === "MAX_DISTINCT_extras")
    ).toBe(true);
  });

  it("should detect maximum per option violation", () => {
    const config: MenuConfig = {
      sauce: { hollandaise: 2 },
    };

    const result = validate(config, groups, []);

    expect(
      result.some((item) => item.ruleId === "MAX_PER_OPTION_sauce")
    ).toBe(true);
  });

  it("should detect requires rule violation", () => {
    const config: MenuConfig = {
      eggs: { fried: 2 },
      sauce: { hollandaise: 1 },
    };

    const result = validate(config, groups, rules);

    expect(result.some((item) => item.ruleId === "R1")).toBe(true);
  });

  it("should detect excludes rule violation", () => {
    const config: MenuConfig = {
      protein: {
        tofu: 1,
        sausage: 1,
      },
    };

    const result = validate(config, groups, rules);

    expect(result.some((item) => item.ruleId === "R2")).toBe(true);
  });

  it("should detect override limit violation", () => {
    const config: MenuConfig = {
      extras: {
        cheese: 2,
        mushroom: 1,
      },
      bread: {
        croissant: 1,
      },
    };

    const result = validate(config, groups, rules);

    expect(result.some((item) => item.ruleId === "R3")).toBe(true);
  });

  it("should allow extras up to 2 when croissant is selected", () => {
  const config: MenuConfig = {
    extras: {
      cheese: 1,
      mushroom: 1,
    },
    bread: {
      croissant: 1,
    },
  };

  const result = validate(config, groups, rules);

  expect(
    result.some((item) => item.ruleId === "R3")
  ).toBe(false);
});
});
