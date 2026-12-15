import type { ReactNode } from "react";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="public-light-scope min-h-dvh font-sans"
      style={{ backgroundColor: "#f7f8f5", colorScheme: "light" }}
    >
      {children}
    </div>
  );
}
