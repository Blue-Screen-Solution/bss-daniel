import type { Route } from "./+types/qr-generator";
import { QrCodeGenerator } from "../components/QrCodeGenerator";

/** Meta tags for the staff QR code generator tool. */
export function meta({}: Route.MetaArgs) {
  return [
    { title: "QR Code Generator - Parent Registration" },
    { name: "description", content: "Generate QR codes for parent registration" },
  ];
}

/** Page route hosting the registration QR builder UI. */
export default function QrGeneratorPage() {
  return <QrCodeGenerator />;
}
