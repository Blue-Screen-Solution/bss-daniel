import type { Route } from "./+types/prayer-feedback";
import { PrayerFeedbackForm } from "../components/PrayerFeedbackForm";

/** Head metadata describing the post-scan parking and media hub page. */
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

/** Route entry that renders the main `PrayerFeedbackForm` experience. */
export default function PrayerFeedback() {
  return <PrayerFeedbackForm />;
}
