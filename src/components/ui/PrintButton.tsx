"use client";

import type { ReactNode } from "react";
import { Button } from "./Button";

/** The browser's print dialog, which also saves the page as a PDF. */
export function PrintButton({ children }: { children: ReactNode }) {
  return <Button onClick={() => window.print()}>{children}</Button>;
}
