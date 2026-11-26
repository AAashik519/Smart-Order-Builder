
import { useMemo } from "react";
import { validate } from "../utils/validation/validate";
import type {
  MenuConfig,
  ValidationGroup,
  ValidationRule,
} from "../utils/validation/validation.types";

interface UseValidationProps {
  config: MenuConfig;
  groups: ValidationGroup[];
  rules: ValidationRule[];
}

export const useValidation = ({
  config,
  groups,
  rules,
}: UseValidationProps) => {
  const violations = useMemo(
    () => validate(config, groups, rules),
    [config, groups, rules]
  );

  const isValid = violations.length === 0;

  return {
    violations,
    isValid,
  };
};
