import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Headshot Studio",
  description: "Crop a headshot from a portrait photo. Runs entirely in your browser.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
