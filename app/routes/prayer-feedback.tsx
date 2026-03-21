import type { Route } from "./+types/prayer-feedback";
import { PrayerFeedbackForm } from "../components/PrayerFeedbackForm";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Parking, galleries & prayer — Daniel" },
    {
      name: "description",
      content:
        "Live parking availability, photo galleries, and optional prayer and giving after you scan your card.",
    },
  ];
}

export default function PrayerFeedback() {
  return <PrayerFeedbackForm />;
}
