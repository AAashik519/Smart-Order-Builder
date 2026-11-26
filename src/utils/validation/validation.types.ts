
export interface ValidationOption {
  id: string;
  name: string;
}

export interface ValidationGroup {
  id: string;
  name: string;
  min?: number;
  max?: number;
  step?: number;
  maxDistinct?: number;
  maxPerOption?: number;
  options: ValidationOption[];
}

export type MenuConfig = Record<
  string,
  Record<string, number>
>;

export interface ValidationRule {
  id: string;
  type: "requires" | "excludes" | "overrideLimit";
  sourceOptionId: string;
  targetOptionIds?: string[];
  targetGroupId?: string;
  max?: number;
}

export interface ValidationViolation {
  groupId: string;
  ruleId: string;
  message: string;
}
