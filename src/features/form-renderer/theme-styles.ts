import type { CSSProperties } from "react";
import {
  getThemeBorderRadius,
  getThemeFontSize,
  getThemeFontStack,
  type FormDefinition,
} from "@/lib/form-definition";

type Theme = FormDefinition["theme"];

export function getFormShellStyle(theme: Theme): CSSProperties {
  return {
    backgroundColor: theme.backgroundColor,
    border: `1px solid ${theme.primaryColor}`,
    borderRadius: getThemeBorderRadius(theme.borderRadius),
    color: theme.textColor,
    fontFamily: getThemeFontStack(theme.fontFamily),
    fontSize: getThemeFontSize(theme.fontScale),
  };
}

export function getSubmitButtonStyle(theme: Theme): CSSProperties {
  return {
    backgroundColor: theme.primaryColor,
    border: `1px solid ${theme.primaryColor}`,
    borderRadius:
      theme.buttonStyle === "pill"
        ? "9999px"
        : getThemeBorderRadius(theme.borderRadius),
    color: theme.backgroundColor,
    fontFamily: "inherit",
    fontSize: "inherit",
    fontWeight: 600,
    padding: "0.625rem 1.5rem",
  };
}

export function getSecondaryButtonStyle(theme: Theme): CSSProperties {
  return {
    backgroundColor: "transparent",
    border: `1px solid ${theme.primaryColor}`,
    borderRadius:
      theme.buttonStyle === "pill"
        ? "9999px"
        : getThemeBorderRadius(theme.borderRadius),
    color: theme.primaryColor,
    fontFamily: "inherit",
    fontSize: "inherit",
    fontWeight: 600,
    padding: "0.625rem 1.5rem",
  };
}

export function getCardStyle(theme: Theme): CSSProperties {
  return {
    backgroundColor: theme.backgroundColor,
    border: `1px solid ${theme.textColor}26`,
    borderRadius: getThemeBorderRadius(theme.borderRadius),
    color: theme.textColor,
  };
}
