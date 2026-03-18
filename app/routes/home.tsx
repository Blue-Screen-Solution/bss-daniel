import type { Route } from "./+types/home";
import { UserForm, } from "../components/UserForm";

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Daniel Prayer Parent Registration Form" },
    { name: "description", content: "Welcome to React Router!" },
  ];
}

export default function Home() {
  return <UserForm />;
}
