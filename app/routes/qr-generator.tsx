import type { Route } from "./+types/qr-generator";
import { QrCodeGenerator } from "../components/QrCodeGenerator";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "QR Code Generator - Parent Registration" },
    { name: "description", content: "Generate QR codes for parent registration" },
  ];
}

export default function QrGeneratorPage() {
  return <QrCodeGenerator />;
}
